# States of the program

**Circus Prototype** opens each state that Circus can show: each message, each step, each error, each menu and each page. The panel **States** on the left lists them by place. A press opens one in the real page of the app, and the user can go on from there. So a rare case, such as an update that did not start, takes one press and no luck.

The page is the one of the product, with all its code. Only what is outside of it is simulated: the Windows app, the agent host, the agents, the disks and the user. No state reaches a real agent, a real file or the network.

## A state

Each file of [the catalogue](../src/states/catalog) is one place of the interface, and [the list](../src/states/catalog/index.js) gives their order. The ID of a state is its place and its name, such as `message-field/draft`.

```js
module.exports = {place:'Message field',states:[
  {name:'Draft',open:({type}) => type('#input','Run the tests.')},
  {name:'New chat did not start',about:'The agent is not on the computer.',world:{selected:'new',host:{startFails:'spawn pi ENOENT'}},async open({type,key,see}) {
    await type('#input','Run the tests');
    await key('Enter','#input');
    await see(['#chat','ENOENT']);
  }}
]};
```

- `name` says in a few words what the user sees. `about` adds what the name cannot say.
- `world` changes what is outside, as an object or as a function of [the usual world](../src/states/world.js): `agents`, `talks`, `list` (the chats and projects), `selected`, `disks`, `extensions`, `start` (the first message of the Windows app) and `host` (the fields that [the simulated host](../src/states/host.js) reads).
- `width` is the width of the window in pixels, for a narrow one.
- `stored` has the values of `localStorage` at the start.
- `open(stage)` does the rest. The stage has [the hands of the user](../src/states/user.js), such as `press`, `type`, `hover` and `see`, the agent with `work`, `step`, `write` and `rest`, and `host`, the window with `tell`, `ask` and `fromApp`.

A state ends with `see` for the thing that it is about. Then the check fails when this thing is gone. Prefer a change of the world to many presses, and use the texts that the user sees and not the classes. A state never waits for a fixed time when it can wait for a thing. `hold` is for a message that goes away by itself: it stays until the next press.

When the simulated host cannot do what a state needs, extend it. The checks use the same host.

## The rule

A change of the interface brings its states: a new error, a new menu or a new kind of step gets an entry in the same commit. CI opens all states on several machines in the jobs `states`. Then the job `states-of-changes` refuses a change with interface code that no state runs, and names the lines.

## The check

```sh
node checks/states.mjs                        # opens all states and refuses one with an error
node checks/states.mjs updates chat/draft     # only those with one of these words in their ID
node checks/states.mjs --shots .local/states  # saves a picture of each one
node checks/states.mjs --missing              # lists the code of the interface that no state runs
node checks/states.mjs --since origin/develop # the same for the changed lines, and refuses them
```

The browser tells which parts of the scripts and styles ran, and [coverage.mjs](../checks/lib/coverage.mjs) finds these parts in the files of `src/`. Code that draws nothing needs no state.

## Refresh the README demo

GitHub supports `details` in a README but not an embedded app or its scripts. The [shop demo](../README.md#try-the-demo) uses two scenes from the catalogue. After a change to these views, run this from the repository root with the [browser for the checks](./development.md) and Pillow:

```sh
node checks/states.mjs --jobs 1 --wide 1370 --shots .local/readme-shop \
  chats-of-helpers/many-helpers comments-and-drawings/comment-on-a-line-is-written
python3 - <<'PY'
from pathlib import Path
from PIL import Image

shots = Path('.local/readme-shop')
for state, name, left, height in [
    ('chats-of-helpers--many-helpers', 'team', 270, 482),
    ('comments-and-drawings--comment-on-a-line-is-written', 'comment', 567, 370),
]:
    with Image.open(shots / (state + '.png')) as shot:
        shot.crop((left, 0, shot.width, height)).save(f'docs/shop-{name}.png', optimize=True)
PY
```

Check both crops before you commit them. The first leaves out the state list. The second also leaves out the project sidebar so the reader can see the comment on line 5. Use only these synthetic scenes, never a screenshot of a real session.
