# Prototype

Build the page with `node src/build.mjs`, and open `prototype.html` from the root of the checkout in a browser. It works offline without an install. In this file agents, commands, machines and voice calls are simulated. No command displayed in the chat runs.

The Windows app **Circus Prototype** shows the same page with its sidebar. Run `bash windows/install.sh prototype` in WSL once. The app then follows `develop` by itself: it loads each new page within a minute and keeps the open chat. It can stand next to the other apps and never reaches a real agent.

For live reload, run this from the root of the repository:

```sh
node src/preview.mjs --demo
```

Open [the launcher](http://localhost:41783/), [autoplay](http://localhost:41783/#stream), [a working turn](http://localhost:41783/#work) or [completed history](http://localhost:41783/#history). The **Review** bar is not part of the product, and the Windows app and `/live` do not show it. Select **Session replay** to start paused. Press F8 to play or pause and F9 to step. Try **Launch failure** to check Retry and Change connection.

Select text in an agent reply. **Quote** inserts the selection in bold with the same context as a comment or reaction. Type on the new line below the quote. To remove the whole block, press Backspace at the start of that line or click the block and press Delete. Ctrl+Z restores it.

**Comment** and reactions collect feedback without sending it. In the window of a comment, **Add annotation** (Enter) keeps it for the next message, and **Send now** (Ctrl+Enter) sends only this one at once. The microphone next to **Comment** records a sample sound as the comment. Expand the count above the draft to edit or remove annotations. Press Enter in the composer to send them with or without a message. Try [Long reply · Annotations](http://localhost:41783/#annotations) in **Review** for nine examples. Choose **More… → Fail next feedback** to test retry.

In the browser without the test sidebar, the title bar centers the session name or **Session N**. Hover over the name to see **Topic — folder · agent**. Windows uses this full title in Alt+Tab. Open the main menu (☰ or F10) and choose **Session → Rename Session…**. Double-click the title to restore or maximize the simulated window. Use the window selector in **Review** to return to a minimized window. Compare the classic layout with **Review → More… → Menu bar**.

[Open Recent](http://localhost:41783/#recent) starts a replay with both menus open. To open them yourself, open the main menu and hover over **Open Recent**. Pick one of the ten most recent sessions. **This window** marks the active one.

Choose **More…**, or press Ctrl+R in a running chat, to search all 13 examples. Try typing `keyboard` and pressing Enter. **Keyboard shortcuts** opens in another window and moves to the top of the recent list. Reload the page to reset the examples.

The standalone file and `--demo` use [three synthetic turns](../src/example.json) with 14 tool calls. Without `--demo`, the server uses `.local/session.json` if present and otherwise uses the example. It assembles the page in memory and listens on loopback only. The optional recording includes private messages, commands and screenshots. Do not forward the port, save the served page for distribution or commit the recording.

[Replay samples](../src/replay-samples.json) add fictional Thinking blocks and context summaries to the example and the matching local recording in memory. Step through **Session replay** to see them arrive. In history, open a work group or expand **Thinking** in Activity. Expand **Context compacted** to read the summary.

To try compaction, choose **Session → Compact Context** in an idle session or open [Context overflow](http://localhost:41783/#compact-overflow). The example starts paused with a follow-up waiting at the composer. Press Ctrl+J to move the live row between Activity and Chat. Press F9 to finish or Esc to cancel. Try [Compaction failure](http://localhost:41783/#compact-fail) and step once to reveal Retry. Open [History + compact + history](http://localhost:41783/#compact-history) to inspect a saved divider with a token count. Click **Context compacted** or focus it and press Enter or Space to read the summary.

## What to try

[The projects](http://localhost:41783/#projects) show the window with its sidebar and sample chats.

- **Installation of agents.** Choose a state in **Install an agent…** of the review bar, or open its address: [first start](http://localhost:41783/#agents-first), [question of an installer](http://localhost:41783/#agents-question), [failure](http://localhost:41783/#agents-failure), [settings](http://localhost:41783/#agents-two), [page of an agent](http://localhost:41783/#agents-agent). The others are `#agents-install`, `#agents-queue`, `#agents-skipped` and `#agents-none`. Nothing is installed.
- **States of an agent.** **Release notes** works, **Budget** asks a question, **Invoices** failed, **Competitor research** is silent, **Renovation** has a new reply and **Tax return** sleeps. To try the others, choose a chat and an event in **Review**.
- **Comments on documents.** Open **Website** and switch between **Pricing.html** and **Brief.md**. Select a text, or choose **Select element** and click a control. **Add annotation** collects the comment, and **Send now** sends only this one.
- **Comments on a picture, a film, a sound and a 3D model.** Open their files under **Artifacts** in the tree of **Website**.
- **What a step did.** **Backend** shows all kinds of steps, with diffs, results and scripts.
- **Tabs and panes.** Drag a chat from the sidebar to an edge of the open one. Press Ctrl+J for the side panel, where tabs work the same way.

Nothing in the prototype is saved. A reload brings the samples back.

## Page of the app

The app and the prototype are built from the same sources. The prototype adds the samples, the simulated agents, the **Review** bar and the views that only simulate their work. [The list of stand-ins](../src/app/stand-ins.mjs) says what the app gets in place of each of these files. When a view gets real content, delete its line there. Put new samples into a file of their own and add it to the list. [The check](../checks/app-page.test.mjs) finds a sample in the page of the app.
