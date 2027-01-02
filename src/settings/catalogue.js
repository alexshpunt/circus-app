// The settings that an agent can change when the user asks for it. Each one reads and writes its value as its page does.
// The private projects, what agents and clowns can read, and all keys, passwords and logins are not here: only the user
// changes them.
const {QUESTIONS} = require('settings/questions');
const PART_SIZES = ['10','20','50'];

const problem = (message, hint) => Object.assign(new Error(message),{hint});

/** A setting with the values on and off. */
const toggle = ({get,set,...about}) => ({...about,values:['on','off'],get:() => get() ? 'on' : 'off',set:value => set(value === 'on')});

/**
 * The settings of the window. sidebar: gives keepsClosed(), helperLook(), projectLook() and asks() with their setters. source:
 * see source.js, or nothing without an agent host. textWidth: see workspace/text-width.js. switches: see
 * extensions/switches.js. extensions(): [{name, title}].
 */
function ownSettings({sidebar,source,textWidth,switches,extensions}) {
  const known = () => source?.settings() ?? {};
  const change = edit => {
    const settings = structuredClone(known());
    edit(settings);
    return source.changeSettings(settings);
  };
  const width = (place, title, about) => ({name:place === 'alone' ? 'text.width' : 'text.width-beside-panel',title,about,values:['wide','medium','narrow'],
    get:() => textWidth.value[place],set:value => textWidth.set(place,value)});
  return [
    toggle({name:'archive',title:'Archive',about:'Keep closed chats in the archive. Off: they are deleted at once.',get:sidebar.keepsClosed,set:sidebar.setKeepsClosed}),
    {name:'sidebar.helpers',title:'Helpers in the sidebar',about:'How a folded chat shows its helpers: line has their icons in a second line, stack shows the edges of their cards.',
      values:['line','stack'],get:sidebar.helperLook,set:sidebar.setHelperLook},
    {name:'sidebar.projects',title:'Projects in the sidebar',about:'How a folded project looks: line shows its active chats in a second line, name shows only its name.',
      values:['line','name'],get:sidebar.projectLook,set:sidebar.setProjectLook},
    {name:'clown.figure',title:'Moving figure of a clown',about:'A clown stands in its chat as a moving figure and shows what it does.',values:['on','off'],get:sidebar.clownFigure,set:sidebar.setClownFigure},
    ...Object.entries(QUESTIONS).map(([key,[title]]) => toggle({name:'ask.' + key.replace(/[A-Z]/g,letter => '-' + letter.toLowerCase()),title,about:title + '. Off: Circus acts at once.',
      get:() => sidebar.asks(key),set:value => sidebar.setAsks(key,value)})),
    // No state: the list is for `circus settings`, and the page of the notifications shows the switch.
    ...sidebar.canNotify() ? [toggle({name:'notifications.windows',title:'Notifications of Windows',about:'Windows shows a notification when an agent needs the user or failed while another window is in front.',get:sidebar.notifies,set:sidebar.setNotifies})] : [],
    toggle({name:'notifications.sound',title:'Sound of notifications',about:'Circus plays a sound when an agent needs the user or failed while another window is in front.',get:sidebar.sounds,set:sidebar.setSounds}),
    toggle({name:'notifications.finished',title:'Notifications of finished tasks',about:'The notification and the sound also come when an agent finished its task.',get:sidebar.tellsFinished,set:sidebar.setTellsFinished}),
    width('alone','Width of the text','The width of the text in a chat without its side panel.'),
    width('beside','Width of the text beside the side panel','The width of the text in a chat while its side panel is open.'),
    ...known().summaries ? [toggle({name:'summaries',title:'Work summaries',about:'A small model writes one line about each finished block of work. It costs tokens.',
      get:() => known().summaries.enabled,set:value => change(({summaries}) => {summaries.enabled = value})})] : [],
    // An older agent host has no parts.
    ...known().summaries?.part_size ? [{name:'summaries.calls',title:'Calls in a part of the work',about:'Long work gets a summary for each part with this number of calls.',values:PART_SIZES,
      get:() => String(known().summaries.part_size),set:value => change(({summaries}) => {summaries.part_size = Number(value)})}] : [],
    ...known().provider_limits === undefined ? [] : [toggle({name:'limits',title:'Limits of the plan',about:'Chats of Pi and OpenCode ask the provider how much of the plan is used, and the tab Usage shows it.',
      get:() => known().provider_limits,set:value => change(settings => {settings.provider_limits = value})})],
    // If nobody picks the records in any project, there is nothing to turn on.
    // No state: the list is for `circus settings`, and the page of the memory shows the switch.
    ...known().memory_recall === undefined || [known().memory_model,...Object.values(known().memory_projects ?? {}).map(({model}) => model)].every(model => model === 'nobody') ? [] : [toggle({name:'memory.records',title:'Records with each message',about:'Records of the memory come with each message of the user, but not with those of agents. Off: no message goes to a decision model, and an agent finds records only with circus memory. A chat can have its own choice.',
      get:() => known().memory_recall,set:value => change(settings => {settings.memory_recall = value})})],
    ...extensions().map(({name,title}) => toggle({name:'extension.' + name,title:`Extension ${title}`,about:`The extension ${title}, in all chats.`,
      get:() => switches.isOn(name),set:value => switches.set(name,value)}))
  ];
}

/** own(): the settings of the window now. changed(): runs after each change. */
function createCatalogue({own,changed}) {
  const added = new Set(),all = () => [...own(),...[...added].flatMap(settings => settings() ?? [])];
  function find(name) {
    const setting = all().find(setting => setting.name === name);
    if (setting) return setting;
    throw problem(`There is no setting "${name}" that an agent can change.`,'circus settings lists them. If the user wants another setting, tell where it is in the window.');
  }
  return {
    /**
     * settings(): [{name, title, about, values, get(), set(value), accepts(value)}]. All values are texts. accepts: takes a
     * value that is not in the list. Returns the function that takes them away.
     */
    add(settings) {
      added.add(settings);
      return () => added.delete(settings);
    },
    /** name: only this one. */
    list:name => (name ? [find(name)] : all()).map(({name,title,about,values,get}) => ({name,title,about,values,value:get()})),
    /** Resolves with {name, title, from, to}. Fails with a hint when the setting or the value is not there. */
    async change(name, wanted) {
      const {title,values,accepts = () => false,get,set} = find(name),from = get();
      const to = values.find(value => value.toLowerCase() === wanted.toLowerCase()) ?? (accepts(wanted) ? wanted : undefined);
      if (to === undefined) throw problem(`${name} cannot be "${wanted}".`,`Its values are: ${values.join(', ')}`);
      if (to !== from) {
        await set(to);
        changed();
      }
      return {name,title,from,to};
    }
  };
}

module.exports = {createCatalogue,ownSettings};
