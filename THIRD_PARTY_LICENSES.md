# Third-party licenses

## Zork I, II and III story files (story/zork1.z3, story/zork2.z3, story/zork3.z3 and their .z3.js copies)

The games themselves are the original story files:

- Zork I, release 119 (serial 880429), from <https://github.com/historicalsource/zork1>
- Zork II, release 63 (serial 860811), from <https://github.com/historicalsource/zork2> (COMPILED/zork2.z3)
- Zork III, release 25 (serial 860811), from <https://github.com/historicalsource/zork3> (COMPILED/zork3.z3)

Microsoft placed all three repositories under the same MIT License in November 2025. The
`.z3.js` files are the same story files, base64-encoded so the page works from `file://`.
The attribute and variable numbers in `js/data/games.js` for Zork II and III were read from
the assembler sources in those repositories (`zork2dat.zap`, `zork3dat.zap`).

```
MIT License

Copyright (c) 2025 Microsoft

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

The license covers the code only. "Zork" is a trademark of its owner and is not licensed
here; this project is unofficial, uses its own name, and mentions Zork only to say what it
is a port of.

## Three.js (vendor/three)

three.js r160, MIT License, Copyright © 2010-2023 three.js authors. <https://github.com/mrdoob/three.js>
`vendor/three` holds an unmodified copy of `build/three.module.js` and the add-ons the game
imports from `examples/jsm`, with the license in `vendor/three/LICENSE`. They are served from
the site itself so no visitor data goes to a CDN; only when the page is opened from `file://`
does it load the same files from unpkg.

## Textures, skies and 3D models (assets/)

From [Poly Haven](https://polyhaven.com), released under **CC0 1.0** (public domain
dedication). No attribution is required; we credit them anyway. `tools/fetch_assets.py`
downloads them and re-encodes them (WebP textures, packed AO/roughness/metal maps, glTF models
with embedded 1K textures).

### Materials

| Used as | Poly Haven asset | Source |
|---|---|---|
| `forest_floor` | forest_floor | https://polyhaven.com/a/forest_floor |
| `grass` | leafy_grass | https://polyhaven.com/a/leafy_grass |
| `gravel` | gravel | https://polyhaven.com/a/gravel |
| `sand` | coast_sand_01 | https://polyhaven.com/a/coast_sand_01 |
| `mud` | brown_mud_02 | https://polyhaven.com/a/brown_mud_02 |
| `rock` | rock_wall_08 | https://polyhaven.com/a/rock_wall_08 |
| `dark_rock` | dark_rock | https://polyhaven.com/a/dark_rock |
| `cliff` | cliff_side | https://polyhaven.com/a/cliff_side |
| `marble` | marble_01 | https://polyhaven.com/a/marble_01 |
| `planks` | worn_planks | https://polyhaven.com/a/worn_planks |
| `rough_wood` | rough_wood | https://polyhaven.com/a/rough_wood |
| `bark` | bark_brown_02 | https://polyhaven.com/a/bark_brown_02 |
| `plaster` | painted_plaster_wall | https://polyhaven.com/a/painted_plaster_wall |
| `brick` | brick_wall_04 | https://polyhaven.com/a/brick_wall_04 |
| `stone_wall` | old_stone_wall | https://polyhaven.com/a/old_stone_wall |
| `cobble` | cobblestone_floor_01 | https://polyhaven.com/a/cobblestone_floor_01 |
| `concrete` | concrete_wall_008 | https://polyhaven.com/a/concrete_wall_008 |
| `rust` | rust_coarse_01 | https://polyhaven.com/a/rust_coarse_01 |
| `burlap` | hessian_230 | https://polyhaven.com/a/hessian_230 |
| `leather` | brown_leather | https://polyhaven.com/a/brown_leather |

### Skies

| Used as | Poly Haven asset | Source |
|---|---|---|
| `golden` | golden_gate_hills | https://polyhaven.com/a/golden_gate_hills |
| `forest` | misty_pines | https://polyhaven.com/a/misty_pines |
| `canyon` | valley_of_desolation | https://polyhaven.com/a/valley_of_desolation |
| `misty` | kloofendal_misty_morning | https://polyhaven.com/a/kloofendal_misty_morning |
| `cave` | small_cave | https://polyhaven.com/a/small_cave |

### 3D models

| Used as | Poly Haven asset | Source |
|---|---|---|
| `barrel` | Barrel_01 | https://polyhaven.com/a/Barrel_01 |
| `cabinet` | GothicCabinet_01 | https://polyhaven.com/a/GothicCabinet_01 |
| `commode` | GothicCommode_01 | https://polyhaven.com/a/GothicCommode_01 |
| `lantern` | Lantern_01 | https://polyhaven.com/a/Lantern_01 |
| `sofa` | Sofa_01 | https://polyhaven.com/a/Sofa_01 |
| `chair` | WoodenChair_01 | https://polyhaven.com/a/WoodenChair_01 |
| `table` | WoodenTable_01 | https://polyhaven.com/a/WoodenTable_01 |
| `sword` | antique_estoc | https://polyhaven.com/a/antique_estoc |
| `boulder` | boulder_01 | https://polyhaven.com/a/boulder_01 |
| `dead_trunk` | dead_tree_trunk | https://polyhaven.com/a/dead_tree_trunk |
| `branches` | dry_branches_medium_01 | https://polyhaven.com/a/dry_branches_medium_01 |
| `fern` | fern_02 | https://polyhaven.com/a/fern_02 |
| `statue` | gothic_statue | https://polyhaven.com/a/gothic_statue |
| `grass_tuft` | grass_medium_01 | https://polyhaven.com/a/grass_medium_01 |
| `frame` | hanging_picture_frame_01 | https://polyhaven.com/a/hanging_picture_frame_01 |
| `castle_door` | large_castle_door | https://polyhaven.com/a/large_castle_door |
| `iron_gate` | large_iron_gate | https://polyhaven.com/a/large_iron_gate |
| `tool_chest` | metal_tool_chest | https://polyhaven.com/a/metal_tool_chest |
| `fluorescent` | mounted_fluorescent_lights | https://polyhaven.com/a/mounted_fluorescent_lights |
| `cliff_rock` | namaqualand_cliff_01 | https://polyhaven.com/a/namaqualand_cliff_01 |
| `mirror` | ornate_mirror_01 | https://polyhaven.com/a/ornate_mirror_01 |
| `rock_face_a` | rock_face_01 | https://polyhaven.com/a/rock_face_01 |
| `rock_face_b` | rock_face_02 | https://polyhaven.com/a/rock_face_02 |
| `mossy_rocks_a` | rock_moss_set_01 | https://polyhaven.com/a/rock_moss_set_01 |
| `mossy_rocks_b` | rock_moss_set_02 | https://polyhaven.com/a/rock_moss_set_02 |
| `shrub` | shrub_02 | https://polyhaven.com/a/shrub_02 |
| `fire_pit` | stone_fire_pit | https://polyhaven.com/a/stone_fire_pit |
| `chest` | treasure_chest | https://polyhaven.com/a/treasure_chest |
| `stump` | tree_stump_01 | https://polyhaven.com/a/tree_stump_01 |
| `oil_lamp` | vintage_oil_lamp | https://polyhaven.com/a/vintage_oil_lamp |
| `bookshelf` | wooden_bookshelf_worn | https://polyhaven.com/a/wooden_bookshelf_worn |
| `bucket` | wooden_bucket_01 | https://polyhaven.com/a/wooden_bucket_01 |
| `crate` | wooden_crate_01 | https://polyhaven.com/a/wooden_crate_01 |
| `cage_light` | caged_hanging_light | https://polyhaven.com/a/caged_hanging_light |
| `chandelier` | Chandelier_01 | https://polyhaven.com/a/Chandelier_01 |
| `wrench` | adjustable_wrench | https://polyhaven.com/a/adjustable_wrench |
| `screwdriver` | flathead_screwdriver | https://polyhaven.com/a/flathead_screwdriver |
| `hatchet` | hatchet | https://polyhaven.com/a/hatchet |
| `goblets` | brass_goblets | https://polyhaven.com/a/brass_goblets |
| `knife` | fish_knife | https://polyhaven.com/a/fish_knife |
| `machete` | machete | https://polyhaven.com/a/machete |
| `onion` | yellow_onion | https://polyhaven.com/a/yellow_onion |
| `croissant` | croissant | https://polyhaven.com/a/croissant |
| `moss` | moss_01 | https://polyhaven.com/a/moss_01 |
| `rock_small` | rock_07 | https://polyhaven.com/a/rock_07 |
| `stone` | stone_01 | https://polyhaven.com/a/stone_01 |
| `bull_head` | bull_head | https://polyhaven.com/a/bull_head |
| `vase` | brass_vase_01 | https://polyhaven.com/a/brass_vase_01 |
| `jug` | jug_01 | https://polyhaven.com/a/jug_01 |

## The adventurer (assets/models/adventurer.js)

The roleplay-mode character is "Wood_Male_01" from the
[Microsoft Rocketbox Avatar Library](https://github.com/microsoft/Microsoft-Rocketbox), under the
MIT License. `tools/convert_fbx.js` converts it to glTF with 1K WebP textures; the walk cycle and
poses are driven in code (`js/view/roleplay.js`).

```
MIT License

Copyright (c) 2020 Microsoft

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## Everything else

The interpreter, 3D view, room looks, character and object models, tools and tests are
original to POVork, Copyright (C) 2026 Sachin Shankar, GPL-3.0-or-later (see `LICENSE` and
`NOTICE`).
