# Marks of the agents

One pack with the icon of each agent that Circus knows, for each set of icons in **Settings → Themes → Icons**. Every mark is a plain SVG file, so anyone can use it, redraw it or add one.

| Folder | Where Circus shows it | Rules |
| --- | --- | --- |
| `line/` | With **Line**, and in each set if the mark has no color drawing | Each agent has one. It has one color, `currentColor`, so it is clear on each paper. No gradient, mask, style, text or ID |
| `color/` | With **Relief**, and with **Flat** if there is no flat drawing | Only if the mark has colors of its own. It must be clear on a light and on a dark paper: a black or white mark stands on a tile |
| `flat/` | With **Flat** | Only if the color drawing has a gradient. It has plain colors |

The name of a file is the ID of the agent: the one in the ACP registry, or the one in the list of Circus Core for an agent outside of it.

## Change or add a mark

1. Draw the SVG. It must be clear at 16 px: few parts, no thin details. The `viewBox` is a square around the drawing, without an empty edge. Thin lines are 1.35 wide in a box of 16.
2. Save it in the folder of its set.
3. Write in [pack.json](./pack.json) where the drawing comes from and its license. `{"same": "<id>"}` takes the drawings of another agent.
4. Run `node --test checks/agent-marks.test.mjs`. Look at the result in the UI kit, section **Icons of agents, chats and projects**, in each theme.

If the license asks for a notice, add it to [THIRD-PARTY-NOTICES.md](../../../THIRD-PARTY-NOTICES.md).

In the code, `harnessIcon(id)` of [agents/icon](../icon.js) gives the mark for all sets, and the theme shows one of them. An extension gets the same from `kit.agentIcon(id)`. An agent without a mark shows the shape of its icon in the registry after the installation, and before it the sign of a terminal.

The names and marks are trademarks of their owners. Circus is not made or approved by them.
