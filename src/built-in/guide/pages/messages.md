<!-- Describes: src/prototype.js, src/queue, src/message, src/compaction, src/editor/file-tile.js -->
# Messages

Send, change and take back messages, add files, write during the work, and change the model.

- Enter sends. Shift+Enter makes a new line.
- During the work, Enter gives the message to the agent as soon as it can take it. Alt+Enter keeps it until the work ends.
- Messages that wait stand in a list above the message field. **Send now** stops the current step and sends this message. The user can also change or remove a message that waits. A message without buttons is with the agent already.
- Esc stops the agent.

To change a message that was sent, press the pencil below it, change the text and press **Send**. The conversation goes back to this place, and all that came after it leaves the chat. Files that the agent changed stay as they are.

The plus next to the message field adds a file, a skill or a prompt. The user can also drop files into the chat or paste a picture. A picture, a film, a text, code or a web page shows a small preview there, and a press on it opens the large one. A sound has its player. The cross removes a file.

Below the field are the model and the reasoning level. Ctrl+L opens the models, and Shift+Tab opens the levels. A change applies from the next message.

A long conversation fills the memory of the model. The agent then writes a summary and goes on. **Compact Context** in the commands, Ctrl+Shift+P, does it at once. The user still sees all messages.
