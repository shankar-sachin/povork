# POVork

An unofficial first-person 3D port of Zork I that you play in the browser. You still type
commands into the parser, but you also see every room in 3D, can click doorways to walk,
and click objects to examine them.

## Run it

Open `index.html` in a browser. There's no build step and no server needed. The page
loads Three.js r160 from unpkg, so the 3D view needs an internet connection; the text game
works without it.

If your browser refuses something over `file://`, serve the folder instead:

```sh
npx serve .        # or: python3 -m http.server
```

Useful URL options: `?seed=42` makes the dice repeatable (handy for bug reports), and
`?shots` keeps WebGL frames readable for screenshot tests.

## How it works

The game logic isn't a re-implementation. `js/zmachine.js` is a small Z-machine (version
3) interpreter, and it runs the original Zork I story file (release 119) that Microsoft
released under the MIT License. So the map, parser, puzzles, timers, thief, combat, scoring,
death and resurrection are the original ones, byte for byte.

On top of that:

| File | Job |
|---|---|
| `js/world.js` | Reads the live game memory: current room, exits (including doors and conditional exits), visible objects, light, inventory. |
| `js/data/rooms3d.js` | Pure data: how each room looks (shape, colours, props). Rooms not listed fall back to keyword defaults. Edit this to restyle rooms. |
| `js/view/renderer.js` | Builds each room in Three.js: walls with doorways cut where the exits are, glowing clickable exit markers, objects, lighting and darkness. |
| `js/view/characters.js` | The troll, thief, cyclops, bat, spirits, songbird and grue: jointed low-poly figures with idle animation. |
| `js/view/props.js` | Room dressing and object meshes (lantern, sword, trophy case, boat, mailbox, grating, trap door...). |
| `js/view/ui.js` | Text log, prompt, status bar, save slots, the minimap and the grue death sequence. |
| `tools/gallery.html` | Turntable viewer for the character models. |
| `tools/embed-story.js` | Regenerates `story/zork1.z3.js` (the story file as base64, so `file://` works). |

## Playing

- Type commands as in the original: `n`, `go west`, `take all`, `put painting in case`,
  `kill troll with sword`, `again` / `g`, `inventory` / `i`, `look` / `l`, `verbose`,
  `brief`, `score`, and so on.
- Drag the view to look around, or press Left/Right while the prompt is empty.
- Click a glowing doorway to walk through it. Click an object to examine it.
- **Save / Load** buttons (or typing `save` / `restore`) use the selected slot in browser
  storage. If storage is blocked (private windows, some embedded browsers), saving shows a
  code to copy, and loading asks you to paste it back.
- **Map** shows the rooms you've visited, laid out from the real exits.
- **Sound** turns on a generated ambient drone. It's off until you click it.

## Design choices

- **Verbose by default.** The original starts in brief mode; POVork flips the game's own
  VERBOSE switch at startup, so `brief` and `superbrief` still work exactly as before.
- **Randomness.** Each game rolls fresh dice, as the original does. `?seed=N` pins them.
- **Visual-only states.** A few things the 3D view shows (the troll knocked out, the
  cyclops asleep, the reservoir draining, the sword's glow) are inferred from the game's
  own messages. They never affect the game.
- **The grue** is never shown in the text, so in 3D you only see its eyes in the dark.
  When the game decides you've been eaten, it strikes before the death text appears.
- **Look-alike rooms** (the maze, the forest, dead ends) share one look on purpose.

## Testing

```sh
node tests/run.js              # scripted playthroughs against the real story file
node tests/smoke.js            # headless browser: loads the page, plays, screenshots
```

## Known gaps

- Room looks are hand-tuned for the main areas; the rest use keyword defaults, so some
  rooms look more generic than their descriptions.
- Object placement is approximate: things sit on the floor in front of you, on the
  trophy case shelves, or on the table/altar, but not always where the text puts them.
- The river is drawn the same for every stretch.
- Visual-only states (see above) rely on the game's wording and could miss an edge case.

## License

POVork is Copyright (C) 2026 Sachin Shankar and is free software under the
**GNU General Public License v3.0 or later** (`LICENSE`). In plain terms: anyone can use,
change and share it, but anything they release that's built on it must also be open source
under the GPL, and must keep the credit line from `NOTICE`:

> Based on POVork by Sachin Shankar (https://github.com/shankar-sachin/povork)

The GPL covers POVork's own code and content. Bundled third-party material keeps its own
license (see `THIRD_PARTY_LICENSES.md`): the Zork I story file is (c) 2025 Microsoft under
the MIT License, the textures and skies are CC0 from Poly Haven, and Three.js is MIT.
"Zork" is a trademark of its owner; this project is unofficial and not affiliated with or
endorsed by them.
