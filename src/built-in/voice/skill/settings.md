# The file with the settings of the voice

It is `{circus}/voice.json`. A change applies to the next recording or message:

```json
{
  "used": "openai",
  "languages": ["ru", "en"],
  "words": ["Circus", "pull request"],
  "hint": "Informal speech about programming. Keep slang.",
  "openai": { "model": "gpt-transcribe", "key": "pi" },
  "speech": { "isOn": true, "model": "google/gemini-3.8-flash-tts", "voice": "Kore", "speed": 1.5, "chats": "open" }
}
```

- `used`: who makes the text of a recording, as in `circus voice use <source>`.
- `languages`, `words` and `hint` help a service. The models on this computer do not use them, and OpenRouter takes only one
  language.
- `key` is the place of the key and never the key itself: `saved` for the one from the settings, `env:NAME` for a variable, or `pi` for
  the key that Pi has.
- `server` also has an `address` with the interface of OpenAI, such as `http://localhost:4000/v1`.
- `speech`: how agents speak. `speed` is from 0.5 to 3. `chats` is `open` for the chat that your user looks at, or `all`.

After an edit, run `circus voice show`: it refuses a file with a mistake and tells what is wrong.
