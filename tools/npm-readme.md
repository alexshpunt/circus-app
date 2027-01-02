# Circus

Chats with the coding agents of your computer, in your browser: Claude Code, Codex, Pi and others.

```sh
npx circus-app@latest
```

This starts a server on your computer and opens Circus. It needs Node.js 22 or later, on Windows, in WSL or on Linux (x86-64). Circus Core runs the agents, and the first start installs it.

## A shortcut

```sh
npx circus-app@latest shortcut
```

The shortcut opens Circus in a window without tabs, and starts the server if it does not run. From WSL it goes to the desktop and the start menu of Windows. `shortcut --remove` removes it.

## On your phone

```sh
npx circus-app@latest phone
```

This lets a phone in your [Tailscale](https://tailscale.com) network open Circus. Scan the QR code and add the page to the home screen. The address stays the same, and each device gets a key of its own. `phone --off` takes the access from all devices.

## More

- `--window` opens a window without tabs and an address bar. This needs Edge, Chrome or Chromium.
- `--background` runs the server without the terminal, and `npx circus-app@latest stop` stops it. The agents work on.
- `npx circus-app@latest --help` lists all options.

Without `phone`, the server answers only to your computer, and always only with a key. [The source and the app for Windows](https://github.com/alexshpunt/circus-app)
