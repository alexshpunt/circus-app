# Design of the voice

The conversation by voice and an answer that is read aloud. [Design](./design.md) has the principles that count for every part.

## A conversation without buttons

Send becomes a wave while the message field is empty and the agent does not work. It is there only when the recordings reach the agent and the agents can speak. A press opens the microphone, and the user only ends the conversation, with **Stop** or Escape.

- **Each piece goes at once, and the agent finds the end of the thought.** A piece ends after a pause of 0.5 seconds, or of 0.2 seconds after 10 seconds of speech. The agent takes the pieces into its current work. It tells with a few words that it listens, and can already read what the talk is about. The user tried this next to the other ways, and it felt most like a talk. It costs more answers of the agent, but the history before them comes from its cache.
- **The user can choose another way** in Settings → Spoken messages, or with `circus voice turns`. The length of the pauses is not there: nobody can judge such a number by ear, and a wrong one breaks the talk.
- **The chat shows the pieces as one message until the agent answers.** They have one player with the sound of all, one text and one row of buttons, and the silent work of the agent stands below. A bubble for each piece made one thought look like ten messages. A text or a spoken message of the agent begins a new one, also a short "yes", because otherwise it would stand in the wrong place. What the user marks stands in this message too, between the words before and after it, so that "this one" reads as it was said. The player still has the sound of all. A recording without a text has only the words "Voice message" there, which keep its place. Copy gives the same order.
- **With `typesafe` or `openrouter` a complete thought goes.** People stop in the middle of a sentence to think. After each piece [a judge](../src/built-in/voice/core-turns.ts) reads all words so far. A complete thought goes at once, about a second after the last word. An incomplete one waits for more, at most 6 seconds. All pieces go as one voice message.
- **This judge is Jev**, a model that only decides. In a trial with 29 Russian texts it made no mistake and answered in 0.17 seconds. It gets the words of the user, so it works only after the user chose it.
- **With `nobody` a pause of 1.2 seconds sends.** [The numbers](../src/speech/turns.js) come from real talks. A whisper, a click and a breath send nothing.
- **Nobody interrupts the other.** The agent speaks on while the user does, and its next words wait for their turn. The first version stopped the voice at the first words of the user. But a sigh stopped it too, and then the user could not hear the rest.
- **The agent begins only while the user is quiet**, after a pause of 1.3 seconds. When the user speaks on before the first word, the answer came too early: it does not sound, it is not in the chat, and `circus voice say` tells the agent to wait for the rest. In the first talks 8 of 23 answers came into the middle of a thought, and each time the user spoke already or half a second later. A sound without words only delays the answer.
- **No model listens for the end of a thought.** On 171 pauses of real Russian speech Smart Turn v3.2 took 4 of 10 pauses inside a thought for its end when it found 9 of 10 ends, and Inworld SAVA took 8 of 10. Many of these phrases sound complete, and only the next words show that they were not.
- **A quiet sound of two notes tells that a message went**, because the user does not look at the chat. It comes when the agent has the message, and not before. The settings turn it off.
- **The agent does not write again what it said.** The words stand in the chat with their player. When they are the whole answer, the agent ends its turn without a text.
- **The agent of the chat answers**, not a model of its own for the talk, because the user wants to talk with the one who does the work. A line in each message tells the agent that the user only listens. The user does not see this line. In a conversation the agent also tells before each larger step what it will do, because silence sounds as if it forgot the user.
- **The end stops the voice and not the work.** What the user said until then still goes to the agent, because nobody wants to say a long thought again.
- **It ends when the user leaves the chat**, as a recording does, and after five minutes in which nobody speaks and the agent does not work. So no microphone stays open by mistake.
- What did not reach the agent ends the conversation, and the recording waits in the row with the reason and **Try again**.
- **Everything that the user marks goes to the agent at once**, without a word and without a button, because the user talks about it at the same moment. This is the same for an answer, a file, a web page and the tab of an extension. The agent gets the words before the mark, the mark, and the words after it, so it knows what "this one" is.
  - The mark parts the recording in the last pause between two words, or in the next one within 3 seconds. No word is cut, and each transcriber can read both parts.
  - A line of a drawing waits 1.2 seconds for the next line, so an arrow and its circle are one drawing. What the user takes back in this time does not go.
  - Selected words alone send nothing, because people also select what they only read. A reaction or a comment sends them.
  - **The finger 👆 only points.** It stands in the place of the microphone, in the menu over a selection and in the window of a comment, and sends the words or the place at once. The user says the rest aloud, so a comment is not necessary. It is an emoji like the reactions, because it works like one, and below the quote it points at it. Outside a conversation it is not there: without words around it, it says nothing.
  - Escape first closes the window of the comment, or stops the pen or the choice of an element. The next Escape ends the conversation.
- **The rules for speech come with the first message of each conversation**, not with the instructions of the session. Other instructions would lose the cache of the whole history. The first message after the conversation tells the agent that the user reads again. An agent that still works hears it at once, and the chat shows this as a message between agents. Outside of a conversation the agent can still say its short messages.

The button for emoji and GIFs stands to the left of the microphone. An emoji goes to the cursor and closes the popup. With Shift it stays open for the next one. A GIF goes to the draft and not to the agent, so the user can still write to it. A drop anywhere in the chat takes files of any type.

## An answer read aloud

**Read aloud** below a finished answer reads it in [the voice of its chat](./extensions.md#spoken-messages). An agent speaks only in a conversation, and this is the way to hear an answer outside of one.

- **All that the agent answered since the message of the user sounds.** It can stop more than once: a helper or a long command wakes it, and it adds to its answer. The texts between the steps of a long turn tell about the work, as in [an export](./design-chat.md#exports).
- **The button comes when the agent stopped**, because until then nobody knows if the answer is complete.
- **A selected text can sound alone**, with **Read aloud** in the buttons over it. A long answer has parts that the user wants to hear again, or only them.
- **A player stands at the top of the chat while a voice speaks**, also for a spoken message of an agent. The words and the cross stand above, and below them are [the controls of a sound in Files](../src/sound-controls.js): the time line, and under it one row with Play, the time, the volume and the speed. A player of its own, with Play next to the words, looked like nothing that the user knows. It is a raised panel such as a question, so it does not blend with the chat. The sound goes on while the user reads and changes chats, so it is in every chat, and its words lead back to their place.
- **The whole answer is made at once**, not only the sentences that are next. So the time line has its true length and moves to any place. The price is the sound of a long answer that the user stops early.
- **A voice gets words, not Markdown.** Code, pictures and addresses are left out.
- **It changes nothing in the chat.** The agent does not hear of it, and the history does not grow. The same words in the same voice are paid once, and when the agent adds to its answer, most of the earlier sound is used again.
- **An answer whose sound is on this computer has another icon**, with the name **Listen again**. So the user sees that it plays at once and costs nothing. It is the same button, because two of them would do the same. After a change of the voice or of the answer it is **Read aloud** again.
