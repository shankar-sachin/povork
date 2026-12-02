// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Sachin Shankar. Part of POVork; see LICENSE and NOTICE.
//
// 3D looks for every room of Zork II and Zork III (pure data, like js/data/rooms3d.js for Zork I).
// Each look was set from the room's own description in the game: its shape, size, materials,
// lighting mood, props and scanned models. Rooms that share a name (the nine Oddly-angled Rooms,
// the eight Lands of Shadow) share a look, as the game intends.
(function (G) {
  'use strict';
  const POV = G.POV;
  const M = POV.MATSETS;
  // materials for the new kinds of place
  Object.assign(M, {
    bank: { floor: 'marble', wall: 'plaster', ceiling: 'rough_wood' },
    volcano: { floor: 'dark_rock', wall: 'rock', ceiling: 'rock' },
    lava: { floor: 'dark_rock', wall: 'dark_rock', ceiling: 'dark_rock' },
    brick: { floor: 'cobble', wall: 'brick', ceiling: 'brick' },
    garden: { ground: 'gravel' },
    shadow: { ground: 'dark_rock' },
    lakeshore: { ground: 'sand', wall: 'cliff' },
    stonehall: { floor: 'cobble', wall: 'stone_wall', ceiling: 'stone_wall' },
    museum: { floor: 'marble', wall: 'marble', ceiling: 'stone_wall' },
    wood: { floor: 'planks', wall: 'rough_wood', ceiling: 'rough_wood' },
    bridge: { floor: 'planks', wall: 'cliff', ceiling: 'cliff' },
    ice: { floor: 'marble', wall: 'rock', ceiling: 'rock' },
  });
  // flat colors used until textures load (and the tints that make places feel different)
  Object.assign(POV.PALETTES, {
    bank: { floor: 0xb8b0a2, wall: 0xd8cdb5, ceiling: 0x5e4a36, accent: 0xc9a13c },
    volcano: { floor: 0x2e2522, wall: 0x4a3a34, ceiling: 0x2a201c, accent: 0xc8462a },
    garden: { ground: 0x4f6b35, sky: 0x7f8f8a, wall: 0x2f4a26, accent: 0xe8e0c8 },
    crystal: { floor: 0x8fb4c4, wall: 0xa8d0e0, ceiling: 0x6f94a4, accent: 0xe0f4ff },
    ice: { floor: 0xcfe0ea, wall: 0x7a8a94, ceiling: 0x5a6a74, accent: 0xe8f6ff },
    shadow: { ground: 0x2a2a30, sky: 0x1a1d24, wall: 0x2c2c34, accent: 0x6a6a7a },
    lakeshore: { ground: 0xb8a47a, sky: 0x1e2830, wall: 0x4d4438, accent: 0x2b5d78 },
    mistwhite: { floor: 0xd8dde2, wall: 0xe8eef2, ceiling: 0xd0d8de, accent: 0xffffff },
    mistblue: { floor: 0x7a9ac0, wall: 0x9ab8dc, ceiling: 0x6a8ab0, accent: 0xc8e0ff },
    mistred: { floor: 0xa05048, wall: 0xc07068, ceiling: 0x904038, accent: 0xffc0b0 },
    mistblack: { floor: 0x1a1a1e, wall: 0x2a2a30, ceiling: 0x141418, accent: 0x6a6a7a },
    spaceship: { floor: 0x9ea6ac, wall: 0xc8d0d6, ceiling: 0x7e868c, accent: 0x40c8ff },
    museum: { floor: 0xd8d4cc, wall: 0xe8e4dc, ceiling: 0xbdb8ae, accent: 0xc9a13c },
  });

  // ---- shorthands --------------------------------------------------------------------------
  const cave = (size, o = {}) => Object.assign({ shape: 'cave', palette: 'cave', mats: M.cave, mood: 'cellar', size }, o);
  const room = (size, o = {}) => Object.assign({ shape: 'room', palette: 'cellar', mats: M.stonehall, mood: 'cellar', size }, o);
  const round = (size, o = {}) => Object.assign({ shape: 'round', palette: 'temple', mats: M.temple, mood: 'sacred', size }, o);
  const out = (o = {}) => Object.assign({ shape: 'outdoor', palette: 'canyon', mats: M.canyon, mood: 'canyon' }, o);
  const shore = (o = {}) => Object.assign({ shape: 'river', palette: 'lakeshore', mats: M.lakeshore, mood: 'river' }, o);
  const rocks = (n = 4) => [{ m: ['mossy_rocks_a', 'mossy_rocks_b', 'boulder'], scatter: n, h: [0.3, 0.9], sink: 0.2 }];
  const moss = (n = 6) => [{ m: 'moss', scatter: n, h: [0.15, 0.35] }];
  const stalagmites = (n = 8) => [{ m: ['cliff_rock', 'boulder'], scatter: n, inner: 2, outer: 7, h: [1.2, 3.2], sink: 0.3, tint: 0xc8b8a0 }];
  const lamp = (y, color = 0xffb060, intensity = 5) => ({ m: 'cage_light', at: [0, 0], hang: true, light: { color, intensity, distance: 8, at: 0.2 } });
  const garden = (extra = []) => [
    { m: 'shrub', scatter: 22, inner: 3, outer: 14, h: [0.9, 2.2] },
    { m: 'fern', scatter: 10, inner: 2.5, outer: 10, h: [0.4, 0.9] },
    { m: 'grass_tuft', scatter: 12, inner: 2, outer: 9, h: [0.25, 0.4] },
    ...extra,
  ];
  const BANK_TINT = { floor: 0x8c8578, wall: 0x9c907a, ceiling: 0x8a7a66 };
  const bankDesk = [{ m: 'chair', at: [-0.8, -1.0], h: 0.95, rot: 10 }, { m: 'crate', at: [1.6, 1.4], h: 0.5 }];
  const shadowLand = out({
    palette: 'shadow', mats: M.shadow, mood: 'eerie', outdoorEerie: true,
    models: [{ m: ['boulder', 'mossy_rocks_a', 'dead_trunk'], scatter: 7, inner: 4, outer: 18, h: [0.6, 1.8], sink: 0.2, tint: 0x8a8a96 }],
  });
  const marbleHall = (size, o = {}) => room(size, Object.assign({ palette: 'museum', mats: M.museum, mood: 'sacred', rockWalls: false }, o));
  const mist = (palette) => round([8, 8, 8], { palette, mats: { floor: 'marble', wall: 'marble', ceiling: 'marble' }, mood: 'eerie', rockWalls: false, props: [{ type: 'candlesmoke' }] });

  const ZORK2 = {
    // ---- the barrow, the great cavern and the ravine: lit by phosphorescent moss ---------------
    'Inside the Barrow': room([5, 3.5, 8], { palette: 'temple', mats: M.temple, mood: 'eerie', props: [{ type: 'bones', n: 3 }, { type: 'inscription', side: 'n' }], models: [{ m: 'statue', side: 'n', at: [0, 0], h: 2.4, tint: 0x9a9a90 }] }),
    'Narrow Tunnel': cave([5, 4, 9], { mood: 'aquatic', props: [{ type: 'chasm', side: 's' }], models: [...moss(8), ...rocks(3)] }),
    'Foot Bridge': cave([3.5, 7, 10], { mats: M.bridge, mood: 'aquatic', props: [{ type: 'chasm', side: 'e' }, { type: 'chasm', side: 'w' }, { type: 'railing' }], models: moss(4) }),
    'Great Cavern': cave([18, 9, 16], { mood: 'aquatic', models: [...stalagmites(12), ...moss(10)] }),
    'Shallow Ford': shore({ palette: 'river', mats: M.river, mood: 'aquatic', models: stalagmites(6) }),
    'Dark Tunnel': cave([5, 3.5, 9], { props: [{ type: 'leaves' }], models: [{ m: 'branches', scatter: 6, h: [0.15, 0.3] }] }),
    'Path Near Stream': cave([6, 5, 9], { mood: 'aquatic', props: [{ type: 'chasm', side: 'n' }], models: [{ m: 'shrub', scatter: 4, h: [0.6, 1.2] }, ...rocks(2)] }),
    'Ledge in Ravine': cave([5, 9, 7], { mood: 'aquatic', props: [{ type: 'chasm', side: 's' }], models: rocks(3) }),
    'End of Ledge': cave([5, 6, 6], { mood: 'cellar', props: [{ type: 'chasm', side: 's' }], rockTint: 0x5a4a40 }),
    'Deep Ford': shore({ palette: 'river', mats: M.river, mood: 'aquatic' }),
    'Tiny Room': cave([3.5, 3, 3.5], { props: [{ type: 'woodendoor', side: 'n' }] }),
    'Dreary Room': room([6, 3.2, 6], { mood: 'dread', props: [{ type: 'table', at: [0, 0] }, { type: 'woodendoor', side: 's' }], models: [{ m: 'chair', at: [1.1, 0.4], h: 0.95, rot: 250 }] }),

    // ---- the formal garden: hedges hide the cavern, moss for a sky -------------------------------
    'Topiary': out({ palette: 'garden', mats: M.garden, mood: 'forest', models: garden([{ m: 'statue', at: [3, -5], h: 2.2, tint: 0x5f8a4a }, { m: 'statue', at: [-4, -3], h: 1.8, tint: 0x5f8a4a, rot: 120 }]) }),
    'Formal Garden': out({ palette: 'garden', mats: M.garden, mood: 'forest', props: [{ type: 'path' }], models: garden() }),
    'Gazebo': out({ palette: 'garden', mats: M.garden, mood: 'forest', props: [{ type: 'pillars', n: 6 }, { type: 'table', at: [0, -1.5] }], models: [...garden(), { m: 'chair', at: [1.2, -1.5], h: 0.95, rot: 270 }, { m: 'chair', at: [-1.2, -1.5], h: 0.95, rot: 90 }] }),
    'North End of Garden': out({ palette: 'garden', mats: M.garden, mood: 'forest', models: garden([{ m: 'fire_pit', at: [2.5, 3], h: 0.35 }]) }),

    // ---- Alice's corner: the tea party, the giant posts, the pool of tears ---------------------
    'Tea Room': room([7, 3.2, 6], { palette: 'house', mats: M.house, mood: 'house', props: [{ type: 'table', at: [0, 0] }], models: [{ m: 'goblets', at: [-0.4, 0.1], y: 0.82, h: 0.22 }, { m: 'jug', at: [0.5, -0.1], y: 0.82, h: 0.3 }, { m: 'chair', at: [-1.6, 0], h: 1.0, rot: 90 }, { m: 'chair', at: [1.6, 0], h: 1.0, rot: 270 }, { m: 'chandelier', at: [0, 0], hang: true, h: 0.8, light: { color: 0xffd8a0, intensity: 5, distance: 8, at: 0.3 } }] }),
    'Posts Room': room([18, 12, 18], { palette: 'house', mats: M.wood, mood: 'house', props: [{ type: 'pillars', n: 4 }], models: [{ m: 'chair', at: [5, 4], h: 4.5, rot: 30 }, { m: 'goblets', at: [-5, 4], h: 1.6 }] }),
    'Pool Room': room([9, 4, 8], { mood: 'aquatic', props: [{ type: 'puddles' }, { type: 'drips' }], models: rocks(2) }),
    'Low Room': round([7, 2.2, 7], { palette: 'dam', mats: M.dam, mood: 'industrial', rockWalls: false }),
    'Machine Room': room([8, 4, 7], { palette: 'dam', mats: M.dam, mood: 'industrial', rockWalls: false, props: [{ type: 'buttons', side: 'n' }, { type: 'pipe' }], models: [{ m: 'tool_chest', side: 'w', at: [0, 1.5], h: 1.0 }, { m: 'tool_chest', side: 'e', at: [0, -1.5], h: 1.0 }] }),
    'Dingy Closet': room([3.5, 3, 3.5], { props: [{ type: 'inscription', side: 'w' }] }),
    'Cage': room([3, 3, 3], { palette: 'dam', mats: M.dam, mood: 'industrial', models: [{ m: 'iron_gate', side: 'n', at: [0, 0], h: 3 }, { m: 'iron_gate', side: 's', at: [0, 0], h: 3 }, { m: 'iron_gate', side: 'e', at: [0, 0], h: 3 }, { m: 'iron_gate', side: 'w', at: [0, 0], h: 3 }] }),
    'Dusty Room': room([6, 3.2, 6], { props: [{ type: 'cobwebs' }], models: [{ m: 'tool_chest', side: 'e', at: [0, 0], h: 0.9, tint: 0x8a6a4a }] }),
    'Circular Room': round([7, 7, 7], { palette: 'cellar', mats: M.brick, mood: 'cellar', props: [{ type: 'shaft', at: [0, 0] }, { type: 'engravings' }], models: [{ m: 'bucket', at: [1.6, 1.2], h: 0.9 }] }),
    'Top of Well': round([4, 4, 4], { palette: 'cellar', mats: M.brick, mood: 'cellar', props: [{ type: 'shaft', at: [0, 0] }, { type: 'engravings' }] }),
    'Pearl Room': room([3, 3, 4], { palette: 'house', mats: M.wood, mood: 'cellar', models: [{ m: 'bucket', at: [1, 1.3], h: 0.4 }] }),
    'Riddle Room': room([7, 5, 7], { palette: 'temple', mats: M.temple, mood: 'sacred', props: [{ type: 'inscription', side: 'e' }, { type: 'gate', side: 'e' }] }),
    'Carousel Room': round([14, 9, 14], { palette: 'temple', mats: M.temple, mood: 'eerie', props: [{ type: 'pillars', n: 8 }, { type: 'candlesmoke' }] }),
    'Room 8': cave([3.5, 2.6, 4], { models: [{ m: 'jug', at: [1, 1], h: 0.3 }] }),
    'Kennel': cave([8, 4, 8], { mood: 'dread', props: [{ type: 'bones', n: 10 }], models: rocks(3) }),
    'Menhir Room': cave([12, 6, 12], { palette: 'temple', mats: { floor: 'gravel', wall: 'rock', ceiling: 'rock' }, mood: 'cellar', rockTint: 0xb8b0a0, models: [{ m: ['boulder', 'stone', 'statue'], scatter: 9, inner: 2, outer: 5, h: [1, 2.6], sink: 0.1, tint: 0xd8d0c0 }] }),
    'Cobwebby Corridor': cave([4, 3, 10], { mood: 'eerie', props: [{ type: 'cobwebs' }] }),

    // ---- the Bank of Zork, vandalized ------------------------------------------------------------
    'Bank Entrance': room([12, 6, 10], { palette: 'bank', mats: M.bank, mood: 'cellar', rockWalls: false, props: [{ type: 'pillars', n: 4 }, { type: 'inscription', side: 'n' }], models: [{ m: 'chandelier', at: [0, 0], hang: true, h: 1.0, light: { color: 0xffd8a0, intensity: 4, distance: 10, at: 0.3 } }] }),
    "East Teller's Room": room([6, 3.2, 6], { palette: 'bank', mats: M.bank, tint: BANK_TINT, rockWalls: false, props: [{ type: 'desk', at: [0, -1] }], models: bankDesk }),
    "West Teller's Room": room([6, 3.2, 6], { palette: 'bank', mats: M.bank, tint: BANK_TINT, rockWalls: false, props: [{ type: 'desk', at: [0, -1] }], models: bankDesk }),
    'East Viewing Room': room([6, 3.2, 6], { palette: 'bank', mats: M.bank, tint: BANK_TINT, rockWalls: false, props: [{ type: 'table', at: [0, 0] }, { type: 'inscription', side: 'n' }], models: [{ m: 'chair', at: [0, 1], h: 0.95, rot: 180 }] }),
    'West Viewing Room': room([6, 3.2, 6], { palette: 'bank', mats: M.bank, tint: BANK_TINT, rockWalls: false, props: [{ type: 'table', at: [0, 0] }, { type: 'inscription', side: 'n' }], models: [{ m: 'chair', at: [0, 1], h: 0.95, rot: 180 }] }),
    'Safety Depository': room([12, 5, 8], { palette: 'bank', mats: M.bank, tint: BANK_TINT, rockWalls: false, mood: 'eerie', props: [{ type: 'frames' }], models: [{ m: ['crate', 'chest'], scatter: 5, h: [0.4, 0.7] }] }),
    "Chairman's Office": room([6, 3.5, 6], { palette: 'bank', mats: M.bank, tint: BANK_TINT, rockWalls: false, props: [{ type: 'desk', at: [0, -1.4] }], models: [{ m: 'frame', side: 'n', at: [0, 0], y: 1.8, h: 1.0 }, { m: 'chair', at: [0, -0.4], h: 1.0, rot: 180 }, { m: 'bookshelf', side: 'w', at: [0, 0], h: 2.2 }, { m: 'commode', side: 'e', at: [0, 1], h: 0.9 }] }),
    'Vault': room([6, 3.2, 6], { palette: 'bank', mats: M.museum, tint: BANK_TINT, rockWalls: false, models: [{ m: 'crate', at: [0, -1], h: 0.55, tint: 0x8fb070 }, { m: 'crate', at: [0.8, -1], h: 0.4, tint: 0x8fb070 }] }),
    'Small Room': room([5, 3, 5], { palette: 'bank', mats: M.bank, tint: BANK_TINT, rockWalls: false }),

    // ---- the volcano and the balloon ---------------------------------------------------------------
    'Volcano Bottom': cave([16, 18, 16], { palette: 'volcano', mats: M.volcano, mood: 'cellar', rockTint: 0x5a4038, props: [{ type: 'skylight', at: [0, -4.5], r: 1.4 }, { type: 'sunbeam', side: 'n' }], models: rocks(6) }),
    'Volcano Core': { shape: 'shaft', palette: 'volcano', mats: M.volcano, mood: 'cellar', size: [16, 22, 16], eye: 9, rockTint: 0x5a4038, props: [{ type: 'skylight', at: [0, -3.5], r: 1.2 }] },
    'Volcano Near Small Ledge': { shape: 'shaft', palette: 'volcano', mats: M.volcano, mood: 'cellar', size: [15, 22, 15], eye: 12, rockTint: 0x5a4038, props: [{ type: 'skylight', at: [0, -3.5], r: 1.2 }] },
    'Volcano by Viewing Ledge': { shape: 'shaft', palette: 'volcano', mats: M.volcano, mood: 'canyon', size: [13, 22, 13], eye: 16, rockTint: 0x5a4038, props: [{ type: 'skylight', at: [0, -3.5], r: 1.2 }] },
    'Volcano Near Wide Ledge': { shape: 'shaft', palette: 'volcano', mats: M.volcano, mood: 'canyon', size: [12, 22, 12], eye: 18, rockTint: 0x5a4038, props: [{ type: 'skylight', at: [0, -3.5], r: 1.2 }] },
    'Wide Ledge': cave([8, 10, 6], { palette: 'volcano', mats: M.volcano, mood: 'canyon', rockTint: 0x5a4038, props: [{ type: 'chasm', side: 'n' }, { type: 'woodendoor', side: 's' }] }),
    'Narrow Ledge': cave([6, 10, 5], { palette: 'volcano', mats: M.volcano, mood: 'cellar', rockTint: 0x5a4038, props: [{ type: 'chasm', side: 'n' }] }),
    'Volcano View': cave([7, 10, 5], { palette: 'volcano', mats: M.volcano, mood: 'canyon', rockTint: 0x5a4038, props: [{ type: 'chasm', side: 'n' }, { type: 'railing' }] }),
    'Lava Room': cave([6, 3.5, 6], { palette: 'volcano', mats: M.lava, mood: 'infernal', rockTint: 0x4a2a22, props: [{ type: 'drips' }] }),
    'Lava Tube': { shape: 'shaft', palette: 'volcano', mats: M.lava, mood: 'infernal', size: [4, 10, 4], rockTint: 0x4a2a22 },
    'Ice Room': cave([12, 6, 10], { palette: 'ice', mats: M.ice, mood: 'aquatic', rockTint: 0x9ab4c4, models: [{ m: ['boulder', 'cliff_rock'], scatter: 6, h: [1, 2.8], tint: 0xd8f0ff }] }),
    'Cool Room': cave([7, 4, 7], { mood: 'aquatic', props: [{ type: 'drips' }], models: rocks(3) }),
    'Stone Bridge': cave([5, 9, 12], { palette: 'temple', mats: M.temple, mood: 'aquatic', props: [{ type: 'chasm', side: 'e' }, { type: 'chasm', side: 'w' }, { type: 'railing' }] }),
    'Marble Hall': marbleHall([6, 6, 12], { props: [{ type: 'pillars', n: 6 }, { type: 'rubble', n: 4 }] }),

    // ---- the dragon and the princess -----------------------------------------------------------------
    'Fresco Room': room([9, 4, 6], { palette: 'temple', mats: M.temple, mood: 'sacred', props: [{ type: 'frames' }, { type: 'scratches' }] }),
    'Dragon Room': cave([14, 7, 12], { mood: 'dread', rockTint: 0x3a3028, props: [{ type: 'scratches' }, { type: 'rubble', n: 8 }, { type: 'chasm', side: 'e' }], models: rocks(5) }),
    "Dragon's Lair": cave([10, 5, 9], { mood: 'dread', rockTint: 0x2e2620, props: [{ type: 'bones', n: 6 }, { type: 'scratches' }], models: [{ m: 'chest', at: [2.6, -2.6], h: 0.7, rot: -30, tint: 0x8a6a4a }, { m: 'boulder', at: [-1.5, -2], h: 0.7, sink: 0.1 }, ...rocks(3)] }),

    // ---- the crystal spheres of mist -------------------------------------------------------------------
    'Room of White Mist': mist('mistwhite'),
    'Room of Black Mist': mist('mistblack'),
    'Room of Blue Mist': mist('mistblue'),
    'Room of Red Mist': mist('mistred'),

    // ---- the Wizard of Frobozz -------------------------------------------------------------------------
    "Wizard's Workshop": room([7, 4, 7], { palette: 'temple', mats: M.stonehall, mood: 'eerie', props: [{ type: 'candlesmoke' }] }),
    "Wizard's Workroom": room([8, 4, 7], { palette: 'house', mats: M.wood, mood: 'house', props: [{ type: 'table', at: [0, -0.5] }, { type: 'candlesmoke' }], models: [{ m: 'bookshelf', side: 'w', at: [0, 0], h: 2.2 }, { m: 'bookshelf', side: 'e', at: [0, 0], h: 2.2 }, { m: 'tool_chest', side: 'n', at: [-2, 0], h: 1.0 }, { m: 'jug', at: [0.4, -0.5], y: 0.82, h: 0.3 }, { m: 'oil_lamp', at: [-0.4, -0.5], y: 0.82, h: 0.35 }] }),
    'Trophy Room': room([8, 4, 7], { palette: 'gallery', mats: M.gallery, mood: 'house', props: [{ type: 'frames' }], models: [{ m: 'frame', side: 'n', at: [0, 0], y: 1.8, h: 0.8 }, { m: 'cabinet', side: 'w', at: [0, 0], h: 2.0 }, { m: 'sword', at: [1.5, 2.6], h: 1.0 }, { m: 'chest', at: [2.6, -2], h: 0.6 }] }),
    "Wizard's Quarters": room([8, 3.2, 8], { palette: 'spaceship', mats: M.dam, mood: 'industrial', rockWalls: false, props: [{ type: 'buttons', side: 'n' }, { type: 'controlpanel', at: [0, -2.2] }], models: [{ m: 'fluorescent', at: [0, 0], hang: true, h: 0.3 }, { m: 'chair', at: [0, -1.0], h: 1.0, rot: 180, tint: 0xc8d0d6 }] }),
    'Pentagram Room': room([9, 5, 9], { palette: 'hades', mats: M.temple, mood: 'sacred', props: [{ type: 'pit' }, { type: 'candlesmoke' }] }),
    'Aquarium Room': room([8, 4, 8], { palette: 'atlantis', mats: M.stonehall, mood: 'aquatic', props: [{ type: 'drips' }], models: [{ m: 'cabinet', side: 'n', at: [0, 0], h: 2.6, tint: 0x6fb6d8 }] }),
    'Murky Room': cave([7, 4, 7], { palette: 'atlantis', mats: M.sandcave, mood: 'aquatic', rockWalls: false, models: [...moss(10), ...rocks(3)] }),
    'Guarded Room': room([6, 3.5, 7], { mood: 'eerie', props: [{ type: 'cobwebs' }, { type: 'woodendoor', side: 's' }] }),
    'Landing': { shape: 'shaft', palette: 'temple', mats: M.stonehall, mood: 'sacred', size: [5, 6, 5], props: [{ type: 'stairs', dir: 'd', side: 'n' }, { type: 'engravings' }] },
    'Library': room([9, 4.5, 8], { palette: 'gallery', mats: M.gallery, mood: 'house', props: [{ type: 'rubble', n: 5 }], models: [{ m: 'bookshelf', side: 'w', at: [-2, 0], h: 2.6 }, { m: 'bookshelf', side: 'w', at: [2, 0], h: 2.6 }, { m: 'bookshelf', side: 'e', at: [-2, 0], h: 2.6 }, { m: 'bookshelf', side: 'e', at: [2, 0], h: 2.6 }, { m: 'chair', at: [1, 1], h: 1.0, rot: 60 }] }),

    // ---- the crypt of the Flatheads ---------------------------------------------------------------------
    'Stairway': marbleHall([6, 7, 8], { props: [{ type: 'stairs', dir: 'd', side: 's' }] }),
    'Cerberus Room': marbleHall([10, 7, 10], { mood: 'dread', props: [{ type: 'stairs', dir: 'u', side: 'n' }, { type: 'gate', side: 's' }, { type: 'bones', n: 5 }] }),
    'Crypt Anteroom': marbleHall([10, 6, 9], { mood: 'sacred', props: [{ type: 'frames' }, { type: 'gate', side: 's' }, { type: 'inscription', side: 's' }] }),
    'Crypt': marbleHall([9, 5, 9], { mood: 'dread', props: [{ type: 'skulls' }, { type: 'pillars', n: 6 }] }),
    'Oddly-angled Room': room([6, 4, 6], { palette: 'crystal', mats: M.museum, mood: 'eerie', rockWalls: false, props: [{ type: 'pit' }] }),
  };

  const ZORK3 = {
    // ---- the endless stair and the land beyond ---------------------------------------------------------
    'Endless Stair': { shape: 'shaft', palette: 'temple', mats: M.stonehall, mood: 'eerie', size: [6, 14, 6], props: [{ type: 'stairs', dir: 'u', side: 'n' }, { type: 'candlesmoke' }] },
    'Junction': cave([7, 4, 7], { models: [{ m: 'boulder', at: [0, -1.4], h: 1.9, sink: 0.1 }, ...rocks(2)] }),
    'Creepy Crawl': cave([5, 2.4, 6], { mood: 'eerie', props: [{ type: 'cobwebs' }] }),
    'Barren Area': cave([18, 9, 16], { mood: 'eerie', props: [{ type: 'rubble', n: 8 }], models: [{ m: ['shrub', 'dead_trunk'], scatter: 5, inner: 4, outer: 8, h: [0.6, 1.4] }, { m: 'rock_face_a', side: 's', at: [0, 0], h: 6, tint: 0x9a9080 }] }),
    'Foggy Room': cave([5, 3.5, 9], { mood: 'eerie', props: [{ type: 'candlesmoke' }] }),
    'Damp Passage': cave([6, 3.5, 7], { mood: 'aquatic', props: [{ type: 'puddles' }, { type: 'drips' }, { type: 'ramp', side: 's' }], models: moss(8) }),
    'Engravings Room': room([7, 4, 6], { palette: 'temple', mats: M.temple, mood: 'sacred', props: [{ type: 'hieroglyphs' }] }),
    'Dead End': cave([4, 3, 4], { models: rocks(3) }),
    'Tight Squeeze': cave([2.6, 1.8, 7], {}),
    'Crystal Grotto': cave([10, 7, 10], { palette: 'crystal', mood: 'aquatic', rockTint: 0xb8e0f0, props: [{ type: 'drips' }], models: [{ m: ['cliff_rock', 'boulder'], scatter: 10, inner: 2, outer: 6, h: [1, 3.4], tint: 0xe0f4ff }, ...moss(8)] }),
    'Land of Shadow': shadowLand,

    // ---- the cliff with sunlight, the lake, the sea ------------------------------------------------------
    'Cliff': out({ mood: 'canyon', props: [{ type: 'cliffs' }, { type: 'trees', n: 8 }, { type: 'sunbeam', side: 'n' }], models: [{ m: ['boulder', 'cliff_rock'], scatter: 6, inner: 4, outer: 14, h: [1, 3], sink: 0.2 }] }),
    'Cliff Ledge': out({ props: [{ type: 'cliffs' }], models: [{ m: ['boulder', 'rock_small'], scatter: 7, inner: 3, outer: 10, h: [0.4, 1.4], sink: 0.2 }] }),
    'Cliff Base': out({ props: [{ type: 'cliffs' }], models: [{ m: ['boulder', 'mossy_rocks_a'], scatter: 6, inner: 4, outer: 14, h: [0.6, 1.8], sink: 0.2 }] }),
    'Hairpin Loop': out({ props: [{ type: 'cliffs' }, { type: 'path' }], models: [{ m: ['boulder', 'cliff_rock'], scatter: 9, inner: 3, outer: 14, h: [0.8, 2.8], sink: 0.2 }] }),
    'Lake Shore': shore({ models: [{ m: ['boulder', 'mossy_rocks_b'], scatter: 5, inner: 4, outer: 12, h: [0.5, 1.4], sink: 0.2 }] }),
    'Southern Shore': shore({ models: [{ m: ['fern', 'shrub'], scatter: 8, inner: 4, outer: 12, h: [0.5, 1.0] }] }),
    'Western Shore': shore({ models: [{ m: 'grass_tuft', scatter: 10, inner: 3, outer: 10, h: [0.4, 0.8], tint: 0xa8a070 }] }),
    'On the Lake': shore({ mood: 'river' }),
    'Underwater': cave([12, 4, 12], { palette: 'atlantis', mats: M.sandcave, mood: 'aquatic', rockWalls: false, models: [...moss(14), ...rocks(4)] }),
    'Flathead Ocean': shore({ mood: 'river', props: [{ type: 'cliffs' }], models: [{ m: ['boulder', 'mossy_rocks_a'], scatter: 6, inner: 5, outer: 14, h: [0.6, 1.6], sink: 0.3 }] }),
    'Scenic Vista': room([5, 3.5, 5], { palette: 'temple', mats: M.stonehall, mood: 'sacred', props: [{ type: 'desk', at: [0, -1.4] }] }),
    'Key Room': cave([8, 6, 8], { mood: 'cellar', props: [{ type: 'skylight', at: [0, -2] }, { type: 'shaft', at: [2.2, 1.6] }] }),
    'Dark Place': cave([8, 4, 8], { mood: 'dread', props: [{ type: 'rubble', n: 4 }] }),

    // ---- the aqueduct ------------------------------------------------------------------------------------
    'Aqueduct': out({ palette: 'temple', mats: { ground: 'cobble' }, props: [{ type: 'pillars', n: 6 }, { type: 'cliffs' }] }),
    'High Arch': out({ palette: 'temple', mats: { ground: 'cobble' }, eye: 6, props: [{ type: 'cliffs' }, { type: 'pillars', n: 4 }] }),
    'Water Slide': cave([5, 5, 10], { mood: 'aquatic', props: [{ type: 'ramp', side: 'n' }, { type: 'drips' }], models: moss(10) }),
    'Aqueduct View': out({ palette: 'temple', props: [{ type: 'cliffs' }, { type: 'pillars', n: 8 }, { type: 'railing' }] }),

    // ---- the Royal Museum and the Royal Puzzle -----------------------------------------------------------
    'Royal Hall': marbleHall([10, 8, 12], { props: [{ type: 'pillars', n: 6 }, { type: 'inscription', side: 'n' }] }),
    'Great Door': marbleHall([10, 8, 12], { props: [{ type: 'pillars', n: 4 }, { type: 'gate', side: 'e' }] }),
    'Museum Entrance': marbleHall([9, 6, 8], { props: [{ type: 'stairs', dir: 'd', side: 's' }, { type: 'woodendoor', side: 'n' }], models: [{ m: 'statue', side: 'w', at: [0, 0], h: 2.4 }] }),
    'Technology Museum': marbleHall([12, 6, 10], { mood: 'industrial', props: [{ type: 'pipe' }], models: [{ m: 'tool_chest', side: 'w', at: [-2, 0], h: 1.4 }, { m: 'barrel', at: [3, -2], h: 1.6, tint: 0x9aa4ac }, { m: 'cabinet', side: 'n', at: [2, 0], h: 2.0, tint: 0x9aa4ac }] }),
    'Jewel Room': marbleHall([9, 7, 9], { props: [{ type: 'pedestal', at: [0, 0] }], models: [{ m: 'iron_gate', at: [0, -1.2], h: 3.2 }, { m: 'iron_gate', at: [0, 1.2], h: 3.2, rot: 180 }, { m: 'iron_gate', at: [-1.2, 0], h: 3.2, rot: 90 }, { m: 'iron_gate', at: [1.2, 0], h: 3.2, rot: 270 }, { m: 'chandelier', at: [0, 0], hang: true, h: 1.0, light: { color: 0xffe8c0, intensity: 6, distance: 10, at: 0.3 } }] }),
    'Side Room': marbleHall([4, 5, 8], { props: [{ type: 'stairs', dir: 'u', side: 'n' }, { type: 'skylight', at: [0, -2], r: 0.8 }] }),
    'Royal Puzzle Entrance': marbleHall([5, 4, 5], { props: [{ type: 'pit' }] }),
    'Room in a Puzzle': room([4, 4, 4], { palette: 'museum', mats: { floor: 'sand', wall: 'marble', ceiling: 'stone_wall' }, mood: 'sacred', rockWalls: false, props: [{ type: 'skylight' }] }),

    // ---- the mirror and the Guardians of Zork --------------------------------------------------------------
    'Narrow Room': room([4, 4, 9], { palette: 'mirror', mats: M.stonehall, mood: 'sacred', rockWalls: false, props: [{ type: 'bigmirror', side: 'e' }], models: [{ m: 'statue', at: [-1.3, -3.4], h: 3.0, rot: 90, tint: 0xa8a49a }] }),
    'Inside Mirror': room([3, 3, 3], { palette: 'house', mats: M.wood, mood: 'house', rockWalls: false }),
    'Hallway': room([5, 5, 12], { palette: 'temple', mats: M.stonehall, mood: 'sacred', rockWalls: false, props: [{ type: 'pit' }, { type: 'engravings' }] }),
    'Beam Room': room([4, 4, 12], { palette: 'temple', mats: M.stonehall, mood: 'sacred', rockWalls: false, props: [{ type: 'inscription', side: 'w' }] }),
    'Button Room': room([4, 4, 10], { palette: 'temple', mats: M.stonehall, mood: 'sacred', rockWalls: false, props: [{ type: 'buttons', side: 'w' }, { type: 'stairs', dir: 'u', side: 's' }], models: [{ m: 'oil_lamp', side: 'e', at: [0, -2], y: 2.6, h: 0.4 }, { m: 'oil_lamp', side: 'w', at: [0, -3], y: 2.6, h: 0.4 }] }),

    // ---- the Dungeon Master's prison --------------------------------------------------------------------------
    'Dungeon Entrance': marbleHall([4, 4, 10], { props: [{ type: 'woodendoor', side: 'n' }] }),
    'Narrow Corridor': marbleHall([3.5, 4, 10], { props: [{ type: 'woodendoor', side: 's' }] }),
    'North Corridor': marbleHall([12, 4, 4], { mood: 'infernal', props: [{ type: 'woodendoor', side: 's' }] }),
    'South Corridor': marbleHall([12, 4, 4], {}),
    'West Corridor': marbleHall([4, 4, 12], {}),
    'East Corridor': marbleHall([4, 4, 12], {}),
    'Parapet': room([16, 8, 16], { palette: 'hades', mats: M.stonehall, mood: 'infernal', props: [{ type: 'pit' }, { type: 'railing' }, { type: 'candlesmoke' }] }),
    'Prison Cell': room([4, 3.2, 4], { mood: 'dread', props: [{ type: 'woodendoor', side: 'n' }, { type: 'scratches' }] }),
    'Treasury of Zork': marbleHall([11, 6, 10], { mood: 'house', props: [{ type: 'treasurepile' }], models: [{ m: 'chest', at: [-3, -3], h: 0.8 }, { m: 'chest', at: [3, -3], h: 0.8, rot: -20 }, { m: 'goblets', at: [-2, 2.5], h: 0.4 }, { m: 'frame', side: 'w', at: [0, 0], y: 1.8, h: 1.1 }, { m: 'frame', side: 'e', at: [0, 0], y: 1.8, h: 1.1 }, { m: 'chandelier', at: [0, 0], hang: true, h: 1.0, light: { color: 0xffe0a0, intensity: 7, distance: 12, at: 0.3 } }] }),
    'Sacrificial Altar': room([9, 6, 9], { palette: 'temple', mats: M.temple, mood: 'sacred', props: [{ type: 'altar', at: [0, -2] }, { type: 'pillars', n: 4 }, { type: 'candlesmoke' }] }),

    // ---- the old mine corner (Zork III shares a few rooms' names with Zork I's mine) -----------------------
    'Room 8': cave([3.5, 2.6, 4], { models: [{ m: 'jug', at: [1, 1], h: 0.3 }] }),
    'Machine Room': room([7, 3.5, 7], { palette: 'mine', mats: M.mine, mood: 'industrial', rockWalls: false, props: [{ type: 'beams' }], models: [{ m: 'tool_chest', side: 'w', at: [0, 1.5], h: 1.0 }] }),
    'Drafty Room': cave([5, 3, 5], { palette: 'mine', mats: M.mine, mood: 'mine', rockTint: 0x504a44, props: [{ type: 'shaft', at: [0, 0] }] }),
    'Timber Room': cave([6, 3, 8], { palette: 'mine', mats: M.mine, mood: 'mine', rockTint: 0x504a44, props: [{ type: 'timbers' }] }),
    'Ladder Bottom': { shape: 'shaft', palette: 'mine', mats: M.mine, mood: 'mine', size: [6, 6, 6], rockTint: 0x504a44, props: [{ type: 'ladder' }] },
    'Ladder Top': { shape: 'shaft', palette: 'mine', mats: M.mine, mood: 'mine', size: [4, 6, 4], rockTint: 0x504a44, props: [{ type: 'ladder' }, { type: 'stairs', dir: 'u', side: 's' }] },
  };

  // Brightness trims, from a tour of every room: pale plaster and marble under the lantern blow
  // out to white in small rooms, and the deepest red caves sink to black. 1 = as the mood says.
  const BRIGHT = {
    zork2: {
      'Room of White Mist': 0.75, 'Room of Blue Mist': 0.85, 'Tiny Room': 0.85, "Chairman's Office": 0.8, 'Vault': 0.75,
      'Small Room': 0.75, 'East Viewing Room': 0.75, 'West Viewing Room': 0.75, "East Teller's Room": 0.75, "West Teller's Room": 0.75,
      'Safety Depository': 0.85, 'Top of Well': 0.65, 'Circular Room': 0.75,
      'Pearl Room': 0.85, 'Oddly-angled Room': 0.7, 'Stairway': 0.75, 'Marble Hall': 0.8, 'Topiary': 0.85,
      'Formal Garden': 0.85, 'North End of Garden': 0.8, 'Low Room': 0.6, 'Shallow Ford': 0.8, 'Deep Ford': 0.85,
      'Posts Room': 1.2, 'Lava Room': 1.2, 'Menhir Room': 1.2, "Dragon's Lair": 1.2, 'Dragon Room': 1.35,
    },
    zork3: {
      'Barren Area': 1.3, 'Dungeon Entrance': 0.65, 'East Corridor': 0.65, 'Inside Mirror': 1.2,
      'Jewel Room': 0.85, 'Key Room': 0.7, 'Ladder Bottom': 1.15, 'Land of Shadow': 1.3, 'Machine Room': 1.2,
      'Museum Entrance': 0.8, 'Narrow Corridor': 0.65, 'North Corridor': 0.7, 'Room in a Puzzle': 0.6,
      'Royal Puzzle Entrance': 0.65, 'Side Room': 0.6, 'South Corridor': 0.7, 'Tight Squeeze': 0.85,
      'Timber Room': 1.2, 'West Corridor': 0.65,
    },
  };
  for (const [game, table] of [['zork2', ZORK2], ['zork3', ZORK3]]) {
    for (const [name, bright] of Object.entries(BRIGHT[game])) if (table[name]) table[name] = Object.assign({}, table[name], { bright });
  }

  POV.ROOMS_BY_GAME = Object.assign(POV.ROOMS_BY_GAME || {}, { zork2: ZORK2, zork3: ZORK3 });
})(globalThis);
