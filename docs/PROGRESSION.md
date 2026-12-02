# Progression table

Every puzzle in Zork I, in the order the scripted walkthrough (`tests/scripts/walkthrough.txt`,
seed 1) solves it. The game logic is the original story file, so these rules are the original's;
this table exists so fidelity can be checked. The "Row" column matches the `% N` checkpoints the
test prints with the score and move count when it reaches them.

Run it: `node tests/run.js walkthrough`

| Row | Puzzle | Trigger | Outcome | Score after |
|----:|---|---|---|---:|
| 1 | Mailbox | `open mailbox` at West of House | The leaflet is inside | 0 |
| 2 | Getting into the house | Go round to Behind House, `open window`, `in` | Kitchen; first entry is worth 10 | 10 |
| 3 | Trap door and cellar | Take the lamp, `move rug`, `open trap door`, go down with a light | Cellar (worth 25); the door slams and is barred behind you | 35 |
| 4 | Troll | `kill troll with sword` until he dies (random rolls) | The passages east and west of the Troll Room open | 35 |
| 5 | Cyclops | Say the trick word (`odysseus`) in the Cyclops Room | He flees, smashing a passage back to the living room | 45 |
| 6 | Painting | Take it from the Gallery, put it in the trophy case | Treasure points on taking and on casing | 60 |
| 7 | Flood Control Dam | Push the yellow button in the Maintenance Room, then `turn bolt with wrench` on the dam | Sluice gates open and the reservoir drains | 70 |
| 8 | Loud Room | Say `echo` in the Loud Room (while it isn't roaring) | The acoustics change and the platinum bar can be taken | 99 |
| 9 | Drained reservoir | Walk the reservoir bed for the trunk; the trident is in Atlantis | Trunk, trident and bar cased | 120 |
| 10 | Gates of Hades | Tie the rope to the dome railing and climb down for the torch; ring the bell, light the candles, read the black book | The spirits are banished, so you can enter the Land of the Dead | 134 |
| 11 | Crystal skull | Take it from the Land of the Dead; carry it and the torch home | Skull and torch cased | 160 |
| 12 | Coffin | Take the gold coffin, then `pray` at the Altar (it's too heavy for the way you came) | You are carried out to the forest, coffin and all | 170 |
| 13 | Rainbow | Take the sceptre from the coffin, `wave sceptre` at the End of Rainbow | The rainbow turns solid and a pot of gold appears | 199 |
| 14 | Coal to diamond | Put the torch and screwdriver in the shaft basket and lower it with the coal; squeeze through to the Drafty Room empty-handed; load the machine, `turn switch with screwdriver` | A huge diamond comes out of the machine | 232 |
| 15 | Mine treasures | Raise the basket; take the bracelet from the Gas Room (no open flame!); garlic keeps the bat off for the jade | Diamond, bracelet and jade cased | 268 |
| 16 | Scarab | Inflate the plastic with the pump at Dam Base, board and launch, take the buoy, land at Sandy Beach, `dig sand with shovel` in the Sandy Cave | The scarab is uncovered | 267* |
| 17 | Emerald | `open buoy` | The emerald is inside | 272* |
| 18 | Thief's lair | Climb from the Cyclops Room into the Treasure Room | First entry is worth 25; the thief rushes home to defend it | 318 |
| 19 | Thief | `give egg to thief` (only he can open it safely), then `kill thief with sword` | He dies; his loot reappears, including the opened egg with the canary and the chalice | 318 |
| 20 | Canary and bauble | `wind canary` in the forest | A songbird drops a brass bauble | 345 |
| 21 | All treasures | All 19 treasures in the trophy case | 350 points; a voice hints at a final secret and a map appears in the case | 350 |
| 22 | The ending | Take the map, follow the secret path southwest of the house into the Stone Barrow | The game ends: 350 of 350, rank of Master Adventurer | 350 |

\* The torch is borrowed back out of the trophy case as a light for the river trip (taking a
treasure out of the case removes its case points until it goes back), so the score dips there.

## Rules the walkthrough runs into along the way

- **Light.** The brass lantern's battery runs down with use (it dims and eventually dies), so the
  walkthrough switches it off when another light, the torch, can do the job.
- **Darkness.** Moving in the dark gets you eaten by a grue most of the time (an 80% roll each move).
- **Load.** You can only carry so much weight. The test makes extra trips rather than overload.
- **The narrow passage.** Between the Timber Room and the Drafty Room you can carry nothing, so the
  light and tools go down the shaft in the basket.
- **Gas.** Carrying an open flame (the torch, a lit candle or a match) into the Gas Room is fatal.
- **The thief.** He wanders the underground and steals treasure. The test uses a seed where he
  doesn't strike at a bad moment, and he gets killed in his lair at the end.
- **Death.** Dying isn't always the end: the game resurrects you (minus your belongings and
  some points) in different ways depending on what you've done, and dying too often finishes the
  game. That is the original's own resurrection logic, untouched; the 3D view only adds the grue's
  strike before the text appears.
