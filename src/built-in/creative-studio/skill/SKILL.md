---
name: creative-studio
description: "Make or change an animation, a 3D model, a drawn picture, music or a sound effect as a script. Read it before each such work"
---

# Creative Studio

With Creative Studio you make animations, 3D models, pictures and sounds as scripts. It has a skill for each kind. Read the one
for your work first and follow it:

- A 2D animation, such as an SVG object on a curve, a diagram with keyframes or a camera move through a layered scene:
  `{studio}/skills/animate-2d/SKILL.md`
- An animation of a character, or a scene with characters: `{studio}/skills/animate-character/SKILL.md`
- A 3D model or a 3D scene: `{studio}/skills/model-3d/SKILL.md`
- A drawn or painted picture, an illustration or a background: `{studio}/skills/paint-2d/SKILL.md`
- Music or a sound effect: `{studio}/skills/make-sound/SKILL.md`

Before each edit of an animation, read its skill again.

If these paths begin with a name in braces and not with a folder, Circus did not install the studio yet. It tries again each minute,
and `{log}` tells what went wrong.

## The copy of your user

If `{home}/.pi/agent/skills/<name>` is a link to the same skill in a checkout of Creative Studio that your user trusts, resolve the
link and read that `SKILL.md` in place of the packaged one. Use the installed engine also then: `{studio}/viewers/motion` for
animate-2d and `{studio}/viewers/anim` for animate-character.

## The viewer

If the work is in the folder of your chat or in a folder below it, Circus starts the viewer itself. Your user finds the work in
Files of this chat, with the button Assets, so do not start a viewer. In another folder, start it as the skill says.

## A tool that the studio lacks

Follow `{studio}/skills/extend-creative-studio/SKILL.md` without a separate request. After the release of the studio, change the
package in `src/built-in/creative-studio/package.json` of circus-app and this text in `skill/SKILL.md` beside it, and register a
new kind in the extension.

## Files

- `{studio}`: the installed studio. Circus replaces it with the next version, so a change is lost.
