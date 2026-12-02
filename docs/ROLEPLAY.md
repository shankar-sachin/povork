# Roleplay mode: design

Third-person, WASD, no typing. You play the adventurer; the text parser disappears and the game's
replies show as subtitles. Underneath it is still the original story file: every action you take
is turned into the same command a typing player would enter, so the map, puzzles, timers, thief,
combat and score stay exactly the original's.

## Controls

| Input | Does |
|---|---|
| W A S D / arrows | Walk, relative to the camera |
| Drag the mouse | Orbit the camera |
| Walk into an opening | Go that way (sends `north`, `east`, ...) |
| E | Do the obvious thing with the nearest object, or climb up / go down when standing at a ladder, stair or hole |
| F | All actions for the nearest object |
| Tab | Everything around you and everything you carry; pick one for its actions |
| Space | Attack whatever is hostile here with your best weapon |
| Q | Things to say or do without an object: "Echo", "Odysseus", pray, wait, look, score, save, load, restart |
| T | Fallback: type one command (nothing in the game is ever unreachable) |
| 1-9 / click | Choose from the open menu; Esc closes it |

## How actions map to the game

- **Nouns.** An object's command name is built from its printed name, keeping only words the
  game's dictionary knows ("jewel-encrusted egg" becomes `egg`, "pile of leaves" becomes `leaves`).
- **Verbs** come from the object's own flags in game memory:
  - takeable: Take or Drop
  - container or door: Open or Close, and Look inside
  - light source: Turn on or off
  - readable: Read
  - food: Eat
  - creature: Attack with your weapon
- **Puzzle verbs** that the flags can't express live in a small table in `js/view/roleplay.js`
  (move the rug, push a button, turn the bolt with the wrench, tie the rope to the railing, ring the
  bell, wave the sceptre, wind the canary, dig, inflate, raise or lower the basket...).
- **Using one thing on another:** from a carried item, "Use on..." lists what's here. A container
  gets `put X in Y`; a creature gets `give X to Y`.
- **Exits.** Each opening has a trigger. Walking into it sends the direction. If the game refuses
  (a closed door, the troll in the way), you're nudged back and the reply shows as a subtitle.

## Staging

- The adventurer is an original code-built figure (hat, cloak, satchel) who carries the lantern
  when you have it. The lantern's light comes from their hand.
- Over-the-shoulder follow camera, kept inside the room's walls.
- You arrive in a room at the opening you came through.
- Darkness, the grue sequence, death and resurrection are the same as in text mode.

## Later

- Proper door, ladder and boat animations instead of fades.
- Gamepad support.
- Combat animations for the troll, thief and cyclops.
- Pointer-lock mouse look as an option.
