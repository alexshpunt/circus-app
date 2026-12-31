// Pass the version of this module on, so that a live preview gets the current kit code too.
const { search } = new URL(import.meta.url);
const { composeKit } = await import('../kit/compose.mjs' + search);
const { joinModules, readModules } = await import('./modules.mjs' + search);
const { bundleBuiltIn } = await import('./extensions/bundle.mjs' + search);
const { standIns } = await import('./app/stand-ins.mjs' + search);

// Text that can stand in a script of the page.
const embedded = value => JSON.stringify(value).replaceAll('<', '\\u003c');

function editorRuntime(read) {
  const builtIn = 'module.exports=' + embedded(bundleBuiltIn(read));
  return 'const require=' + joinModules([...readModules(read),['extensions/built-in',builtIn]]) + ';';
}

// The page has a limit of lines, and nobody reads the comments there. An empty line goes too, and the last break,
// because the page has its own one after each part.
const withoutComments = source => source.replace(/^[ \t]*(\/\/.*|\/\*\*[^]*?\*\/)?\n/gm, '').trimEnd();
// A line with only closing brackets joins the line before. Not for a source with template strings or comments after code.
const withoutClosingLines = source => source.replace(/\n[ \t]*([})\];,]+)(?=\n)/g, '$1');

/**
 * The prototype: the page with samples, simulated agents, the review bar and the UI kit. isApp: the page gets the name of
 * the Windows app Circus Prototype, see edition-prototype.js.
 */
export function assemble(read, fixture, scenario = 'demo', validate, {isApp = false} = {}) {
  if (isApp) return assemble(file => read(file === 'edition.js' || file.endsWith('/edition.js') ? 'edition-prototype.js' : file), fixture, scenario, validate);
  // Only enrich the matching fixture. A different recording can still play as-is.
  const samples = JSON.parse(read('replay-samples.json'))[scenario];
  const matches = samples.length === fixture.turns.length && samples.every(({beforeTool}, i) =>
    Object.keys(beforeTool).every(index => fixture.turns[i].tools[index]));
  const turns = matches ? fixture.turns.map((turn, i) => {
    const {beforeTool, compact} = samples[i];
    const start = Date.parse(turn.date + 'T' + turn.t + 'Z');
    const thoughts = Object.entries(beforeTool).map(([index, text]) => {
      const previous = turn.tools[index - 1]?.at ?? start;
      const at = Math.floor((previous + turn.tools[index].at) / 2);
      return {at, text};
    });
    return {...turn, thoughts, compact};
  }) : fixture.turns;
  return build(read, {
    samples: fill(read('review/samples.js'), {FIXTURE: embedded({...fixture, turns})}),
    kitOf: session => embedded(composeKit(read, session)),
    validate
  });
}

const developmentCss = read => read('edition-development.js').match(/exports\.css = `([^`]*)`/)[1];

/**
 * The app: the same page without all of that. See app/stand-ins.mjs. version: a number that grows with the page. Without
 * it the page counts as older than all others, such as the one that the Windows app shows until its watcher works. isDevelopment:
 * the page gets the name and the look of the app that shows each commit, see edition-development.js.
 */
export function assembleApp(read, validate, version = 0, {isDevelopment = false} = {}) {
  const readApp = file => {
    const {pathname} = new URL(file, 'file:///'), path = pathname.slice(1);
    if (isDevelopment && path === 'edition.js') return read('edition-development.js');
    if (isDevelopment && path === 'kit.css') return read(file) + developmentCss(read);
    const text = standIns[path];
    return text === undefined ? read(file) : text.file ? read(text.file) : text;
  };
  return build(readApp, {samples: readApp('review/samples.js'), kitOf: () => '', validate, version});
}

function fill(source, parts) {
  for (const [name, content] of Object.entries(parts)) {
    const key = '/*' + name + '*/';
    if (!source.includes(key)) throw new Error('Missing template slot: ' + name);
    source = source.replace(key, () => content);
  }
  return source;
}

function build(read, {samples, kitOf, validate, version = 0}) {
  const editor = fill(read('editor/draft.js'), {
    RESOURCES: ['editor/command-samples.js', 'editor/resources.js'].map(read).join('\n'),
    FORMAT: read('editor/format.js'),
  });
  const demo = fill(read('prototype.js'), {
    EDITOR: editor,
    TITLE_BAR_JS: ['titlebar/caption.js', 'titlebar/controls.js'].map(read).join('\n'),
    SPEECH: ['speech/sound-row.js', 'speech/dictation.js', 'speech/call-row.js', 'speech/call.js'].map(read).join('\n'),
    REVIEW: read('review.js') + read('review/states.js'),
    REAL_CHAT: read('real/session.js') + read('real/stored.js'),
    DOCUMENT_REVIEW: ['document-review/picture-sample.js', 'document-review/film-sample.js', 'document-review/pricing.js', 'document-review/shapes.js', 'document-review/picture.js', 'document-review/picture-tools.js', 'document-review/player.js',
      'document-review/review.js'].map(read).join('\n'),
  });
  const session = fill(read('frame.html'), {
    KIT_CSS: ['kit.css', 'choice-menu.css', 'models/models.css', 'titlebar/bar.css'].map(read).join('\n'),
    TITLE_BAR: read('titlebar/bar.html'),
    PANELS_HTML: read('panels/panels.html'),
    PANELS_CSS: ['panels/panels.css', 'document-review/review.css', 'document-review/pricing.css', 'document-review/picture.css', 'document-review/player.css'].map(read).join('\n'),
    PANELS_JS: ['panels/classic.js', 'panels/panels.js', 'panels/shot-list.js'].map(read).join('\n'),
    FORMAT_CSS: read('editor/format.css') + read('editor/controls.css') + read('speech/sound-row.css'),
    CHAT_CSS: ['chat.css', 'message/message.css', 'message/from-agent.css', 'subagents/subagents.css', 'work-group/group.css', 'work-group/summaries.css', 'steps/steps.css', 'notice/notices.css', 'compaction/view.css', 'usage/usage.css', 'usage/spending.css', 'limits/limits.css', 'context/context.css'].map(read).join('\n'),
    VENDOR: editorRuntime(read),
    KIT_JS: ['kit.js', 'choice-menu.js', 'models/catalog.js', 'models/picker.js', 'models/levels.js'].map(read).join('\n'),
    CLOCK: read('clock.js'),
    CHAT_JS: ['native-chat.js', 'call-hints.js', ...['highlight', 'format', 'diff', 'describe', 'results'].map(name => `steps/${name}.js`), 'compaction/view.js', 'context/sample-report.js', 'context/report.js', 'usage/section.js', 'limits/sample.js', 'limits/section.js', 'context/panel.js', 'usage/sample-spending.js', 'usage/spending.js', 'usage/panel.js', 'context/gauge.js', 'notice/rows.js', 'work-group/group.js', 'work-group/summaries.js', 'work-group/history.js', 'message/text.js', 'chat.js'].map(read).join('\n'),
    PLAYBACK: ['compaction/operation.js', 'playback.js', 'review/agent.js'].map(read).join('\n'),
    DEMO: demo,
    SESSION: read('sandbox/session.js'),
  });
  const frame = fill(session, {KIT: kitOf(session)});
  const desktop = fill(withoutComments(read('desktop.html')), {
    NAME: read('edition.js').match(/exports\.name = '(.*)'/)[1],
    FRAME: embedded(frame),
    VERSION: String(version),
    REVIEW_CSS: withoutComments(read('review/bar.css')),
    REVIEW_HTML: withoutComments(read('review/bar.html')),
    REVIEW: withoutComments(read('review/bar.js')),
    SAMPLES: withoutComments(samples),
    WINDOWS: withoutComments(read('windows.js')),
    AGENTS: withoutClosingLines(withoutComments(read('real/link.js') + read('updates/link.js'))),
    SANDBOX: withoutComments(read('sandbox/desktop.js')),
  });
  validate?.(frame, desktop);
  return desktop;
}
