<!-- Describes: src/frame.html, src/sidebar/create.js, src/sidebar/draft-rows.js, src/prototype.js, src/settings/installed-agents.js, src/server.mjs, src/server/shortcut.mjs, src/server/tailscale.mjs, src/server/no-key.mjs, src/browser-window/index.js, src/browser-window/transport.js, src/phone/window.js, src/phone/chat.js, src/phone/pinch.js -->
# Circus and the first chat

What Circus is, the parts of the window, and how to begin.

Circus is a window for coding agents, such as Claude Code, Codex, Pi and OpenCode. The user talks with several agents at the same time, sees what they did and answers their questions. The agents keep working when the user closes the window.

The window has three parts:

- The sidebar on the left has the clowns, the projects and all chats. **Settings** and **Feedback** are at the bottom.
- The chat is in the middle.
- The side panel on the right shows files, a browser and more. Ctrl+J opens and closes it.

When a dialog opens, Circus dims the area you cannot use until you close it. For example, **Feedback** dims the whole window. Press Esc to close it.

To begin:

1. Press **New chat** in the sidebar.
2. Choose the machine, the folder and the agent, then the model and its reasoning level.
3. Write a message and press Enter.

A new chat with a text or a file in it stays in the sidebar while you work in another chat. An empty one goes away when you leave it. To delete a new chat that you do not need, press × on its row. Circus asks first, because nothing brings the text back.

The next new chat starts with the same choices. The agents run commands and change files on the computer, and each message uses the subscription or the credits of the agent.

If no agent is installed, Circus offers to install one. The same list is in **Settings → All agents**.

To continue a session that started in a terminal, close it there first. Then open a new chat, choose the same agent and folder, and press **Open Session…** or Ctrl+O.

## Circus in a browser

Circus also works without its Windows app, in an ordinary browser. Run `npx circus-app@latest` in a terminal of Windows, WSL or Linux. This needs Node.js 22 or later. The browser opens with the same chats as the app. `npx circus-app@latest --window` opens a window without tabs and an address bar, which needs Edge, Chrome or Chromium.

- After a reload the open tabs and the drafts are back. Each tab of the browser is a window of Circus.
- Ctrl+C in the terminal stops the server, and the agents keep working. The page says that the server does not run. It goes on by itself after the next start.
- If a page says that this browser has no key, run the command again. It opens the address with the key.
- Web pages inside Circus, saved passwords, recordings, databases of extensions and updates need the Windows app. A link to a site opens in the browser.

### A shortcut

`npx circus-app@latest shortcut` makes the shortcut **Circus in the browser**. It opens Circus in a window without tabs and starts the server if it does not run. From WSL it goes to the desktop and the start menu of Windows. `shortcut --remove` removes it. On macOS there is no shortcut yet.

### Circus on a phone

The phone and the computer must be in the same Tailscale network, and the computer must be on.

1. Run `npx circus-app@latest phone` on the computer. It shows a QR code, an address and a code of eight characters.
2. Scan the QR code with the phone, or open the address and type the code. The code works once and for 10 minutes.
3. Add the page to the home screen: on an iPhone with "Add to Home Screen" in the share menu of Safari, on Android in the menu of the browser. Circus then starts from there like an app.

- If Tailscale says that the access is denied on Linux or in WSL, run `sudo tailscale set --operator=$USER` once.
- One panel is on the screen: the chats, one chat, or its work. Press the arrow at the top left or swipe to the right to go back. The button at the top right of a chat, or a swipe to the left, opens its tasks, files and terminals.
- A menu comes from below. Pull it down or press above it to close it. The three dots below a message have its other buttons, and the plus next to the message field has emoji and GIFs. Hold a row or a button to get its menu. Hold a word to select text: the buttons at the lower edge then quote it or comment on it. Enter makes a new line in the message, and the button sends it.
- The button with the icon of the agent, below the message field, opens one menu for the agent, the model and the level. In a new chat, the button next to it chooses the folder and the computer, and opens an earlier session. The folder and the branch of a chat stand at the top of its work.
- Press a picture to see it on the whole screen. Two fingers or two taps enlarge it. A swipe opens the next picture, and a pull down closes it. With **Comment**, a tap makes a comment, and a finger draws after you choose a tool.
- The address stays the same, and the server starts at each login. Run `phone` again for each other device.
- `npx circus-app@latest phone --off` takes the access from all devices.
- A viewer of Creative Studio and other local addresses do not open on the phone.
