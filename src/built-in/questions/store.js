// The questions of all chats and the answers that are not sent. A window has one store, and all its chats show it.
const {LANGUAGE,isAnswered,answerWords,buildMessage,findAnswer} = require('./text');
const {NO_ANSWER,DISMISSALS,readQuestions} = require('./asked');

const LEVELS = ['Urgent','Waits for you','When you have time'];
const emptyAnswer = () => ({picked:[],text:'',files:[],comments:[],skip:false});
const isPassed = ([{passed}]) => passed;
const levelOf = questions => isPassed(questions) ? 2 : questions.some(({urgent}) => urgent) ? 0 : questions[0].background ? 2 : 1;
/** Those that the user passed by are many, and stand after the new ones. */
const byUrgency = (one, other) => one.level - other.level || isPassed(one.questions) - isPassed(other.questions)
  || String(one.questions[0].at).localeCompare(String(other.questions[0].at));

/**
 * chats, storage: from the half in the window. changed(): runs after each change. wayFrom(group, batch): when the user
 * goes on to another question after this answer, a function that goes there. batch: all groups whose answers go with it.
 */
module.exports = function createStore({chats,storage,changed,wayFrom = () => {}}) {
  // heard: {messages, dismissals} of each chat as JSON. known: what they say, see readQuestions().
  const known = new Map(),heard = new Map();
  const answers = new Map(),sending = new Set(),faults = new Map();
  // An answer is with the agent before the chat has it: {key: {at, answer}}.
  const sent = new Map();
  let groups = [],target;

  function readChat(chat) {
    const cleared = new Set(clearedOf(chat)),{messages,dismissals} = JSON.parse(heard.get(chat));
    return readQuestions(chat,messages,{dismissals,isCleared:({id}) => cleared.has(id),sentTo({key,at}) {
      const own = sent.get(key);
      return own?.at === at ? own.answer : undefined;
    }});
  }
  /** The same objects for the same questions, so that a form stays as it is. */
  function collect() {
    const sameAs = questions => JSON.stringify(questions.map(({key,at,passed}) => [key,at,passed]));
    const before = new Map(groups.map(group => [sameAs(group.questions),group]));
    groups = [...known].flatMap(([chat,{open}]) => open.map(questions => {
      const group = before.get(sameAs(questions)),id = questions[0].key;
      // An error belongs to the question as it was.
      if (!group && !sending.has(id)) faults.delete(id);
      return group ?? {id,chat,level:levelOf(questions),questions};
    })).sort(byUrgency);
    for (const group of groups) for (const question of group.questions) question.group = group;
    for (const {closed} of known.values()) for (const {question:{key},answer} of closed) {
      if (sending.has(key)) continue;
      // The user can open a cleared question again, and finds what they began.
      if (answer === NO_ANSWER) faults.delete(key);
      else forget(key);
    }
    changed();
  }
  const findQuestion = key => groups.flatMap(({questions}) => questions).find(question => question.key === key);

  function answerOf({key}) {
    if (!answers.has(key)) answers.set(key,{...emptyAnswer(),...storage.get(key)});
    return answers.get(key);
  }
  function forget(key) {
    answers.delete(key);
    faults.delete(key);
    storage.set(key,undefined);
  }
  function change(question, part) {
    const answer = {...answerOf(question),...part};
    answers.set(question.key,answer);
    // An attached file and a recording do not survive the end of the window.
    const kept = {...answer,files:[],isRecording:undefined};
    storage.set(question.key,isAnswered(kept) ? kept : undefined);
    faults.delete(question.group.id);
    changed();
  }
  const count = group => group.questions.filter(question => isAnswered(answerOf(question))).length;
  /** How many questions of the group still need an answer. The answers go only together. */
  const missing = group => group.questions.length - count(group);
  /**
   * The groups whose answers go together with this one: all of its message when each question there has an answer, or else
   * only this one.
   */
  function batchOf(group) {
    const [{chat,message}] = group.questions;
    const all = groups.filter(({chat:own,questions:[first]}) => own === chat && first.message === message && !sending.has(first.key));
    return all.every(one => !missing(one)) ? all : [group];
  }

  /** Whether the user still answers questions in this chat after these groups. A passed one does not count, or it would hold the chat for ever. */
  function hasMore(chat, batch) {
    const given = new Set(batch.map(({id}) => id));
    return known.get(chat).open.some(([{key,passed}]) => !given.has(key) && !passed && !sending.has(key));
  }

  const closedOf = chat => known.get(chat)?.closed ?? [];
  const clearedKey = chat => JSON.stringify(['cleared',chat]);
  const clearedOf = chat => storage.get(clearedKey(chat)) ?? [];
  function setCleared(chat, ids) {
    storage.set(clearedKey(chat),ids.length ? ids : undefined);
    if (heard.has(chat)) known.set(chat,readChat(chat));
    collect();
  }

  // An answer of a machine can be older than the one before it: {chat: the number of the last one}.
  const taken = new Map();
  let serial = 0,names;
  function read(ids = chats.list()) {
    const number = ++serial;
    chats.findBlocks(LANGUAGE,found => {
      const all = new Set(chats.list()),news = found.map(({chat,messages,entries}) => ({chat,said:JSON.stringify({messages,dismissals:entries})})).filter(({chat,said}) => {
        if (!all.has(chat) || number < taken.get(chat)) return false;
        taken.set(chat,number);
        return said !== heard.get(chat);
      });
      for (const {chat,said} of news) {
        heard.set(chat,said);
        known.set(chat,readChat(chat));
      }
      // An agent that writes comes here each second. Buttons that are drawn again under the pointer lose the click.
      if (news.length) collect();
    },ids,DISMISSALS);
  }
  chats.watch(ids => {
    const all = new Set(chats.list()),gone = [...known.keys()].filter(id => !all.has(id));
    for (const id of gone) for (const map of [known,heard,taken]) map.delete(id);
    const before = names;
    names = JSON.stringify(groups.map(({chat}) => chats.describe(chat)));
    if (gone.length || names !== before) collect();
    if (ids.length) read(ids);
  });

  // The user answered or cleared a question in another window.
  storage.watch(key => {
    const [kind,chat] = JSON.parse(key);
    if (key !== clearedKey(chat)) {
      const value = storage.get(key),files = answers.get(key)?.files ?? [];
      if (value) answers.set(key,{...emptyAnswer(),...value,files});
      else answers.delete(key);
    } else if (heard.has(chat)) known.set(chat,readChat(chat));
    collect();
  });

  return {
    levels:LEVELS,noAnswer:NO_ANSWER,read,answerOf,change,count,missing,batchOf,
    groups:() => groups,
    /** Whether the questions still call the user. Those that the user passed by do not. */
    calls:({questions}) => !isPassed(questions),
    groupsOf:chat => groups.filter(group => group.chat === chat),
    find:findQuestion,
    /** The questions of a chat that are over: [{question, answer, dismissal}]. */
    closedOf,
    /** The same without the ones that the user cleared or the agent closed. */
    listOf(chat) {
      const cleared = new Set(clearedOf(chat));
      return closedOf(chat).filter(({question,dismissal}) => !dismissal && !cleared.has(question.id));
    },
    /** Takes questions of one chat out of the list: answered ones, and those that the user passed by. They stay in the chat. Returns the way back. */
    clear(questions) {
      const [{chat}] = questions,before = clearedOf(chat),ids = new Set(closedOf(chat).map(({question}) => question.id));
      setCleared(chat,[...before.filter(id => ids.has(id)),...questions.map(({id}) => id)]);
      return () => setCleared(chat,before);
    },
    /** Takes these groups out of the Inbox, also those that an agent waits for. It hears nothing. Returns the way back. */
    clearGroups(groups) {
      const undo = [...Map.groupBy(groups.flatMap(({questions}) => questions),({chat}) => chat).values()].map(questions => this.clear(questions));
      return () => undo.forEach(run => run());
    },
    /** Opens a question that the user cleared without an answer, or that the agent closed. Fails when the chat did not keep it. */
    async reopen({key,id,mark,chat}) {
      const isDismissed = closedOf(chat).some(({question,dismissal}) => dismissal && question.mark === mark);
      const back = {question:mark,isOpen:true};
      sent.delete(key);
      if (isDismissed) {
        // The form opens at once. The entry comes back with the next look at the chat.
        const {messages,dismissals} = JSON.parse(heard.get(chat));
        heard.set(chat,JSON.stringify({messages,dismissals:[...dismissals,back]}));
      }
      setCleared(chat,clearedOf(chat).filter(one => one !== id));
      if (!isDismissed) return;
      try {
        await chats.addEntry(chat,DISMISSALS,back);
      } catch (error) {
        read([chat]);
        throw error;
      }
    },
    describe:chats.describe,
    /** Shows the question in its chat, also when that chat is not open yet. starts: the keys go to its form. */
    async goTo({chat,key}, {starts = false} = {}) {
      await chats.open(chat);
      target = {chat,key,starts};
      changed();
    },
    /** The question where this chat must go now, as {key, starts}. Only once. */
    takeTarget(chat) {
      // A new chat has no ID yet, and it is not the target when there is none.
      if (!target || target.chat !== chat) return;
      const {key,starts} = target;
      target = undefined;
      return {key,starts};
    },
    isSending:({id}) => sending.has(id),
    /** Why the last try to send failed, or undefined. */
    faultOf:({id}) => faults.get(id),
    wordsOf:question => answerWords(answerOf(question)),
    pick(question, index) {
      const {label} = question.options[index],{picked} = answerOf(question);
      const others = question.multi ? picked.filter(item => item !== label) : [];
      change(question,{skip:false,picked:picked.includes(label) ? others : question.options.map(option => option.label).filter(item => item === label || others.includes(item))});
    },
    skip:question => change(question,{skip:!answerOf(question).skip}),
    /**
     * Sends the answers of this group, with those of batchOf(). getWords(questions): {key: the files and the comments of
     * this answer as Markdown}. The answers stay when they do not arrive. isHere(): whether the user still waits at the form.
     * Only then they go on to the next question.
     */
    async send(group, getWords = async () => ({}), isHere = () => true) {
      const {id,chat} = group;
      if (sending.has(id) || !groups.includes(group) || missing(group)) return;
      // A message of the user can end the questions while the pictures of the comments load.
      const batch = batchOf(group),questions = batch.flatMap(({questions}) => questions).sort((one, other) => one.place - other.place);
      const given = questions.map(answerOf),goOn = wayFrom(group,batch),stays = !!goOn || hasMore(chat,batch);
      let hasArrived = false,isSent = false;
      function arrive() {
        if (!hasArrived && isHere()) goOn?.();
        hasArrived = true;
      }
      for (const {id} of batch) {
        sending.add(id);
        faults.delete(id);
      }
      changed();
      try {
        const words = await getWords(questions);
        const message = buildMessage(questions,questions.map(({key},index) => ({...given[index],words:words[key]})));
        await chats.write(chat,message,{stays,queued:arrive});
        isSent = true;
        for (const question of questions) sent.set(question.key,{at:question.at,answer:findAnswer(question,message,questions) ?? NO_ANSWER});
        if (heard.has(chat)) known.set(chat,readChat(chat));
      } catch (error) {
        faults.set(id,error.message);
      }
      for (const {id} of batch) sending.delete(id);
      collect();
      if (isSent) arrive();
    }
  };
};
