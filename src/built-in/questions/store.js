// The questions of all chats and the answers that are not sent. A window has one store, and all its chats show it.
const {LANGUAGE,findBlocks,keyOf,parseQuestion,isAnswered,answerWords,buildMessage,findAnswer} = require('./text');

const createShown = require('./shown');

const LEVELS = ['Urgent','Waits for you','When you have time'];
const NO_ANSWER = 'No answer';
const emptyAnswer = () => ({picked:[],text:'',files:[],comments:[],skip:false});
const isPassed = ([{passed}]) => passed;
const levelOf = questions => isPassed(questions) ? 2 : questions.some(({urgent}) => urgent) ? 0 : questions[0].background ? 2 : 1;
/** Those that the user passed by are many, and stand after the new ones. */
const byUrgency = (one, other) => one.level - other.level || isPassed(one.questions) - isPassed(other.questions)
  || String(one.questions[0].at).localeCompare(String(other.questions[0].at));

/** chats, storage: from the half in the window. changed(): runs after each change. */
module.exports = function createStore({chats,storage,changed}) {
  // heard: the messages of each chat as JSON. known: what they say, {open: [[question]], closed: [{question, answer}]}.
  const known = new Map(),heard = new Map();
  const answers = new Map(),sending = new Set(),faults = new Map();
  // An answer is with the agent before the chat has it: {key: {at, answer}}.
  const sent = new Map();
  let groups = [],target;

  function readChat(chat) {
    const last = new Map(),open = [],closed = [],messages = JSON.parse(heard.get(chat)),cleared = new Set(clearedOf(chat));
    messages.forEach(({from_user:isUser,text,time},index) => {
      if (isUser) return;
      const replies = messages.slice(index + 1).filter(({from_user}) => from_user).map(({text}) => text);
      const all = findBlocks(text).map((block,number) => {
        const background = block.info === 'background';
        // The user wrote something else, and the agent went on. The question stays, but nothing waits for it.
        return {key:keyOf(chat,block),id:`${time}#${number}`,chat,at:time,background,passed:!background && replies.length > 0,before:block.before,...parseQuestion(block.source)};
      });
      const plain = [];
      for (const question of all) {
        last.set(question.key,question);
        const own = sent.get(question.key);
        const answer = replies.map(reply => findAnswer(question,reply,all)).find(answer => answer !== undefined) ?? (own?.at === time ? own.answer : undefined);
        if (answer !== undefined || cleared.has(question.id)) closed.push({question,answer:answer ?? NO_ANSWER});
        else if (question.background) open.push([question]);
        else {
          if (!plain.length) open.push(plain);
          plain.push(question);
        }
      }
    });
    // An agent can ask the same again. Only the last one counts.
    const isLast = question => last.get(question.key) === question;
    return {open:open.map(questions => questions.filter(isLast)).filter(({length}) => length),closed:closed.filter(({question}) => isLast(question))};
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
    // An attached file does not survive the end of the window.
    storage.set(question.key,isAnswered({...answer,files:[]}) ? {...answer,files:[]} : undefined);
    faults.delete(question.group.id);
    changed();
  }
  const count = group => group.questions.filter(question => isAnswered(answerOf(question))).length;
  /** How many questions of the group still need an answer. The answers go only together. */
  const missing = group => group.questions.length - count(group);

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
      const all = new Set(chats.list()),news = found.filter(({chat,messages}) => {
        if (!all.has(chat) || number < taken.get(chat)) return false;
        taken.set(chat,number);
        return JSON.stringify(messages) !== heard.get(chat);
      });
      for (const {chat,messages} of news) {
        heard.set(chat,JSON.stringify(messages));
        known.set(chat,readChat(chat));
      }
      // An agent that writes comes here each second. Buttons that are drawn again under the pointer lose the click.
      if (news.length) collect();
    },ids);
  }
  chats.watch(ids => {
    const all = new Set(chats.list()),gone = [...known.keys()].filter(id => !all.has(id));
    for (const id of gone) for (const map of [known,heard,taken]) map.delete(id);
    const before = names;
    names = JSON.stringify(groups.map(({chat}) => chats.describe(chat)));
    if (gone.length || names !== before) collect();
    if (ids.length) read(ids);
  });

  return {
    /** Where the Inbox is. */
    shown:createShown(() => groups),
    levels:LEVELS,noAnswer:NO_ANSWER,read,answerOf,change,count,missing,
    groups:() => groups,
    /** Whether the questions still call the user. Those that the user passed by do not. */
    calls:({questions}) => !isPassed(questions),
    groupsOf:chat => groups.filter(group => group.chat === chat),
    find:findQuestion,
    /** The questions of a chat that are over: [{question, answer}]. */
    closedOf,
    /** The same without the ones that the user cleared. */
    listOf(chat) {
      const cleared = new Set(clearedOf(chat));
      return closedOf(chat).filter(({question}) => !cleared.has(question.id));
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
    /** Opens a question that the user cleared without an answer. */
    reopen({key,id,chat}) {
      sent.delete(key);
      setCleared(chat,clearedOf(chat).filter(one => one !== id));
    },
    describe:chats.describe,
    /** Shows the question in its chat, also when that chat is not open yet. */
    async goTo({chat,key}) {
      await chats.open(chat);
      target = {chat,key};
      changed();
    },
    /** The key of the question where this chat must go now. Only once. */
    takeTarget(chat) {
      // A new chat has no ID yet, and it is not the target when there is none.
      if (!target || target.chat !== chat) return;
      const {key} = target;
      target = undefined;
      return key;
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
    /** getWords(): {key: the comments of this question as Markdown}. The answers stay when they do not arrive. */
    async send(group, getWords = async () => ({})) {
      const {id,chat,questions} = group;
      if (sending.has(id) || !groups.includes(group) || missing(group)) return;
      // A message of the user can end the questions while the pictures of the comments load.
      const given = questions.map(answerOf);
      sending.add(id);
      faults.delete(id);
      changed();
      try {
        const words = await getWords();
        const message = buildMessage(questions,questions.map(({key},index) => ({...given[index],words:words[key]})));
        await chats.write(chat,message);
        for (const question of questions) sent.set(question.key,{at:question.at,answer:findAnswer(question,message,questions) ?? NO_ANSWER});
        if (heard.has(chat)) known.set(chat,readChat(chat));
      } catch (error) {
        faults.set(id,error.message);
      }
      sending.delete(id);
      collect();
    }
  };
};
