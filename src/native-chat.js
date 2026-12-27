// What the entries of a session show in the chat, with their durations and colors.
const nativeChat=(()=>{
/** @typedef {[number, number, number]} RGB */
/** @typedef {{color: RGB, share: number}} MarkLayer */
/** @typedef {{background: string}} NativeTheme */
/** @typedef {import("./rpc-turn-colors.js").RpcTurnColors} RpcTurnColors */
/** @typedef {import("./rpc-turn-colors.js").TurnPreferences} TurnPreferences */

const TURN_STRIDE = 7;

// GUI strength uses compressed ranges so even a high shared TUI setting
// leaves background layers subtle. The midpoint numbers are the shared defaults.
const GUI_MIX = {
  fill: { at: 8, normal: 1.4, max: 4.5 },
  hover: { at: 10, normal: 2.85, max: 9 },
  clock: { at: 10, normal: 1, max: 1.8 },
  stripe: { at: 20, normal: 16, max: 30 },
};
const GUI_COLOR_GAIN = 1.2; // Boost turn marks together without changing shared TUI settings.
const HOVER_HUE_SHARE = 0.6;
const PAPER_TURN_HOVER_STEP = 0.034;
const INK_TURN_HOVER_STEP = 0.073;
const PAPER_ROW_HOVER_STEP = 0.088;
const INK_ROW_HOVER_STEP = 0.16;
const PAPER_ACTIVITY_BAND_STEP = 0.116;
const INK_ACTIVITY_BAND_STEP = 0.235;
const INK_ACTION_HOVER_STEP = 0.19;
const PAPER_REPLY_HOVER_STEP = 0.03;
const INK_REPLY_HOVER_STEP = 0.065;
const PAPER_FOLD_HOVER_STEP = 4.7;
const PAPER_FOLD_PRESS_STEP = 5.3;
const ACTION_INK = {
  light: { rest: 0.33, hover: 0.635, pressed: 0.73 },
  dark: { rest: 0.42, hover: 0.80, pressed: 0.89 },
};

/** @param {string} [hex] @returns {RGB | undefined} */
function rgb(hex) {
  const match = /^#([\da-f]{3}|[\da-f]{6})(?:[\da-f]{2})?$/i.exec(hex?.trim() ?? "");
  if (!match) return undefined;
  const digits = match[1].length === 3 ? match[1].replace(/./g, "$&$&") : match[1];
  return [parseInt(digits.slice(0, 2), 16), parseInt(digits.slice(2, 4), 16), parseInt(digits.slice(4, 6), 16)];
}

// The full-strength colors from Pi's OKHSL palette: hue i × 360/16 + 15°, saturation 0.85,
// and lightness 0.62 on dark backgrounds or 0.55 on light ones. QuickJS need not load Pi's
// terminal or its gamut converter. The parity test checks every color against Pi's TUI.
const DARK_HUES = [
  "#f15c71", "#eb6941", "#d57e27", "#bd8d23", "#a39a24", "#7ca730", "#46ae64", "#31ad8f",
  "#28aaaa", "#28a6c3", "#359fdf", "#6293f2", "#8e84f7", "#b76ef2", "#dd55d5", "#ef51a2",
].map(rgb);
const LIGHT_HUES = [
  "#e13e5c", "#d5562f", "#bd6e1d", "#a67c1d", "#8f871f", "#6c932a", "#3e9957", "#2a987d",
  "#239696", "#2192ac", "#248cc8", "#4a7fe8", "#7c6bf1", "#a851e8", "#cb3ac4", "#dd3490",
].map(rgb);

// Inverse OKHSL toe at 0.5. Comparing in Oklab avoids converting a, b and chroma
// just to choose which family of turn colors provides contrast to the background.
const LIGHT_CUTOFF = (0.5 ** 2 + 0.206 * 0.5) / (((1 + 0.206) / (1 + 0.03)) * (0.5 + 0.03));
/** @param {RGB} base */
function isDark(base) {
  const [r, g, b] = base.map(channel => {
    const encoded = channel / 255;
    return encoded <= 0.04045 ? encoded / 12.92 : ((encoded + 0.055) / 1.055) ** 2.4;
  });
  const l = Math.cbrt(0.4122214694707629 * r + 0.5363325372617349 * g + 0.0514459932675022 * b);
  const m = Math.cbrt(0.2119034958178251 * r + 0.6806995506452344 * g + 0.1073969535369405 * b);
  const s = Math.cbrt(0.0883024591900564 * r + 0.2817188391361215 * g + 0.6299787016738222 * b);
  return 0.210454268309314 * l + 0.793617774702305 * m - 0.0040720430116193 * s < LIGHT_CUTOFF;
}

/** @param {number} value */
const clampByte = value => Math.round(Math.min(255, Math.max(0, value)));
/** @param {readonly number[]} values */
const hex = values => "#" + values.map(value => clampByte(value).toString(16).padStart(2, "0")).join("");
/** @param {RGB} values */
const luma = ([r, g, b]) => 0.2126 * r + 0.7152 * g + 0.0722 * b;

/** @param {number} value @param {{at: number, normal: number, max: number}} scale */
function level(value, { at, normal, max }) {
  const strength = value <= at ? value * normal / at : normal + (value - at) * (max - normal) / (100 - at);
  return GUI_COLOR_GAIN * strength;
}

/** @param {RGB} base @param {RGB} color @param {number} change */
function tint(base, color, change) {
  // Normalize soft fills by display luma so a yellow turn is not much louder
  // or quieter than a purple one. Cap the mix for near-isoluminant themes.
  return { color, share: Math.min(0.22, change / Math.max(1, Math.abs(luma(color) - luma(base)))) };
}

/** @param {RGB} base @param {RGB} other @param {number} share @returns {RGB} */
function mix(base, other, share) {
  const part = (/** @type {0 | 1 | 2} */ i) => base[i] + share * (other[i] - base[i]);
  return [part(0), part(1), part(2)];
}

/** @param {RGB} color @returns {RGB} */
function rounded([r, g, b]) { return [clampByte(r), clampByte(g), clampByte(b)]; }

// Keep the TUI's additive mark strengths for stripes, independently
// of the surfaces a GUI control actually paints over.
/** @param {RGB} base @param {MarkLayer[]} parts */
function layered(base, parts) {
  const scale = 1 / Math.max(1, parts.reduce((sum, part) => sum + part.share, 0));
  return base.map((value, i) =>
    value + scale * parts.reduce((sum, part) => sum + part.share * (part.color[i] - value), 0));
}

const linear = Array.from({ length: 256 }, (_, value) => {
  const x = value / 255;
  return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
});
/** @param {RGB} color */
const luminance = ([r, g, b]) => 0.05 + 0.2126 * linear[r] + 0.7152 * linear[g] + 0.0722 * linear[b];

// A single RGB tick corrects quantization without changing the hue family.
/** @param {RGB} color @param {number} target */
function closestLuminance(color, target) {
  let nearest = color;
  let error = Math.abs(luminance(color) - target);
  for (const index of /** @type {const} */ ([0, 1, 2])) {
    for (const offset of [-1, 1]) {
      /** @type {RGB} */
      const candidate = [...color];
      candidate[index] = clampByte(candidate[index] + offset);
      const delta = Math.abs(luminance(candidate) - target);
      if (delta < error) {
        nearest = candidate;
        error = delta;
      }
    }
  }
  return nearest;
}

// Choose the smallest blend that stays visible after rounding to RGB bytes,
// or the closest step when matching the strength of peer colors matters more.
// Direction follows the page appearance; a pale hue or card token may need
// more range in that direction than the token alone can supply.
/** @type {Map<string, string>} */
const blends = new Map();
/** @param {string} parent @param {RGB | undefined} target @param {boolean} dark @param {number} step @param {boolean} [closest] */
function over(parent, target, dark, step, closest = false) {
  if (step <= 0) return parent;
  const base = rgb(parent);
  if (!base) return parent;
  const edge = dark ? 255 : 0;
  /** @type {RGB} */
  let ink = target ? rounded(target) : [edge, edge, edge];
  const baseLight = luminance(base);
  const targetLight = dark ? baseLight * (1 + step) : baseLight / (1 + step);
  const visible = (/** @type {number} */ value) => dark ? value >= targetLight : value <= targetLight;
  const key = `${parent}/${ink}/${dark}/${step}/${closest}`;
  if (blends.has(key)) return blends.get(key);
  if (!visible(luminance(ink))) {
    // Extend the same hue toward neutral ink only as far as necessary.
    for (const strength of [0.25, 0.5, 0.75, 1]) {
      const extended = rounded(mix(ink, [edge, edge, edge], strength));
      if (visible(luminance(extended))) { ink = extended; break; }
    }
  }
  let low = 0, high = 1;
  for (let i = 0; i < 10; i++) {
    const mid = (low + high) / 2;
    if (visible(luminance(rounded(mix(base, ink, mid))))) high = mid;
    else low = mid;
  }
  const choice = rounded(mix(base, ink, high));
  const result = hex(closest ? closestLuminance(choice, targetLight) : choice);
  if (blends.size >= 4096) blends.clear();
  blends.set(key, result);
  return result;
}

/** @param {NativeTheme} theme */
const darkPage = theme => isDark(rgb(theme.background) ?? [255, 255, 255]);

/** @param {NativeTheme & {foreground: string}} theme @param {string} [parent] */
function rpcRowSurface(theme, parent = theme.background) {
  const dark = darkPage(theme);
  return over(parent, rgb(theme.foreground), dark, dark ? INK_ROW_HOVER_STEP : PAPER_ROW_HOVER_STEP);
}

/** @param {NativeTheme & {foreground: string}} theme @param {string} [parent] */
function rpcReplySurface(theme, parent = theme.background) {
  const dark = darkPage(theme);
  return over(parent, rgb(theme.foreground), dark, dark ? INK_REPLY_HOVER_STEP : PAPER_REPLY_HOVER_STEP);
}

/** A standalone band steps from the turn; a header steps from its own card.
 * @param {NativeTheme & {foreground: string}} theme
 * @param {string | undefined} parent @param {boolean} onCard
 */
function rpcActivityBandSurface(theme, parent = theme.background, onCard) {
  if (onCard) return rpcRowSurface(theme, parent);
  const dark = darkPage(theme);
  return over(parent, rgb(theme.foreground), dark, dark ? INK_ACTIVITY_BAND_STEP : PAPER_ACTIVITY_BAND_STEP, true);
}

/** @param {NativeTheme} theme @param {RpcTurnColors} _turn @param {string} [_parent] @param {boolean} [_rowHighlighted] */
function rpcClockLayers(theme, _turn, _parent = theme.background, _rowHighlighted = false) {
  const dark = darkPage(theme);
  const foreground = rgb(theme.foreground);
  // Use one pill palette on every card and turn, including hover and press.
  const rest = over(theme.background, foreground, dark, dark ? 0.05 : 0.032);
  const hot = over(theme.background, foreground, dark, dark ? 0.12 : 0.08);
  const down = over(theme.background, foreground, dark, dark ? 0.16 : 0.12);
  return { rest, hot, down };
}

const DIVIDER_TINT = {
  double: { darkRest: 0.22, lightRest: 0.16, active: 0.42 },
  shadow: { darkRestStep: 0.315, lightRestStep: 0.247, active: 0.30 },
};
const TURN_RULE_STEP = { dark: 0.40, light: 0.25 };

/** @param {NativeTheme & {muted: string}} theme @param {"shadow" | "double"} style @param {boolean} active */
function rpcDividerColor(theme, style, active) {
  const page = rgb(theme.background);
  const ink = rgb(theme.muted);
  if (!page || !ink) return theme.muted;
  if (active) return hex(mix(page, ink, DIVIDER_TINT[style].active));
  const dark = isDark(page);
  if (style === "shadow") {
    const { darkRestStep, lightRestStep } = DIVIDER_TINT.shadow;
    return over(theme.background, ink, dark, dark ? darkRestStep : lightRestStep);
  }
  const { darkRest, lightRest } = DIVIDER_TINT.double;
  return hex(mix(page, ink, dark ? darkRest : lightRest));
}

/** Quiet secondary icon at rest; bring back foreground contrast on hover.
 * @param {NativeTheme & {foreground: string, muted: string}} theme
 * @param {boolean} [hovered]
 * @param {boolean} [pressed]
 */
function rpcActionColor(theme, hovered = false, pressed = false) {
  const base = rgb(theme.background);
  const ink = rgb(theme.foreground);
  if (!base || !ink) return hovered ? theme.foreground : theme.muted;
  const strengths = isDark(base) ? ACTION_INK.dark : ACTION_INK.light;
  return hex(mix(base, ink, pressed ? strengths.pressed : hovered ? strengths.hover : strengths.rest));
}

/** Keep the Paper chevron legible on its hovered row without changing its resting ink.
 * @param {NativeTheme & {foreground: string, muted: string}} theme
 * @param {string} [parent]
 * @param {boolean} [hovered]
 * @param {boolean} [pressed]
 */
function rpcFoldChevronColor(theme, parent = theme.background, hovered = false, pressed = false) {
  if (!hovered || darkPage(theme)) return rpcActionColor(theme, hovered, pressed);
  return over(parent, rgb(theme.foreground), false, pressed ? PAPER_FOLD_PRESS_STEP : PAPER_FOLD_HOVER_STEP);
}

/** Active Go to or Copy glyph over its painted plate, not the page.
 * @param {NativeTheme & {foreground: string, muted: string}} theme
 * @param {string} plate
 * @param {boolean} [pressed]
 */
function rpcPlatedActionColor(theme, plate, pressed = false) {
  if (darkPage(theme)) return rpcActionColor(theme, true, pressed);
  return over(plate, rgb(theme.foreground), false, pressed ? 5.6 : 5.2);
}

/** Secondary action plates over the actual row surface.
 * @param {NativeTheme & {foreground: string}} theme @param {string} [parent]
 */
function rpcActionLayers(theme, parent = theme.background) {
  const dark = darkPage(theme);
  const ink = rgb(theme.foreground);
  const hot = over(parent, ink, dark, dark ? INK_ACTION_HOVER_STEP : 0.105);
  const down = dark ? over(parent, ink, true, 0.40) : over(hot, ink, false, 0.132);
  return { hot, down };
}

/** A native code chip needs a visible step from the surface actually behind it.
 * @param {NativeTheme & {foreground: string}} theme
 * @param {string} parent
 */
function rpcMarkdownCodeSurface(theme, parent) {
  const dark = darkPage(theme);
  return over(parent, rgb(theme.foreground), dark, dark ? 0.13 : 0.06);
}

/** Keep bold reasoning ink secondary without sacrificing text contrast.
 * @param {NativeTheme & {muted: string}} theme
 * @param {string} [parent]
 * @returns {`#${string}`}
 */
function rpcReasoningColor(theme, parent = theme.background) {
  return /** @type {`#${string}`} */ (over(parent, rgb(theme.muted), darkPage(theme), 3.65));
}

/** Keep status hue without letting a dot outrank metadata.
 * @param {{muted: string}} theme @param {string} [status]
 */
function rpcStatusColor(theme, status) {
  const metadata = rgb(theme.muted);
  const ink = status && rgb(status);
  return metadata && ink ? hex(mix(metadata, ink, 0.22)) : theme.muted;
}

/** A signal such as a running dot or a prompt: clearly hued, but still tied to the text ink so it never shouts.
 * @param {{foreground: string, muted: string}} theme @param {string} [signal]
 */
function rpcSignalColor(theme, signal) {
  const ink = rgb(theme.foreground);
  const hue = signal && rgb(signal);
  return ink && hue ? hex(mix(ink, hue, 0.62)) : theme.muted;
}

/** Notice ink keeps the theme's severity hue without mixing it with foreground text.
 * @param {{muted: string}} theme @param {string} [signal]
 */
function rpcNoticeSignalColor(theme, signal) {
  const muted = rgb(theme.muted);
  const hue = signal && rgb(signal);
  return muted && hue ? hex(mix(hue, muted, 0.2)) : theme.muted;
}

/** A failed tool uses the theme's error hue as a soft fill over its turn.
 * @param {{background: string, danger?: string, error?: string, ansi1?: string}} theme
 * @param {string} [parent]
 */
function rpcToolErrorSurface(theme, parent = theme.background) {
  const base = rgb(parent) ?? rgb(theme.background);
  const error = rgb(theme.danger ?? theme.error ?? theme.ansi1);
  return base && error ? hex(mix(base, error, isDark(base) ? 0.18 : 0.12)) : parent;
}

/** Keep a card distinct over the actual row beneath it, including on hover.
 * @param {NativeTheme} theme @param {string} [color] @param {string} [parent]
 */
function rpcCardSurface(theme, color, parent = theme.background) {
  const dark = darkPage(theme);
  return over(parent, color && rgb(color), dark, dark ? 0.13 : 0.075);
}

/**
 * A role-specific theme-derived or configured surface.
 * @param {NativeTheme & {foreground: string, accent?: string}} theme
 * @param {number} _turn @param {"user" | "assistant"} role
 * @param {{turns?: boolean, userBubbleColor?: string, agentBubbleColor?: string}} preferences
 * @returns {string}
 */
function rpcBubbleSurface(theme, _turn, role, preferences) {
  const background = rgb(theme.background);
  if (!background) return theme.background;
  const configured = role === "user" ? preferences.userBubbleColor : preferences.agentBubbleColor;
  const custom = configured && configured !== "auto" ? rgb(configured) : undefined;
  if (custom) return hex(custom);
  if (role === "assistant") return over(theme.background, undefined, false, 0.08);
  const accent = rgb(theme.accent) ?? rgb(theme.foreground);
  return accent ? hex(mix(background, accent, 0.16)) : theme.background;
}

/** Compose the native tint layers against the active theme.
 * @param {number} turn @param {NativeTheme} theme @param {TurnPreferences} preferences
 * @param {boolean} [hovered] @returns {RpcTurnColors}
 */
function rpcTurnColors(turn, theme, preferences, hovered = false) {
  if (turn <= 0 || !preferences.turns) return {};
  const base = rgb(theme.background);
  if (!base) return {};
  const dark = isDark(base);
  const hues = dark ? DARK_HUES : LIGHT_HUES;
  const hue = hues[((turn - 1) * TURN_STRIDE) % hues.length];
  const stripe = { color: hue, share: level(preferences.turnStripeMix, GUI_MIX.stripe) / 100 };
  const stripeUnder = [];
  /** @type {RpcTurnColors} */
  const result = {};
  const background = level(preferences.turnBackgroundMix, GUI_MIX.fill);
  if (preferences.turnBackground && background > 0) {
    stripeUnder.push(tint(base, hue, background));
    result.tint = over(theme.background, hue, dark, (dark ? 0.075 : 0.055) * background / 1.68);
    result.fill = result.tint;
  }
  const hover = level(preferences.turnHoverMix, GUI_MIX.hover);
  if (hovered && preferences.turnHover && hover > 0) {
    const chosen = preferences.turnHoverColor === "turn" ? hue : rgb(preferences.turnHoverColor);
    const hoverHue = mix(chosen ?? hue, hue, HOVER_HUE_SHARE);
    stripeUnder.push(tint(base, hoverHue, hover));
    const target = dark ? mix([112, 112, 112], mix(hoverHue, hue, 0.75), 0.36) : hoverHue;
    const step = dark ? INK_TURN_HOVER_STEP : PAPER_TURN_HOVER_STEP;
    result.fill = over(result.tint ?? theme.background, target, dark, step * hover / 3.42);
  }
  if (preferences.turnClock && preferences.turnClockMix > 0) {
    result.clock = { hue, strength: level(preferences.turnClockMix, GUI_MIX.clock) / GUI_COLOR_GAIN };
  }
  if (preferences.turnStripe !== "off") {
    const mark = preferences.turnStripe === "block" ? "stripe" : "line";
    result[mark] = hex(layered(base, [...stripeUnder, stripe]));
  }
  // The rule sits between turns: keep its hue, but normalize against the page
  // so every turn has a divider of the same visual strength.
  if (preferences.turnSeparator) {
    result.rule = over(theme.background, hue, dark, dark ? TURN_RULE_STEP.dark : TURN_RULE_STEP.light, true);
  }
  return result;
}

/** @param {{ subject: string, targets: string[] }} decision */
function plannotatorSubject(decision) {
  const bundle = /^(\d+) files\b/.exec(decision.subject);
  if (bundle) return `${bundle[1]} files`;
  if (decision.targets.length > 1) return `${decision.targets.length} files`;
  const target = decision.targets[0];
  if (!target) return decision.subject;
  try {
    const url = new URL(target);
    const pr = /\/(?:pull|pulls)\/(\d+)(?:\/|$)/.exec(url.pathname);
    if (pr) return `PR #${pr[1]}`;
    const mr = /\/(?:-\/)?merge_requests\/(\d+)(?:\/|$)/.exec(url.pathname);
    if (mr) return `MR !${mr[1]}`;
    return `${url.host}${url.pathname === '/' ? '' : url.pathname}${url.search}`;
  } catch {
    return target.replace(/[\\/]+$/, '').split(/[\\/]/).pop() || decision.subject;
  }
}
/**
 * Project ordered history into Chat turns without changing the source.
 * Saved assistant stopReason marks a stopped run except for toolUse; the next
 * assistant/tool/reasoning row starts the reaction. Live state refines the tail.
 * Pi records no run-start marker: auto-continuation after a terminal stop and
 * an invisible assistant response are ambiguous in old sessions.
 * Mixed communication groups use the first member's kind and sender.
 *
 * @param {readonly import('./chat-work-groups.js').ChatSourceRow[]} rows
 * @param {import('./chat-work-groups.js').ChatLiveContext} [live]
 * @param {{ splitAfterPause?: boolean }} [options]
 * @returns {import('./chat-work-groups.js').ChatSequenceRow[]}
 */
function chatWorkGroups(rows, live = { active: false }, options = {}) {
  /** @type {import('./chat-work-groups.js').ChatSequenceRow[]} */
  const sequence = [];
  /** @type {import('./chat-work-groups.js').ChatSourceRow[]} */
  const pending = [];
  /** @type {import('./chat-work-groups.js').ChatAgentTurn | undefined} */
  let agent;
  /** @type {import('./chat-work-groups.js').ChatWorkRow | undefined} */
  let work;
  /** @type {import('./chat-work-groups.js').ChatCommunicationRow | undefined} */
  let communication;
  /** @type {Map<string, import('./chat-work-groups.js').ChatWorkRow>} */
  const owners = new Map();
  /** @type {import('./chat-work-groups.js').ChatWorkRow | undefined} */
  let lastToolWork;
  let anchor = 'start';
  let lastKind = '';
  let workHasReasoning = false;
  let stopped = false;
  let splitSinceUser = false;
  /** @type {number | undefined} */
  let lastActivity;
  /** @type {number[]} End and delivery events can occur after later-projected rows. */
  let pendingActivity = [];
  /** @type {{ id: string, end?: number }[]} */
  let tools = [];
  /** @type {number | undefined} */
  let burstStart;

  const ensureAgent = () => {
    if (!agent) {
      agent = { id: `agent:${anchor}`, kind: 'agent', parts: [] };
      if (options.splitAfterPause && burstStart !== undefined) agent.startedAt = burstStart;
      sequence.push(agent);
    }
    return agent;
  };
  /** @param {number | undefined} boundary */
  const finishWork = boundary => {
    if (!work) return;
    work.state = 'done';
    work.label = work.hasTools || !workHasReasoning ? 'worked' : 'thought';
    if (Number.isFinite(boundary) && (work.endedAt === undefined || boundary > work.endedAt)) work.endedAt = boundary;
    if (work.startedAt !== undefined && work.endedAt !== undefined && work.endedAt > work.startedAt) work.duration = work.endedAt - work.startedAt;
    work = undefined;
    workHasReasoning = false;
  };
  const createWork = () => {
    if (!work) {
      work = { id: `work:${anchor}`, kind: 'work', state: 'done', label: 'thought', memberIds: [], hasTools: false };
      ensureAgent().parts.push(work);
    }
    return work;
  };

  for (const row of rows) {
    if (row.pendingSend) { pending.push(row); continue; }
    if (row.kind === 'send-receipt' || (row.kind === 'assistant' && row.placeholder) || row.usageOnly ||
        (row.kind === 'reasoning' && row.id.endsWith('.usage') && row.text === 'Model usage')) continue;
    const communicationKind = row.kind === 'delivery'
      ? row.delivery?.plannotator ? 'plannotator' : row.customType === 'stereo-ask-answer' ? 'answer' : row.customType === 'herdr-replica' ? row.agentKind === 'sub-agent' ? 'sub-agent' : 'replica'
        : row.customType === 'herdr-agents-wait' ? 'agents-stopped'
        : !row.customType && row.delivery ? 'message' : undefined
      : undefined;
    /** @type {{ id: string, end?: number }[]} */
    let carry = [];
    let split = false;
    let continueWork = false;
    if (options.splitAfterPause && row.kind !== 'user') {
      const timed = row.kind === 'assistant' || row.kind === 'reasoning' || row.kind === 'tool' || communicationKind;
      const time = row.messageStartTimestamp ?? (communicationKind ? row.entryTimestamp : undefined) ?? (row.kind === 'tool' ? row.startedAt : row.timestamp);
      if (timed && Number.isFinite(time)) {
        // Ends and result deliveries update the window at their recorded time,
        // without opening a bubble. They may follow an interleaved message.
        for (const eventTime of pendingActivity) {
          if (eventTime <= time && (lastActivity === undefined || eventTime > lastActivity)) lastActivity = eventTime;
        }
        pendingActivity = pendingActivity.filter(eventTime => eventTime > time);
        if (agent && lastActivity !== undefined && time - lastActivity >= 120_000) {
          continueWork = !!work && !stopped;
          carry = continueWork ? tools.filter(tool => tool.end === undefined || tool.end > time) : [];
          if (work) { work.endedAt = time; finishWork(time); }
          agent = undefined;
          communication = undefined;
          anchor = row.id;
          burstStart = time;
          split = true;
          splitSinceUser = true;
        }
        if (!agent && burstStart === undefined) burstStart = time;
        if (lastActivity === undefined || time > lastActivity) lastActivity = time;
        tools = tools.filter(tool => tool.end === undefined || tool.end > time);
      }
      if (Number.isFinite(row.messageEndTimestamp)) pendingActivity.push(row.messageEndTimestamp);
      if (row.kind === 'tool' && Number.isFinite(row.resultTimestamp)) pendingActivity.push(row.resultTimestamp);
    }
    const resumeWork = () => {
      if (!continueWork) return;
      const group = createWork();
      group.memberIds.push(...carry.map(tool => tool.id));
      group.hasTools = carry.length > 0;
      workHasReasoning = carry.length === 0;
      group.startedAt = burstStart;
      for (const tool of carry) if (tool.end !== undefined && (group.endedAt === undefined || tool.end > group.endedAt)) group.endedAt = tool.end;
      lastKind = 'work';
    };
    if (split && !communicationKind) resumeWork();
    if (row.kind === 'user') {
      finishWork(row.timestamp);
      sequence.push(row);
      agent = undefined;
      communication = undefined;
      anchor = row.id;
      lastKind = 'user';
      stopped = false;
      lastActivity = undefined;
      pendingActivity = [];
      splitSinceUser = false;
      burstStart = undefined;
      tools = [];
      continue;
    }
    if (row.kind === 'assistant') {
      finishWork(row.timestamp);
      communication = undefined;
      ensureAgent().parts.push(row);
      anchor = row.id;
      lastKind = 'assistant';
      stopped = row.stopReason !== undefined && row.stopReason !== 'toolUse';
      tools = [];
      continue;
    }
    if (row.kind === 'reasoning' || row.kind === 'tool') {
      communication = undefined;
      stopped = false;
      const group = createWork();
      const firstMember = group.memberIds.length === 0;
      group.memberIds.push(row.id);
      if (row.kind === 'tool') {
        group.hasTools = true;
        lastToolWork = group;
        if (typeof row.callId === 'string') owners.set(row.callId, group);
        if (options.splitAfterPause) tools.push({ id: row.id, end: row.resultTimestamp });
      } else workHasReasoning = true;
      const start = row.kind === 'tool' ? row.startedAt : row.timestamp;
      if (firstMember && Number.isFinite(start)) group.startedAt = start;
      if (Number.isFinite(start) && (group.endedAt === undefined || start > group.endedAt)) group.endedAt = start;
      if (row.kind === 'tool' && Number.isFinite(row.startedAt) && Number.isFinite(row.durationMs)) {
        const end = row.startedAt + row.durationMs;
        if (group.endedAt === undefined || end > group.endedAt) group.endedAt = end;
      }
      if (row.stopReason && row.stopReason !== 'toolUse') stopped = true;
      lastKind = 'work';
      continue;
    }
    if (row.kind === 'delivery') {
      const kind = communicationKind;
      if (kind) {
        if (!split && !stopped && work) {
          work.memberIds.push(row.id);
          lastKind = 'work';
        } else {
          finishWork(undefined);
          if (!communication) {
            communication = { id: `communication:${row.id}`, kind: 'communication', memberIds: [], communicationKind: kind,
              startedAt: options.splitAfterPause ? row.entryTimestamp ?? row.timestamp : row.timestamp, sender: row.sender ?? (kind === 'message' ? { name: row.delivery.name, address: row.delivery.address } : undefined) };
            ensureAgent().parts.push(communication);
          }
          communication.memberIds.push(row.id);
          const communicationTime = options.splitAfterPause ? row.entryTimestamp ?? row.timestamp : row.timestamp;
          if (Number.isFinite(communicationTime)) communication.endedAt = communicationTime;
          if (communication.startedAt !== undefined && communication.endedAt !== undefined && communication.endedAt > communication.startedAt) communication.duration = communication.endedAt - communication.startedAt;
          anchor = row.id;
          lastKind = 'communication';
        }
        if (split) resumeWork();
        continue;
      }
      const owner = typeof row.parentToolCallId === 'string' ? owners.get(row.parentToolCallId) : typeof row.requestId === 'string' ? owners.get(row.requestId) : undefined;
      const fallback = owner ?? lastToolWork;
      if (fallback && fallback.kind === 'work') fallback.memberIds.push(row.id);
      else { finishWork(row.timestamp); ensureAgent().parts.push(row); anchor = row.id; lastKind = 'other'; }
      continue;
    }
    finishWork(row.timestamp);
    communication = undefined;
    ensureAgent().parts.push(row);
    anchor = row.id;
    lastKind = 'other';
  }
  if (live.active && (lastKind === 'user' || lastKind === 'work')) {
    if (options.splitAfterPause && !agent && burstStart === undefined && Number.isFinite(live.startedAt)) burstStart = live.startedAt;
    const group = createWork();
    if (agent?.parts[0] === group && live.startedAt !== undefined && (!options.splitAfterPause || !splitSinceUser)) group.startedAt = live.startedAt;
    group.state = group.hasTools || (!workHasReasoning && group.memberIds.length > 0) ? 'working' : 'thinking';
    group.label = group.state;
    group.endedAt = undefined;
  } else finishWork(undefined);
  return [...sequence, ...pending];
}

const SECOND = 1000;
const MINUTE = 60;
const HOUR = 60 * MINUTE;
const ANIMATION_PERIOD = 1400;
const HOVER_PERIOD = 1000;
const DOT_DELAY = 200;
const FRAME_INTERVAL = 200;

/** Format a duration in milliseconds, preserving the width of all subordinate units. */
function formatWorkDuration(milliseconds) {
  const seconds = Math.floor(Math.max(0, milliseconds) / SECOND);
  const pad = value => String(value).padStart(2, "0");
  if (seconds < MINUTE) return `${seconds}s`;
  if (seconds < HOUR) return `${Math.floor(seconds / MINUTE)}m ${pad(seconds % MINUTE)}s`;
  return `${Math.floor(seconds / HOUR)}h ${pad(Math.floor(seconds / MINUTE) % MINUTE)}m ${pad(seconds % MINUTE)}s`;
}

/** Each digit has its own cell; unit letters and spaces keep their natural width. */
function workDurationCells(milliseconds) {
  return [...formatWorkDuration(milliseconds)].map(text => ({ text, digit: /\d/.test(text) }));
}

/** Discrete samples of the mockup's staggered fade and hover hop. */
function workDotFrame(milliseconds, hovered) {
  const period = hovered ? HOVER_PERIOD : ANIMATION_PERIOD;
  const peak = hovered ? 0.30 : 0.35;
  const end = hovered ? 0.60 : 0.70;
  const low = hovered ? 0.4 : 0.25;
  return [0, 1, 2].map(index => {
    const phase = ((milliseconds - index * DOT_DELAY) % period + period) % period / period;
    const progress = phase < peak ? phase / peak : phase < end ? (end - phase) / (end - peak) : 0;
    const eased = (1 - Math.cos(Math.PI * progress)) / 2;
    return { opacity: low + (1 - low) * eased, lift: hovered ? 3 * eased : 0 };
  });
}

/**
 * One shared animation clock for visible live work lines. The owner calls setActive
 * when viewport/window visibility changes, and dispose when the view is destroyed.
 * `after` returns a cancellable host task; no timer remains when inactive.
 */
class WorkLineClock {
  constructor({ after, wake, now = Date.now }) {
    this.after = after;
    this.wake = wake;
    this.now = now;
    this.active = false;
    this.task = undefined;
  }

  setActive(active) {
    if (active === this.active) return;
    this.active = active;
    if (!active) {
      this.task?.cancel();
      this.task = undefined;
      return;
    }
    this.wake();
    this.schedule();
  }

  schedule() {
    this.task = this.after(FRAME_INTERVAL, () => {
      this.task = undefined;
      if (!this.active) return;
      this.wake();
      this.schedule();
    });
  }

  frame() { return this.now(); }
  dispose() { this.setActive(false); }
}

return {rpcTurnColors,rpcBubbleSurface,rpcClockLayers,chatWorkGroups,formatWorkDuration,workDotFrame};
})();
const display={"side":"left","chatWidth":79,"layout":"columns","chatHeight":21,"advancedRendering":true,"showTimestamps":true,"showCopyButtons":true,"showToolDurations":true,"showModelUsage":false,"showToolbar":true,"showPaneHeaders":true,"autoPaneHeaderRows":32,"compactTools":true,"groupTools":true,"nestedTree":true,"streamTools":true,"streamDelay":5,"buttonStyle":"text","turns":true,"turnClock":true,"turnStripe":"block","turnBackground":false,"turnSeparator":true,"turnClockMix":10,"turnStripeMix":20,"turnBackgroundMix":8,"turnHoverMix":10,"turnHoverColor":"#808080","turnHover":true,"goTo":"both","piWindows":"combined","sharedBroker":false};

// Same timing as the installed work panel.
function workLinePresentation(work, now) {
  const live = work.state !== "done";
  const elapsed = live && Number.isFinite(work.startedAt) ? Math.max(0, now - work.startedAt) : work.duration;
  const milliseconds = elapsed >= 1000 ? elapsed : undefined;
  const labels = { thinking: "Thinking for", working: "Working for", thought: "Thought for", worked: "Worked for" };
  const label = Number.isFinite(milliseconds) ? labels[work.label] : labels[work.label].replace(/ for$/, "");
  return { live, milliseconds, label };
}
