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
 * chats, storage: from the half in the window. changed(): runs after each change. wayFrom(question, questions): when the user
 * goes on to another question after the answer to this one, a function that goes there. questions: all that go with it.
 */
module.exports = function createStore({chats,storage,changed,wayFrom = () => {}}) {
  // heard: {messages, dismissals} of each chat as JSON. known: what they say, see readQuestions().
  const known = new Map(),heard = new Map();
  // sending, faults: by the key of the question.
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
    const sameAs = ({key,at,passed}) => JSON.stringify([key,at,passed]);
    const before = new Map(openQuestions().map(question => [sameAs(question),question]));
    function keep(question) {
      const own = before.get(sameAs(question));
      // An error belongs to the question as it was.
      if (!own && !sending.has(question.key)) faults.delete(question.key);
      return own ?? question;
    }
    groups = [...known].flatMap(([chat,{open}]) => open.map(questions => ({id:questions[0].key,chat,level:levelOf(questions),questions:questions.map(keep)}))).sort(byUrgency);
    for (const group of groups) for (const question of group.questions) question.group = group;
    for (const {closed} of known.values()) for (const {question:{key},answer} of closed) {
      if (sending.has(key)) continue;
      // The user can open a cleared question again, and finds what they began.
      if (answer === NO_ANSWER) faults.delete(key);
      else forget(key);
    }
    changed();
  }
  const openQuestions = () => groups.flatMap(({questions}) => questions);
  const findQuestion = key => openQuestions().find(question => question.key === key);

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
    // An attached file does not survive the end of the window.
    storage.set(question.key,isAnswered({...answer,files:[]}) ? {...answer,files:[]} : undefined);
    faults.delete(question.key);
    changed();
  }
  const isSending = ({key}) => sending.has(key);
  /**
   * The questions whose answers go together with this one, in their order. These are all open ones of its message when each
   * has an answer, or else only this one.
   */
  function batchOf(question) {
    const {chat,message} = question;
    const all = openQuestions().filter(one => one.chat === chat && one.message === message && !isSending(one)).sort((one, other) => one.place - other.place);
    return all.every(one => isAnswered(answerOf(one))) ? all : [question];
  }

  /** Whether the user still answers questions in this chat after these. A passed one does not count, or it would hold the chat for ever. */
  function hasMore(chat, questions) {
    const given = new Set(questions.map(({key}) => key));
    return known.get(chat).open.flat().some(question => !given.has(question.key) && !question.passed && !isSending(question));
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
    levels:LEVELS,noAnswer:NO_ANSWER,read,answerOf,change,batchOf,isSending,
    groups:() => groups,
    /** The questions of a group whose answers are not on their way. */
    leftOf:({questions}) => questions.filter(question => !isSending(question)),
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
    /** Why the last try to send from this question failed, or undefined. */
    faultOf:({key}) => faults.get(key),
    wordsOf:question => answerWords(answerOf(question)),
    pick(question, index) {
      const {label} = question.options[index],{picked} = answerOf(question);
      const others = question.multi ? picked.filter(item => item !== label) : [];
      change(question,{skip:false,picked:picked.includes(label) ? others : question.options.map(option => option.label).filter(item => item === label || others.includes(item))});
    },
    skip:question => change(question,{skip:!answerOf(question).skip}),
    /**
     * Sends the answer to this question, with those of batchOf(). getWords(questions): {key: the comments of this question as
     * Markdown}. The answers stay when they do not arrive. isHere(): whether the user still waits at the form. Only then they
     * go on to the next question.
     */
    async send(question, getWords = async () => ({}), isHere = () => true) {
      const {key,chat} = question;
      if (isSending(question) || findQuestion(key) !== question || !isAnswered(answerOf(question))) return;
      // A message of the user can end the questions while the pictures of the comments load.
      const questions = batchOf(question),given = questions.map(answerOf);
      const goOn = wayFrom(question,questions),stays = !!goOn || hasMore(chat,questions);
      let hasArrived = false,isSent = false;
      function arrive() {
        if (!hasArrived && isHere()) goOn?.();
        hasArrived = true;
      }
      for (const {key} of questions) {
        sending.add(key);
        faults.delete(key);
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
        faults.set(key,error.message);
      }
      for (const {key} of questions) sending.delete(key);
      collect();
      if (isSent) arrive();
    }
  };
};
