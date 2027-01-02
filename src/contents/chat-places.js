// The chat as a content: what the user can comment on in it, where that is now, and its words for the agent.
// The annotator does not read a place of the chat. A place is {turn, index} for an answer, {turn, own} for the message of the
// user, or {turn, step, side, title} for a step, see step-places.js. With {from, to, quote} it is on words, with {whole} on a step.
// A place in a target outside the message is plain data: {message, index}, with the ID of a message of its turn, see asData().
const {offsetOf,rangeIn,selectedIn,wordAt} = require('contents/text');
const sentences = new Intl.Segmenter(undefined,{granularity:'sentence'});

module.exports = function createChatPlaces({chat,history,keepHistory,openStep}) {
  const repliesOf = row => [...row.querySelectorAll('.reply .response')];
  const messageOf = row => row.querySelector(':scope > .u-wrap .bubble');
  // A sample has no IDs, and nothing comes before its first turn.
  const isOf = (mark,row,index) => mark.turn ? row.turn === mark.turn :
    typeof mark.message === 'number' ? mark.message === index : !!row.turn?.responses?.some(({agentId}) => agentId === mark.message);
  const rowOf = mark => [...chat.children].find((row,index) => isOf(mark,row,index));
  const steps = require('contents/step-places')({columns:{chat,history},keepHistory,rowFor:rowOf,openStep});
  const isOnStep = mark => mark.step !== undefined;
  // A step stands in both columns. Without a column it is the one where the user commented.
  const sideOf = column => column && column === history;

  /** The element whose words the place counts. */
  function rootOf(mark,column) {
    if (isOnStep(mark)) return steps.contentOf(mark,sideOf(column));
    const row = rowOf(mark);
    return row && (mark.own ? messageOf(row) : repliesOf(row)[mark.index]);
  }
  // An extension draws its block again at any time, and a file in the answer gets its content and its comments later.
  // That moves all words after it.
  function follow(mark,root) {
    const text = root.textContent,{quote} = mark;
    if (text.slice(mark.from,mark.to) === quote || !root.querySelector('.reply-block,.reply-embed')) return;
    // All that changed stands before the words, or they are there only once.
    const moved = mark.from + text.length - mark.of,first = text.indexOf(quote);
    const at = moved >= 0 && text.slice(moved,moved + quote.length) === quote ? moved : text.includes(quote,first + 1) ? -1 : first;
    if (at >= 0) Object.assign(mark,{from:at,to:at + quote.length,of:text.length});
  }
  /** The words of the place in a column, or nothing if they are gone. */
  function rangeOf(mark,column) {
    if (mark.whole) return steps.rowRanges(mark,sideOf(column))[0];
    const root = rootOf(mark,column);
    if (!root) return;
    follow(mark,root);
    if (root.textContent.slice(mark.from,mark.to) !== mark.quote) return;
    return rangeIn(root,mark.from,mark.to) || undefined;
  }

  /** The place of the selected words. */
  function selected(word) {
    const start = word?.startContainer ?? (getSelection().rangeCount && getSelection().getRangeAt(0).startContainer);
    if (!start) return;
    const node = start.nodeType === 1 ? start : start.parentElement,step = node && steps.at(node);
    const root = step?.root || node?.closest('#chat .reply .response,#chat .turn>.u-wrap .bubble');
    const range = root && (word || selectedIn(root));
    // A file in the answer has comments of its own. Three clicks on the paragraph before it end at its start.
    const embedOf = node => (node.closest ? node : node.parentElement).closest('.takes-comments');
    if (!range || root.contains(embedOf(start))) return;
    const embed = embedOf(range.endContainer);
    if (embed && root.contains(embed)) range.setEndBefore(embed);
    // Three clicks on a line of code end after the number of the next line, which is not part of the words.
    const next = !range.endOffset && range.endContainer.parentElement?.closest('.code-row');
    if (next && !next.contains(start)) range.setEndBefore(next);
    const raw = range.toString(),quote = raw.trim();
    if (!quote) return;
    const from = offsetOf(root,start,range.startOffset) + raw.indexOf(quote);
    const row = root.closest('.turn');
    const place = step?.place || {turn:row.turn,...(root.matches('.bubble') ? {own:true} : {index:repliesOf(row).indexOf(root)})};
    return {...place,from,to:from + quote.length,of:root.textContent.length,quote};
  }

  // The words with their sentence and the ones next to it, or with the item of a list and its title.
  function excerpt(mark) {
    const range = rangeOf(mark);
    const element = range?.startContainer.parentElement;
    const item = element?.closest('li');
    const block = item || element?.closest('p,h1,h2,h3,h4,h5,h6,pre,td,th');
    if (!block || !block.contains(range.endContainer)) {
      const text = mark.passage || mark.quote;
      return {text,start:0,end:text.length,from:0,to:text.length};
    }
    const prefix = new Range();
    prefix.selectNodeContents(rootOf(mark));
    prefix.setEndBefore(block);
    const from = mark.from - prefix.toString().length;
    const to = from + mark.quote.length;
    const text = block.textContent;
    const part = {text,start:0,end:text.length,from,to};
    if (item) {
      const heading = item.parentElement.previousElementSibling;
      if (heading?.matches('h1,h2,h3,h4,h5,h6') || heading?.matches('p') && heading.textContent.trim().endsWith(':')) {
        part.heading = heading.textContent.trim();
      }
      return part;
    }
    const bounds = Array.from(sentences.segment(text),({index,segment}) => ({
      start:index + segment.length - segment.trimStart().length,end:index + segment.trimEnd().length
    }));
    const first = bounds.findIndex(bound => bound.end > from);
    const last = bounds.findLastIndex(bound => bound.start < to);
    if (first < 0 || last < first) return part;
    if (from === bounds[first].start && to === bounds[last].end) return part;
    part.start = bounds[Math.max(first - 1,0)].start;
    part.end = bounds[Math.min(last + 1,bounds.length - 1)].end;
    return part;
  }
  /** The words for the agent, as parts of a quote. */
  function quoteRuns(mark) {
    if (isOnStep(mark)) {
      if (mark.whole) return [...(mark.title === mark.quote ? [] : [{text:mark.title + '\n'}]),{text:mark.quote,bold:true}];
      // Without the numbers of the lines, which the page has and the user does not select.
      const words = mark.passage || mark.quote;
      return [{text:mark.title + (words.includes('\n') ? '' : '\n')},words.includes('\n') ? {code:words} : {text:words,bold:true}];
    }
    const {text,heading,start,from,to,end} = excerpt(mark);
    const runs = mark.own ? [{text:'My message:\n'}] : [];
    if (heading) runs.push({text:heading + '\n'});
    if (start < from) runs.push({text:text.slice(start,from)});
    runs.push({text:text.slice(from,to),bold:true});
    if (to < end) runs.push({text:text.slice(to,end)});
    return runs;
  }

  return {
    columns:[chat,history],rowOf,rootOf,rangeOf,selected,quoteRuns,whole:steps.whole,
    quickComment(event) {
      const {target} = event;
      if (event.button || !chat.contains(target) || target.isContentEditable ||
          target.closest('a,button,input,textarea,select,summary,.takes-comments,[role=button]')) return;
      const mode = require('shortcuts').click(event);
      if (!mode) return;
      const word = wordAt(chat,event),mark = word && selected(word);
      // A drag can start between words. Only a click needs a word at the pointer.
      return {mode,mark};
    },
    isIn:(mark,row) => rowOf(mark) === row,
    isSame:(a,b) => rowOf(a) === rowOf(b) && ['index','own','step','from','to'].every(name => a[name] === b[name]),
    /** The place of an answer without its turn, so that it can be stored and shown in another view of the chat. */
    asData({turn,...mark}) {
      return turn ? {...mark,message:turn.responses?.find(({agentId}) => agentId)?.agentId ?? [...chat.children].findIndex(row => row.turn === turn)} : mark;
    },
    /** The other way: the message saves its comments with their turn. */
    withTurn({message,...mark}) {
      return message === undefined ? mark : {...mark,turn:rowOf({message}).turn};
    },
    columnOf:mark => mark.side ? history : chat,
    /** The user goes on with this comment in another column. */
    moveTo(mark,column) { if (isOnStep(mark)) mark.side = column === history; },
    /** All ranges that show the place, in both columns. */
    rangesOf:mark => (isOnStep(mark) ? [chat,history].flatMap(column => mark.whole ? steps.rowRanges(mark,column === history) : rangeOf(mark,column)) : [rangeOf(mark)]).filter(Boolean),
    /** Whether a button can stand after the words. */
    takesTag:mark => !isOnStep(mark),
    putTag(tag,range) {
      range.collapse(false);
      // The content of a block can be a form, so the tag stands at its end.
      const block = range.endContainer.parentElement.closest('.reply-block');
      if (block) block.append(tag);
      else range.insertNode(tag);
    },
    /** The parts of a row that an extension draws again at any time. */
    changingIn:row => row.querySelectorAll('.reply .reply-block'),
    rowAt:node => (node.closest ? node : node.parentElement)?.closest('.turn'),
    /** The quotes with comments in a message that the user sent. */
    sentQuotes:row => row.turn?.feedback ? messageOf(row)?.querySelectorAll(':scope > blockquote:has(strong,pre)') || [] : [],
    /** Opens what hides the words. */
    reach(mark,range) {
      if (!isOnStep(mark)) return;
      steps.open(mark,range);
      // Long content of a step scrolls by itself.
      range.startContainer.parentElement.closest('.call-content>*,summary')?.scrollIntoView({block:'nearest'});
    },
    /** Shows the start of the last message. */
    showLast() {
      const row = chat.lastElementChild,message = messageOf(row);
      if (message.getBoundingClientRect().top >= chat.getBoundingClientRect().top) return;
      chat.follow = false;
      (row.querySelector('.u-time') || message).scrollIntoView({block:'start'});
    }
  };
};
