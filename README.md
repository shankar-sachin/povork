# POVork (Inkwell)

An unofficial first-person 3D port of Zork I that you play in the browser. You still type
commands into the parser, but you also see every room in 3D, can click doorways to walk,
and click objects to examine them. It now lives inside **Inkwell**, a small library of classic
text adventures: Zork I, II and III, every room of all three in 3D, each with a 3D map of the
game, and Zork I with its villains and roleplay mode.

## Run it

Open `index.html` in a browser for the Inkwell homepage, or go straight to a game with
`play.html?game=zork1` (or `zork2`, `zork3`). There's no build step and no server needed. Everything ships in
the repo, including Three.js r160 (in `vendor/three`), so the site never sends a visitor's
browser to a third-party server. The one exception: opened straight from `file://`, browsers
refuse local module files, so the 3D view fetches Three.js from unpkg instead.

If your browser refuses something over `file://`, serve the folder instead:

```sh
npx serve .        # or: python3 -m http.server
```

URL options for `play.html`: `?game=zork1|zork2|zork3` picks the game, `?view=map` opens on the
map, `?resume=1` loads your newest save, `?seed=42` makes the dice repeatable,
`?gfx=low|medium|high|ultra` forces a graphics preset, `?style=ink|realistic` forces a look, and
`?shots` keeps WebGL frames readable for screenshot tests.

## The map

The **3D / Map** switch in the toolbar swaps the 3D view for a map of the whole game, built from
the story file's own exits (`js/view/atlas.js`). It's a 3D grid of room names: north, south,
east and west spread rooms across a level, up and down stack the levels, so the surface sits on
top and the dungeon hangs beneath it. Drag to orbit, right-drag to pan, scroll to zoom, click a
room next to yours to walk there. Rooms you've been to are bright, the rest are dashed, and you
can hide those. Rooms joined only by exits the game decides as you play (magic, the carousel)
can't be placed from the file alone, so they appear as separate islands beside the main map.

## Zork II and III

Both run their original story files (Zork II release 63, Zork III release 25), from the same
2025 MIT release as Zork I. `js/data/games.js` holds each game's numbers (which attribute means
"invisible", which variable means "lit"), which Infocom's compiler assigned per game; Zork II's
and III's were read from the assembler sources Microsoft published with them and checked
against the running games. Text, map and 3D rooms work fully: every room of both games has its
own look in `js/data/rooms3d-zork23.js`, set from the room's description in the game, and their
items reuse Zork I's models where the game has the same thing under another name. Their creatures
(the wizard, the dragon, the princess, Cerberus, the Dungeon Master and the rest) are still to
come, and roleplay mode is meant for Zork I.

## How it works

The game logic isn't a re-implementation. `js/zmachine.js` is a small Z-machine (version 3)
interpreter, and it runs the original Zork I story file (release 119), which Microsoft released
under the MIT License. So the map, parser, puzzles, timers, thief, combat, scoring, death and
resurrection are the original ones, byte for byte. The 3D view only reads the game's memory.

| File | Job |
|---|---|
| `js/world.js` | Reads live game memory: room, exits (doors, conditional exits), visible objects, light, inventory. |
| `js/data/rooms3d.js` | Pure data: each room's shape, mood, materials and props. Edit this to restyle rooms. |
| `js/data/rooms3d-zork23.js` | The same for every room of Zork II and Zork III. |
| `js/view/renderer.js` | Builds each room: textured walls with doorways cut for the exits, clickable exit markers, lighting, sky, fog, shadows and the post-processing chain. |
| `js/view/nature.js` | Wind-blown grass, bark-and-leaf trees, water, particles (dust, mist, embers...) and light shafts. |
| `js/view/props.js` | Room dressing and object meshes (house, dam, temple, lantern, sword, trophy case, boat...). |
| `js/view/characters.js` | The bat, spirits, songbird and grue, plus simple fallback figures for the villains. |
| `js/view/villains.js` | The troll, thief and cyclops: black silhouettes built on the scanned, rigged body, with their own shapes, eyes, cloth and weapons. |
| `js/view/arms.js` | Blades built by hand in code: the elvish sword, nasty knife and rusty knife (from reference photos of real objects) and the bloody axe. |
| `js/view/treasures.js` | The treasures, built by hand in code: the jeweled egg, cut stones, platinum bar, bracelet, crystal skull, jade figurine, pot of gold, coins, bauble, scarab, canary, trident, sceptre, chalice, painting, ivory torch, gold coffin, plus the bell, lunch and garlic. |
| `js/view/gear.js` | Everyday gear built by hand in code: rope, shovel, brown sack, glass bottle and water, leaflet, black book, candles. |
| `js/view/fixtures.js` | Fixtures built by hand in code: mailbox, front door with its lion knocker, pile of leaves, grating, trophy case, rug, trap door, mirror, the dam's control panel. |
| `js/view/human.js` | Loads the rigged body and poses it in code (bones, arm aiming, props that ride on bones). |
| `js/view/settings.js` | Graphics presets, the individual switches, hardware detection and the Auto governor. |
| `js/view/assets.js` | Loads the CC0 texture and sky bundles from `assets/` on demand. |
| `index.html`, `css/home.css` | The Inkwell homepage: the game library, the ways to play, credits. Images in `assets/home/`, captured from the game itself. |
| `play.html` | The game page (was `index.html`). |
| `js/data/games.js` | The games: story files, titles, and each game's attribute and variable numbers. |
| `js/view/atlas.js` | The 3D map of the whole game. |
| `js/view/ui.js` | Text log, prompt, status bar, the Saves panel and autosave, the 3D/Map switch, settings panel and the grue death sequence. |
| `tools/fetch_assets.py` | Downloads the Poly Haven textures and skies listed in `assets/manifest.json` and wraps them for the browser. |
| `js/view/roleplay.js` | Roleplay mode: third-person adventurer, WASD, context actions, subtitles. |
| `tools/convert_fbx.js` | Converts a rigged FBX character to an embedded glTF using Three.js in headless Chromium. |
| `tools/gallery.html` | Turntable viewer for the character models. |
| `tools/tour.js` | Review tool: teleports through rooms with a lit lantern and screenshots each one. |

## Graphics

Real photo-scanned textures, HDR skies and about 50 scanned 3D models (rocks, cliffs, furniture,
tools, statues; all CC0, from Poly Haven), image-based lighting, soft shadows, ambient occlusion, bloom, anti-aliasing and a color grade per room.

The **Graphics** button opens the settings:

- **Look:** **Ink** (the default): ink outlines and hatched shadows over color washes, like a
  graphic novel. Or **Realistic**: the same scenes as lit, textured 3D. Ink is a post-process
  pass, so every room and roleplay mode get it.

- **Auto** (default) reads your GPU, memory and screen, picks a preset, then keeps watching the
  frame rate: it steps down a level if things stay under 45 fps and back up when there's headroom.
- **Low / Medium / High / Ultra** presets.
- Individual switches: texture resolution, render scale, shadows and their detail, ambient
  occlusion, bloom, anti-aliasing, color grading, film grain, foliage density, particles and sky
  resolution. Settings are remembered between visits.

Every room has a **mood** that sets its light, fog, color grade, particles and ambient sound:

- Golden hour around the house.
- Misty forest.
- Hard canyon sun and cold river spray.
- Dusty cellars.
- Cold fluorescent light at the dam.
- Warm light shafts and incense in the temple.
- Embers and red light in Hades.
- **Eerie** and **dread** where the original gets creepy: the troll and cyclops rooms, the maze,
  the coal mine, the bat room, the studio and the gates of Hades.

## Playing

- Type commands as in the original: `n`, `go west`, `take all`, `put painting in case`,
  `kill troll with sword`, `again` / `g`, `inventory` / `i`, `look` / `l`, `verbose`,
  `brief`, `score`, and so on.
- Drag the view to look around, or press Left/Right while the prompt is empty.
- Click a glowing doorway to walk through it. Click an object to examine it.
- **Saves** opens your saved games as cards (a picture of the view, the room, score, moves and
  when). **Save game** adds one; each card has Load, Overwrite and Delete. The game also
  autosaves when you arrive somewhere new. Typing `save` and `restore` uses the same saves
  (`restore` loads your last save). Saves live in this browser's storage; if storage is blocked,
  saving shows a code to copy and loading asks you to paste it back.
- **Map** shows the rooms you've visited, laid out from the real exits.
- **Sound** turns on a generated ambient drone. It's off until you click it.

## Design choices

- **Credit.** Forks must keep "Based on POVork by Sachin Shankar" (see `NOTICE`).
- **Verbose by default.** The original starts in brief mode; POVork flips the game's own
  VERBOSE switch at startup, so `brief` and `superbrief` still work exactly as before.
- **Randomness.** Each game rolls fresh dice, as the original does. `?seed=N` pins them.
- **Visual-only states.** A few things the 3D view shows (the troll knocked out, the
  cyclops asleep, the reservoir draining, the sword's glow) are inferred from the game's
  own messages. They never affect the game.
- **Saving.** The original has one save you name on disk. POVork keeps several saves and an
  autosave instead, taken while the game waits at its prompt, so they cost no turn and leave
  `again` alone. The game's own SAVE and RESTORE instructions are still there and are what run
  when browser storage is blocked.
- **The villains** are silhouettes because the text never describes them closely, and a shape in
  the dark with lit eyes is closer to how the game reads than a detailed monster would be. Each
  has a set place in his own room, and the view turns to find him as you walk in.
- **The grue** is never shown in the text, so in 3D you only see its eyes in the dark.
  When the game decides you've been eaten, it strikes before the death text appears.
- **Look-alike rooms** (the maze, the forest, dead ends) share one look on purpose.

## Testing

```sh
node tests/run.js              # scripted playthroughs against the real story file
node tests/smoke.js            # headless browser: loads the page, plays, checks, screenshots
```

`tests/scripts/walkthrough.txt` plays the whole game on a fixed seed, from West of House to the
stone barrow: 350 of 350 points, rank of Master Adventurer, in 467 moves. Its checkpoints match
the puzzle table in `docs/PROGRESSION.md`. The smoke test opens the page from `file://` and fails
on page errors, textures that never load, a dark room that renders bright, or a lit room that
renders dark.

## Known gaps

- **Roleplay mode** is a first playable: the adventurer is a real rigged model (Microsoft
  Rocketbox, MIT) with a code-driven walk cycle, not motion capture, and there are no door,
  ladder or combat animations yet. See `docs/ROLEPLAY.md`.
- **Villains.** The troll, thief and cyclops are my own designs, drawn as black silhouettes on a
  scanned, rigged human body (Microsoft Rocketbox, MIT) that is reshaped and dressed in code.
  Their poses are code-driven, not motion capture, and their fight, stagger and death effects
  are triggered by the game's wording, so an unusual message could miss one.
- **Other creatures.** The bat, spirits and songbird are built in code.
- **Room looks.** Several rooms still share keyword-based looks (passages, caves, the river
  stretches) instead of having bespoke ones.
- **Object placement.** It's approximate: things sit on the floor in front of you, on the trophy
  case shelves, or on the table or altar, not always exactly where the text puts them.
- **Visual-only states.** The troll knocked out, the cyclops asleep and the draining reservoir are
  inferred from the game's wording and could miss an edge case. They never affect the game.
- **Auto quality.** The thresholds were tuned in a software renderer. Real-GPU feedback will tune
  them further.
- **Download size.** About 135 MB of textures, skies and models in the repo. The page only loads what the
  current room and quality setting need.

## License

POVork is Copyright (C) 2026 Sachin Shankar and is free software under the
**GNU General Public License v3.0 or later** (`LICENSE`). In plain terms: anyone can use,
change and share it, but anything they release that's built on it must also be open source
under the GPL, and must keep the credit line from `NOTICE`:

> Based on POVork by Sachin Shankar (https://github.com/shankar-sachin/povork)

The GPL covers POVork's own code and content. Bundled third-party material keeps its own
license (see `THIRD_PARTY_LICENSES.md`): the Zork I story file is (c) 2025 Microsoft under
the MIT License, the textures, skies and models are CC0 from Poly Haven, the adventurer is from
Microsoft Rocketbox (MIT), and Three.js is MIT.
"Zork" is a trademark of its owner; this project is unofficial and not affiliated with or
endorsed by them.
