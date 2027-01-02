// The voice in the settings of a chat: who speaks there, and who turns its recordings into text. A chat keeps only what
// differs from the settings, so another choice there moves all other chats.
const createSample = require('./sample');
const NOBODY = 'nobody',SETTINGS = 'settings',HERE = 'This computer';
// So many rows need a search.
const MANY = 10;
const NOBODY_HINT = 'Voice messages of this chat stay without text.';

const dollars = (price, unit) => price && `$${price < .1 ? price : price.toFixed(2)} per ${unit}`;

/** circus: see api.js. openPage: {voice(), text()} open the pages of the settings. Returns {meet(speaker, speech)}. */
module.exports = function addChatVoice(circus, openPage) {
  const {chat,kit,transcription} = circus,{esc} = kit,texts = transcription?.forChat,box = document.createElement('div');
  let speaker,speech,menu;
  box.className = 'chat-voice';
  const field = (what, name) => `<div class="chat-field" data-field="${what}"><span id="chat-${what}">${name}</span>
    <button type="button" class="minibtn settings-pick" data-pick="${what}" aria-labelledby="chat-${what}" title="${name}"></button><small></small></div>`;
  box.innerHTML = field('voice','Voice') + (texts ? field('text','Transcribed by') : '');
  const find = query => box.querySelector(query);
  // The menu covers the card, so the reason of a failure stands in the menu.
  const sample = createSample({speech:() => speech,failed:reason => menu.update(reason),changed:() => menu.update()});

  // Each kind of choice: its groups of rows, the row of the settings, and the one that the user chose for this chat.
  const kinds = {
    voice:{
      search:'Search voices and models',
      groups() {
        return speech.state().models.map(model => ({name:model.name,rows:model.voices.map(voice => this.rowOf(model,voice))}));
      },
      rowOf({id:model,about,service,minute}, {id:voice,name}) {
        const place = speech.state().services.find(({id}) => id === service)?.name,who = {model,voice};
        return {id:this.idOf(who),name,place:place ?? HERE,price:place ? dollars(minute,'minute') : 'free',about,canListen:true,who};
      },
      unlisted({model:id,voice}) {
        const model = speech.state().models.find(model => model.id === id);
        return model?.isOpen && this.rowOf(model,{id:voice,name:voice});
      },
      general() {
        const {model,voice} = speech.state();
        return {model,voice};
      },
      own:() => speaker.voiceOf(chat.id),
      idOf:({model,voice}) => `${model} ${voice}`,
      nameOf:({voice}) => voice,
      // Without speech in the settings the agents do not hear of it, so no single chat can have it.
      isClosed:() => !speech.state().isOn,closed:'Turn on in Settings…',
      choose:who => speaker.setVoice(chat.id,who)
    },
    text:{
      nobody:'Nobody',
      groups() {
        const {models,services,programs = []} = texts.state(),rowOf = (by, more) => ({id:this.idOf(by),by,who:by,...more});
        const here = models.filter(({isReady}) => isReady).map(({id,name,about}) => rowOf({source:id},{name,about,place:HERE,price:'free',note:'free'}));
        const others = programs.filter(({isReady}) => isReady).map(({id,name,about}) => rowOf({source:id},{name,about}));
        return [...here.length ? [{name:HERE,rows:here}] : [],...others.length ? [{name:'Other programs',rows:others}] : [],...services.filter(({isReady}) => isReady).map(service => {
          const offered = service.models ?? [{id:service.model,name:service.model}];
          return {name:service.name,rows:offered.map(({id,name,hour}) => rowOf({source:service.id,model:id},{name,place:service.name,price:dollars(hour,'hour'),note:hour && `$${hour.toFixed(2)}`}))};
        })];
      },
      general() {
        const {used,services} = transcription.state(),model = services.find(({id}) => id === used)?.model;
        return used ? {source:used,...model && {model}} : undefined;
      },
      unlisted({source,model}) {
        const service = transcription.state().services.find(({id,isReady}) => id === source && isReady);
        return service && service.model === model && {name:model,place:service.name};
      },
      own() {
        const by = texts.choice();
        return by?.source === NOBODY ? NOBODY : by;
      },
      idOf:({source,model = ''}) => `${source} ${model}`,
      nameOf:({source,model}) => model ?? source,
      isClosed() { return !this.own() && !this.groups().length; },closed:'Set up in Settings…',
      choose:by => texts.choose(by === NOBODY ? {source:NOBODY} : by)
    }
  };
  const rowsOf = kind => kind.groups().flatMap(({rows}) => rows);
  /**
   * The row of a choice. unlisted(): one that works without a row in the menu, because an agent can choose any name of a
   * service. What is gone has only the name that is left.
   */
  const rowOf = (kind, who) => !who || who === NOBODY ? {name:kind.nobody}
    : rowsOf(kind).find(({id}) => id === kind.idOf(who)) || kind.unlisted(who) || {name:kind.nameOf(who),price:'not set up any more'};

  function paintField(what) {
    const kind = kinds[what],place = find(`[data-field=${what}]`),button = place.querySelector('button'),isClosed = kind.isClosed();
    const own = isClosed ? undefined : kind.own(),row = isClosed ? {name:kind.closed} : rowOf(kind,own ?? kind.general());
    button.innerHTML = isClosed ? esc(row.name) : kit.pickValue(esc(row.name),[]);
    button.classList.toggle('own',!!own);
    button.toggleAttribute('data-closed',isClosed);
    place.querySelector('small').textContent = isClosed ? '' : [own ? 'Only this chat' : 'As in Settings',row.price].filter(Boolean).join(' · ');
  }
  function paint() {
    find('[data-field=voice]').hidden = !speech?.state();
    if (speech?.state()) paintField('voice');
    if (texts) paintField('text');
    card.place();
  }

  const factsOf = ({place,price,about}) => `<b>${esc([place,price].filter(Boolean).join(' · '))}</b>${esc(about ?? '')}`;
  function openMenu(what, anchor) {
    const kind = kinds[what],groups = kind.groups(),own = kind.own(),general = rowOf(kind,kind.general());
    const used = !own || own === NOBODY ? kind.general() : own,usedId = used && kind.idOf(used);
    const leave = run => (...values) => {
      sample.stop();
      run(...values);
    };
    menu = kit.choose({
      anchor,name:`chat-${what}s`,label:anchor.title,groups,
      current:!own ? SETTINGS : own === NOBODY ? NOBODY : kind.idOf(own),
      start:groups.find(({rows}) => rows.some(({id}) => id === usedId))?.name,
      general:[{id:SETTINGS,name:'As in Settings',note:general.name},...kind.nobody ? [{id:NOBODY,name:kind.nobody}] : []],
      search:rowsOf(kind).length > MANY ? kind.search : undefined,
      facts:row => row.id === SETTINGS ? general.place ? factsOf(general) : '' : row.id === NOBODY ? `<b>${NOBODY_HINT}</b>` : factsOf(row),
      more:{name:'Add…',title:'Set up more in Settings',run:leave(openPage[what])},
      sound:{playing:sample.playing,listen({id,who}) {
        if (sample.playing() !== id) return sample.play(id,who);
        sample.stop();
        menu.update();
      }},
      closed:sample.stop,
      pick:leave(({id,who}) => {
        kind.choose(id === SETTINGS ? undefined : id === NOBODY ? NOBODY : who);
        paint();
      })
    });
  }
  box.onclick = ({target}) => {
    const button = target.closest('[data-pick]');
    if (!button) return;
    const {pick} = button.dataset;
    if ('closed' in button.dataset) openPage[pick](); else openMenu(pick,button);
  };
  const card = circus.addChatSettings({title:'Voice',box,paint() {
    paint();
    // An agent or another window can change the settings meanwhile.
    speech?.read();
    texts?.latest();
  }});
  texts?.watch(paint);
  return {
    /** Both come from the half in the window. Returns the way back. */
    meet(givenSpeaker, givenSpeech) {
      [speaker,speech] = [givenSpeaker,givenSpeech];
      paint();
      const stop = speech.watch(paint);
      return () => {
        stop();
        sample.stop();
        speech = undefined;
        paint();
      };
    }
  };
};
