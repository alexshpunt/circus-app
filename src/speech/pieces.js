// The pieces of one thought. In a conversation without buttons each pause sends a piece at once, and the agent waits for the
// end of the thought. What the user points at goes between them. Until the agent answers, the chat shows all of it as one
// message: in the row of the first one, with one player and one text, and with each mark between the words around it. The
// rows of the others keep only the work of the agent.
const voiceText = require('speech/voice-text');
const {joinWav} = require('speech/recorder');

const isOnlyRecording = text => voiceText.withoutAddress(text).trim() === `![${voiceText.NAME}]()`;

/**
 * chat: the element with the rows. isAnswered(turn): the agent wrote or said something in it. assets: the attachments of the
 * page by their reference. readKept(path): a recording as a Blob. head(turns): draws the text and the state of the message in
 * the row of the first turn again.
 */
module.exports = function createPieces({chat,assets,isAnswered,readKept,head}) {
  // {address: Blob}, so a new piece reads only its own recording.
  const sounds = new Map();
  /** What a message is in a conversation: a "piece" of speech, a "whole" thought or a "mark". */
  function kindOf({user,value = user,talk}) {
    const known = talk ?? voiceText.talkOf(assets.get(voiceText.addresses(value)[0])?.mark ?? '');
    return known && !isOnlyRecording(value) ? 'mark' : known;
  }
  // After a whole thought new words begin a new one, but a mark still belongs to it.
  const goesOn = (last, next) => next === 'mark' || !!next && last !== 'whole';

  /** Lists of turns that belong together, for each turn in one. */
  function findThoughts(turns) {
    const found = new Map();
    let thought,last;
    for (const turn of turns) {
      const kind = kindOf(turn);
      if (!kind) {
        thought = undefined;
        continue;
      }
      if (!thought || !goesOn(last,kind)) thought = [];
      thought.push(turn);
      found.set(turn,thought);
      last = kind;
      if (isAnswered(turn)) thought = undefined;
    }
    return found;
  }
  async function read(address) {
    if (!sounds.has(address)) {
      const file = assets.get(address)?.file ?? await readKept(address);
      sounds.set(address,file);
    }
    return sounds.get(address);
  }
  // One player for all recordings. It speaks on while the next one comes, and gets the longer sound when it stops.
  // hasMarks: the text below it has everything in its order, so the message itself does not show.
  async function play(bubble, text, hasMarks = false) {
    const addresses = voiceText.addresses(text),key = addresses.join('\n');
    let place = bubble.querySelector(':scope>.joined-sound');
    if (addresses.length < 2 && !hasMarks) return place?.remove();
    if (!place) bubble.prepend(place = Object.assign(document.createElement('div'),{className:'joined-sound'}));
    place.classList.toggle('with-marks',hasMarks);
    if (place.wanted === key) return;
    place.wanted = key;
    if (!key) return place.replaceChildren();
    const player = place.firstChild ?? Object.assign(document.createElement('audio'),{controls:true,preload:'metadata',ariaLabel:voiceText.NAME});
    let sound;
    try { sound = await joinWav(await Promise.all(addresses.map(read))); } catch (error) {
      console.warn('The recordings have no common sound:',error);
    }
    if (place.wanted !== key) return;
    // Without a common sound each recording keeps its own player.
    if (!sound) return place.replaceChildren();
    if (!place.firstChild) place.append(player);
    const set = () => {
      const at = player.currentTime,goesOn = player.ended;
      URL.revokeObjectURL(player.src);
      player.src = URL.createObjectURL(sound);
      if (at) player.currentTime = at;
      if (goesOn) player.play().catch(() => {});
    };
    player.onpause = player.onended = null;
    if (player.paused) return set();
    // At its end a player pauses first.
    player.onpause = () => {if (!player.ended) set()};
    player.onended = set;
  }

  return {
    /** The groups of messages that wait for the agent. They show as one message too. */
    group(waiting) {
      const groups = [];
      for (const entry of waiting) {
        const last = groups.at(-1),kind = last && kindOf(last.at(-1));
        if (kind && goesOn(kind,kindOf(entry)) && last[0].mode === entry.mode) last.push(entry);
        else groups.push([entry]);
      }
      return groups;
    },
    play,
    isOnlySound:texts => texts.every(isOnlyRecording),
    isMark:turn => kindOf(turn) === 'mark',
    /** Joins and parts the rows as the turns are now. */
    show(turns) {
      const thoughts = findThoughts(turns);
      for (const row of chat.children) {
        const own = thoughts.get(row.turn),thought = own?.length > 1 ? own : undefined;
        const isFirst = thought?.[0] === row.turn,key = !thought ? '' : isFirst ? thought.map(({user,messageId,receipt}) => [user,messageId,receipt]).join('\n') : 'joined';
        row.classList.toggle('goes-on',!!thought && thought.at(-1) !== row.turn);
        if ((row.thoughtKey ?? '') === key) continue;
        row.thoughtKey = key;
        row.classList.toggle('joined',!!thought && !isFirst);
        row.thought = isFirst ? thought : undefined;
        head(row);
      }
    }
  };
};
