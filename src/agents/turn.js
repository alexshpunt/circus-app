// The agent of one chat: what it does now, what stops it and how it goes on. The facts stay in the last
// turn, so that a saved chat continues from them. The player of the prototype does the simulated work.
const {agentOf,faultOf,doing} = require('agents/state');
const {nowHtml,nowTextHtml,faultHtml,askHtml} = require('agents/views');
const {loginHtml} = require('agents/login-card');
const {createTroupe} = require('agents/performers');
const createAnswerForm = require('agents/answer-form');
const samples = require('agents/samples');

// A chat with a real agent gives live: what an answer, a restart after an exit and more work after a failure of the
// model do there.
module.exports = function agentTurn({chat,ask,textField,clock,player,agent:currentAgent,asleep:startAsleep,live}) {
  let asleep = !!startAsleep,beat;
  const last = () => player.turns().at(-1);
  const seconds = turn => Math.max(0,Math.round((clock.now() - turn.started) / 1000));

  // Silence grows while nothing happens, so its line needs a beat of its own.
  function listen(turn) {
    clock.cancel(beat);
    beat = turn.quiet && clock.every(1000,() => {
      turn.quiet.silent++;
      turn.quiet.ran++;
    });
  }
  function pause(turn) {
    turn.spent = seconds(turn);
    player.hold();
    clock.cancel(beat);
    delete turn.quiet;
  }
  function goOn(turn) {
    turn.started = clock.now() - (turn.spent ?? 0) * 1000;
    turn.working = true;
    player.run(true);
    player.render();
    if (!player.release()) player.play(turn,turn.next ?? samples.more);
  }
  // Work that goes on from a saved chat was a moment ago, not in the morning of the sample.
  function restamp(turn) {
    const seconds = text => text.split(':').reduce((sum,part) => sum * 60 + Number(part),0);
    const shift = seconds(player.time()) - (turn.spent ?? 0) - seconds(turn.t);
    const pad = value => String(value).padStart(2,'0');
    const move = text => {
      const time = (seconds(text) + shift + 86400) % 86400;
      return [Math.floor(time / 3600),Math.floor(time / 60) % 60,time % 60].map(pad).join(':');
    };
    for (const call of turn.tools) call.t = move(call.t);
    for (const response of turn.responses ?? []) response.rt = move(response.rt);
    turn.t = move(turn.t);
  }
  function ready() {
    const turn = last();
    if (live || !turn || player.launching()) return;
    turn.started ??= clock.now();
    if (!turn.recorded && (turn.fault || turn.waits || turn.working)) {
      restamp(turn);
      player.repaint();
    }
    if (turn.fault) return;
    // The agent went to sleep before this page opened, so its work ended there.
    if (asleep && (turn.waits || turn.working)) return player.stop(turn);
    if (turn.waits) {
      player.run(true);
      return player.render();
    }
    if (!turn.working) return;
    if (!turn.quiet) return goOn(turn);
    turn.started = clock.now() - (turn.spent ?? 0) * 1000;
    player.run(true);
    listen(turn);
    player.render();
  }

  const events = {
    ask(turn) { wait(turn,samples.question); },
    permission(turn) { wait(turn,samples.permission); },
    link(turn) { fail(turn,'link'); },
    exit(turn) { fail(turn,'exit'); },
    silent(turn) { silence(turn,{kind:'command',what:'npm test',ran:724,silent:480}); },
    model(turn) { silence(turn,{kind:'model',ran:200,silent:190}); },
    limit(turn) { silence(turn,{kind:'limit',until:'15:40',continues:true,ran:0,silent:0}); },
    finish(turn) {
      pause(turn);
      player.drop();
      player.play(turn,{steps:[],reply:(turn.next ?? samples.more).reply});
    }
  };
  function wait(turn, waits) {
    pause(turn);
    turn.working = turn.streaming = turn.thinking = false;
    turn.waits = structuredClone(waits);
    player.render();
  }
  function silence(turn, quiet) {
    pause(turn);
    turn.quiet = quiet;
    listen(turn);
    player.render();
  }
  function fail(turn, fault) {
    turn.idle = !player.running();
    pause(turn);
    turn.working = turn.streaming = turn.thinking = false;
    delete turn.waits;
    turn.fault = fault;
    player.run(false);
    player.render();
  }
  function retry() {
    const turn = last();
    if (live && turn.fault !== 'exit') {
      asleep = false;
      return live.goOn();
    }
    delete turn.fault;
    if (live) return live.restart();
    asleep = false;
    if (!turn.idle) return goOn(turn);
    delete turn.idle;
    player.render();
  }
  function answer(text, marks) {
    if (live) return live.answer(text);
    const turn = last(),{command} = turn.waits;
    if (!command) {
      const plan = turn.next;
      player.close(turn);
      return player.send(text,marks,plan ?? samples.more);
    }
    const denied = text === 'Deny';
    delete turn.waits;
    turn.tools.push({t:player.time(),name:'bash',cmd:command,args:command,
      ...(denied ? {cancelled:'Denied'} : {durationMs:640,exit:0,result:'Done.'})});
    goOn(turn);
  }
  const form = createAnswerForm({textField,changed:() => player.typed(),send(text) {
    answer(text);
    player.focus();
  }});
  ask.addEventListener('click',event => {
    const button = event.target.closest('[data-answer]');
    if (!button) return;
    answer(button.dataset.answer);
    player.focus();
  });
  chat.addEventListener('click',event => {
    if (!event.target.closest('[data-retry]')) return;
    retry();
    player.focus();
  });

  chat.addEventListener('click',event => {
    const button = event.target.closest('[data-login]');
    if (button) logIn(button.dataset.login,undefined,button.dataset.offer);
  });
  chat.addEventListener('submit',event => {
    const form = event.target.closest('[data-login-key]');
    if (!form) return;
    event.preventDefault();
    logIn('send-key',form.elements.key.value.trim());
  });
  // The focus begins at the last button of a card, so Shift+Tab goes to the one before it and does not open the reasoning levels.
  chat.addEventListener('keydown',event => {
    if (event.key === 'Tab' && event.shiftKey && event.target.closest('.launch-error')) event.stopPropagation();
  });
  // The card changes with each step, so the focus goes to what comes next in it.
  function logIn(action, key, offer) {
    live?.login.act(action,key,offer);
    setTimeout(() => {
      const next = chat.querySelector('.login-card input') ?? chat.querySelector('.login-card button:last-of-type');
      if (next) next.focus();
      else player.focus();
    },100);
  }

  // The block below the current step appears without a new drawing of the chat.
  chat.addEventListener('animationstart',event => {
    if (event.animationName === 'now-text') player.follow();
  });

  const troupe = createTroupe(() => [...chat.querySelectorAll('.now:is(.s-working,.s-waiting) .harness')]);
  return {
    ready,answer,form,
    asleep:() => asleep,
    // The chat shows its history already, and its agent is on the way. This is no work of the agent.
    connecting:() => !!live?.connecting(),
    sleep(value) { asleep = value; player.render(); },
    waiting:() => last()?.waits,
    // Before a new message: an agent that sleeps or exited starts first.
    wake(turn) {
      const starts = asleep || turn?.fault === 'exit';
      asleep = false;
      if (turn?.fault) {
        turn.notice = turn.reason ?? faultOf(turn) + '.';
        for (const key of ['fault','failure','reason']) delete turn[key];
      }
      return starts;
    },
    // The end of a turn: the question stays in the conversation.
    settle(turn) {
      clock.cancel(beat);
      if (turn.waits?.answers) (turn.responses ??= []).push({rt:player.time(),text:`**${turn.waits.text}**`});
      for (const key of ['waits','quiet','next','fault','idle','step','starting']) delete turn[key];
    },
    unfinished:turn => !!(turn.waits || turn.fault && !turn.idle),
    now(turn, duration) {
      // The clown above the message field tells about a restart.
      if (turn !== last() || player.restarting()) return '';
      if (this.connecting()) return nowHtml({state:'working',step:player.step(turn)},{harness:player.harness()});
      const agent = currentAgent();
      if (turn.streaming) return '';
      if (agent.login && live) return loginHtml(turn.login,live.login.view());
      if (agent.state === 'failed') return faultHtml(agent,turn.fault === 'exit' ? 'Restart the agent' : 'Try again');
      if (agent.state !== 'working') return '';
      // The time belongs to the work of the turn, not to the start of the agent before it.
      return nowHtml(agent,{harness:player.harness(),duration:player.launching() ? '' : duration}) + nowTextHtml(player.text(turn));
    },
    paint() {
      const waits = last()?.waits,html = waits ? askHtml(waits) : '',field = waits?.field,shown = html + (field?.id ?? '');
      if (ask.shown === shown) return;
      ask.shown = shown;
      ask.innerHTML = html;
      if (field) form.show(ask,field);
    },
    tick(turn) {
      const line = chat.querySelector('.now .doing');
      if (!line || !turn.quiet) return;
      const agent = currentAgent(),text = doing(agent);
      if (line.textContent !== text) player.progress(turn);
    },
    // Without the tree the chat performs by itself.
    perform(paused) {
      const agent = currentAgent(),moves = !paused && (this.connecting() || agent.state === 'working');
      troupe(moves && !agent.pauses ? ['chat'] : [],[],moves && agent.pauses ? ['chat'] : []);
    },
    simulate(event) {
      const turn = last();
      if (event === 'work' && turn?.quiet) {
        pause(turn);
        return goOn(turn);
      }
      if (event === 'work') return player.running() || player.send('Carry on with the next step.',null,{...samples.more,steps:[...samples.more.steps,...samples.more.steps]});
      if (!player.running() && !['link','exit'].includes(event)) this.simulate('work');
      events[event](last());
    }
  };
};
module.exports.agentOf = agentOf;
