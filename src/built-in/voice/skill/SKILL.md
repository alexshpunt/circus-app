---
name: voice
description: "Speech of the agents and voice messages of your user: choose a voice, a model or a service, and get the text of a recording"
---

# Voice messages and speech

Your user can speak a message, and agents can speak in a voice conversation. `circus voice` has the commands for both, and `--help`
after one explains it.

Never ask your user for a key in a chat: Settings > Voice messages takes it. A service costs money and gets the recordings or the
texts, so choose one only if your user asks for it.

## How agents speak

- `circus voice speech` shows the model, its voices and the speed.
- `circus voice speech --on --model google/gemini-3.8-flash-tts --voice Kore` chooses a model and one of its voices. A voice belongs
  to its model, so name both when you change the voice.
- `circus voice speech --speed 1.5` changes the speed, from 0.5 to 3. `--off` turns the speech off.

If there is a voice conversation, your instructions tell how to speak with `circus voice say`. Outside of one it does nothing.

## Voice messages

- `circus voice show` tells who makes the text of the recordings. With `nobody`, no sound leaves the computer.
- `circus voice use <source>` chooses it: `nobody`, a model on this computer (`gigaam-v4`, `parakeet-v3`, `whisper-turbo`) or a
  service (`openrouter`, `openai`, `server`).
- `circus voice download <model>` gets a model of this computer, and `circus voice cancel <model>` stops it.
- `circus voice connect <service>` sets up a service, `circus voice forget <source>` removes its key or a downloaded model, and
  `circus voice credit` shows how much money is left.
- `circus voice transcribe <file>` prints the text of a WAV recording.

`circus --skill voice settings` has the file with these settings, for what no command changes: the languages, the words and the hint.
`circus guide voice` tells how your user works with the voice.

## Files

- `{circus}/voice.json`: the settings of both. You can edit it, and the commands change it too.
- `{circus}/voice-keys.json`: the keys of the services. Do not read or change it.
- `{circus}/speech`: the sounds of texts that your user read aloud. `circus voice kept` lists them.
- `{home}/.local/share/circus/voice`: the downloaded models, or the folder `circus/voice` in `$XDG_DATA_HOME` if it is set.
