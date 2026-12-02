# Third-party licenses

## Zork I story file (story/zork1.z3, story/zork1.z3.js)

The game itself is the original Zork I, release 119 (serial 880429), from
<https://github.com/historicalsource/zork1>, which Microsoft placed under the MIT License
in November 2025. `story/zork1.z3.js` is the same file, base64-encoded so the page works
from `file://`.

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

## Three.js (loaded at runtime from unpkg, not bundled)

three.js r160, MIT License, Copyright © 2010-2023 three.js authors. <https://github.com/mrdoob/three.js>

## Textures and skies (assets/)

From [Poly Haven](https://polyhaven.com), released under **CC0 1.0** (public domain
dedication). No attribution is required; we credit them anyway. `tools/fetch_assets.py`
downloads them and re-encodes them (WebP, packed AO/roughness/metal maps, 2K and 1K tiers).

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
| `golden` | golden_gate_hills | https://polyhaven.com/a/golden_gate_hills |
| `forest` | misty_pines | https://polyhaven.com/a/misty_pines |
| `canyon` | valley_of_desolation | https://polyhaven.com/a/valley_of_desolation |
| `misty` | kloofendal_misty_morning | https://polyhaven.com/a/kloofendal_misty_morning |
| `cave` | small_cave | https://polyhaven.com/a/small_cave |

## Everything else

The interpreter, 3D view, room looks, character and object models, tools and tests are
original to POVork, Copyright (C) 2026 Sachin Shankar, GPL-3.0-or-later (see `LICENSE` and
`NOTICE`).
