// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Sachin Shankar. Part of POVork; see LICENSE and NOTICE.
// How each room looks in 3D. Pure data, keyed by the room name the game prints.
// Rooms that share a name (the maze, the forest, dead ends) share a look on purpose.
//
//   shape:   'outdoor' | 'room' | 'cave' | 'round' | 'river' | 'shaft'
//   mood:    key into MOODS (light, fog, color grade, particles, sound)
//   mats:    { floor, wall, ceiling, ground } -> keys from assets/manifest.json (CC0 textures)
//   tint:    optional color multipliers per surface, e.g. { wall: 0xf2efe8 }
//   size:    [width, height, depth] in meters (indoor shapes)
//   props:   room dressing drawn by js/view/props.js
//   palette: flat colors used until textures finish loading (and on the Low preset fallback)
(function (G) {
  const POV = (G.POV = G.POV || {});

  // ---- moods ------------------------------------------------------------------------
  // light: key/fill colors and strengths. fog: FogExp2 color + density. grade: post-process
  // color grade. particles: kind + base count. exposure: tone-mapping exposure.
  POV.MOODS = {
    golden: {
      sky: 'golden', exposure: 0.87, sun: { color: 0xffc489, intensity: 3.4, elevation: 14, azimuth: 235 },
      hemi: [0xffe2c0, 0x4a3a28, 0.55], fog: [0xd8b88e, 0.009],
      grade: { tint: [1.06, 0.99, 0.9], saturation: 1.06, contrast: 1.06, vignette: 0.38, grain: 0.035, chroma: 0 },
      particles: { kind: 'pollen', count: 220 }, sound: 'wind',
    },
    forest: {
      sky: 'forest', exposure: 0.78, sun: { color: 0xe6edd8, intensity: 1.9, elevation: 32, azimuth: 160 },
      hemi: [0xc8d8c8, 0x2a3020, 0.6], fog: [0x8e9c90, 0.018],
      grade: { tint: [0.95, 1.0, 0.95], saturation: 0.88, contrast: 1.08, vignette: 0.48, grain: 0.05, chroma: 0 },
      particles: { kind: 'mist', count: 60 }, sound: 'wind',
    },
    canyon: {
      sky: 'canyon', exposure: 0.83, sun: { color: 0xfff0dc, intensity: 4.2, elevation: 48, azimuth: 120 },
      hemi: [0xe0e8f0, 0x6a4a30, 0.5], fog: [0xd8c4a8, 0.005],
      grade: { tint: [1.04, 1.0, 0.94], saturation: 1.04, contrast: 1.1, vignette: 0.3, grain: 0.03, chroma: 0 },
      particles: { kind: 'dust', count: 90 }, sound: 'wind',
    },
    river: {
      sky: 'misty', exposure: 0.66, sun: { color: 0xd4e2f4, intensity: 1.6, elevation: 22, azimuth: 200 },
      hemi: [0xb8c8d8, 0x202830, 0.5], fog: [0x8fa4b4, 0.012],
      grade: { tint: [0.92, 0.98, 1.06], saturation: 0.84, contrast: 1.08, vignette: 0.45, grain: 0.045, chroma: 0 },
      particles: { kind: 'spray', count: 160 }, sound: 'water',
    },
    house: {
      sky: 'golden', indoor: true, exposure: 0.83, window: { color: 0xffc489, intensity: 26 },
      hemi: [0xf0d8b8, 0x2a2016, 0.18], fog: [0x2a2016, 0.025],
      grade: { tint: [1.06, 0.99, 0.9], saturation: 0.95, contrast: 1.08, vignette: 0.5, grain: 0.045, chroma: 0 },
      particles: { kind: 'dust', count: 140 }, sound: 'house',
    },
    cellar: {
      sky: 'cave', indoor: true, exposure: 0.92, hemi: [0x40382c, 0x0a0806, 0.04], fog: [0x0b0906, 0.11],
      grade: { tint: [1.04, 0.98, 0.9], saturation: 0.82, contrast: 1.15, vignette: 0.58, grain: 0.06, chroma: 0.0008 },
      particles: { kind: 'dust', count: 120 }, sound: 'drip',
    },
    eerie: {
      sky: 'cave', indoor: true, exposure: 0.92, hemi: [0x2c3a30, 0x050806, 0.035], fog: [0x0e1410, 0.15],
      lampTint: 0xdcecc8,
      grade: { tint: [0.9, 1.03, 0.94], saturation: 0.55, contrast: 1.2, vignette: 0.68, grain: 0.09, chroma: 0.0025 },
      particles: { kind: 'dust', count: 90 }, sound: 'whisper',
    },
    dread: {
      sky: 'cave', indoor: true, exposure: 0.92, hemi: [0x301818, 0x050202, 0.03], fog: [0x0a0404, 0.18],
      lampTint: 0xffd0b0,
      grade: { tint: [1.1, 0.9, 0.88], saturation: 0.5, contrast: 1.26, vignette: 0.76, grain: 0.1, chroma: 0.003 },
      particles: { kind: 'ash', count: 80 }, sound: 'heartbeat',
    },
    sacred: {
      sky: 'cave', indoor: true, exposure: 0.87, hemi: [0x7a6040, 0x1a1208, 0.12], fog: [0x2a2016, 0.04],
      shafts: { color: 0xffd8a0, count: 4 },
      grade: { tint: [1.08, 1.0, 0.88], saturation: 1.0, contrast: 1.06, vignette: 0.42, grain: 0.04, chroma: 0 },
      particles: { kind: 'incense', count: 120 }, sound: 'choir',
    },
    infernal: {
      sky: 'cave', indoor: true, exposure: 0.92, hemi: [0x5a1408, 0x0a0202, 0.12], fog: [0x1c0604, 0.07],
      rim: { color: 0xff3a12, intensity: 18 },
      grade: { tint: [1.16, 0.88, 0.8], saturation: 0.92, contrast: 1.22, vignette: 0.62, grain: 0.08, chroma: 0.002 },
      particles: { kind: 'embers', count: 240 }, sound: 'drone',
    },
    industrial: {
      sky: 'misty', indoor: true, exposure: 0.87, hemi: [0xb8d0e0, 0x101418, 0.22], fog: [0x1a2024, 0.04],
      fluorescent: { color: 0xd8f0ff, intensity: 22 },
      grade: { tint: [0.92, 1.0, 1.06], saturation: 0.78, contrast: 1.1, vignette: 0.45, grain: 0.05, chroma: 0 },
      particles: { kind: 'dust', count: 70 }, sound: 'hum',
    },
    mine: {
      sky: 'cave', indoor: true, exposure: 0.92, hemi: [0x2a2620, 0x040404, 0.03], fog: [0x0a0908, 0.14],
      grade: { tint: [1.0, 0.96, 0.9], saturation: 0.6, contrast: 1.2, vignette: 0.66, grain: 0.08, chroma: 0.0015 },
      particles: { kind: 'coaldust', count: 160 }, sound: 'drip',
    },
    aquatic: {
      sky: 'cave', indoor: true, exposure: 0.87, hemi: [0x4a7080, 0x081014, 0.1], fog: [0x0c1a20, 0.07],
      grade: { tint: [0.9, 1.02, 1.08], saturation: 0.8, contrast: 1.1, vignette: 0.55, grain: 0.05, chroma: 0.001 },
      particles: { kind: 'drips', count: 90 }, sound: 'water',
    },
  };

  // Flat fallback colors (shown until textures load).
  POV.PALETTES = {
    field: { ground: 0x7d8f4e, sky: 0x9fc3dc, wall: 0xece7da, accent: 0x5a4632 },
    forest: { ground: 0x4f6b35, sky: 0x8fb3a6, wall: 0x3b2c1e, accent: 0x2f5a2a },
    canyon: { ground: 0xa4714a, sky: 0xa8c8e0, wall: 0xb5794f, accent: 0x6f4a33 },
    river: { ground: 0x6d5e48, sky: 0x2a3440, wall: 0x4d4438, accent: 0x2b5d78 },
    beach: { ground: 0xc8b07a, sky: 0x2a3440, wall: 0xd9d4c4, accent: 0x2b5d78 },
    house: { floor: 0x7b5a3a, wall: 0xcfc2a2, ceiling: 0x5e4630, accent: 0x9a2f2f },
    attic: { floor: 0x6b5038, wall: 0x7b6248, ceiling: 0x4e3a28, accent: 0x9a8a6a },
    cellar: { floor: 0x4e4a44, wall: 0x6a645b, ceiling: 0x3e3a35, accent: 0x7a6a50 },
    cave: { floor: 0x4f4840, wall: 0x6b6157, ceiling: 0x463f38, accent: 0x8a7d6a },
    maze: { floor: 0x4a4339, wall: 0x5d5448, ceiling: 0x3e382f, accent: 0x6e6253 },
    mine: { floor: 0x2f2b27, wall: 0x3e3833, ceiling: 0x2a2622, accent: 0x6b4a2a },
    temple: { floor: 0x9a917f, wall: 0xb8ae98, ceiling: 0x6e6656, accent: 0xc9a13c },
    marble: { floor: 0xd8d4cc, wall: 0xe8e4dc, ceiling: 0xbdb8ae, accent: 0x8a7fb0 },
    hades: { floor: 0x2b2228, wall: 0x3e2f37, ceiling: 0x1c1519, accent: 0xb33a3a },
    dam: { floor: 0x7d7f80, wall: 0x9ea1a3, ceiling: 0x5f6163, accent: 0xd4b03a },
    reservoir: { floor: 0x5b5446, wall: 0x6d6556, ceiling: 0x433d33, accent: 0x2b5d78 },
    gallery: { floor: 0x7a6248, wall: 0xd8cdb5, ceiling: 0x5e4a36, accent: 0x8f3b3b },
    mirror: { floor: 0x59606a, wall: 0x737b86, ceiling: 0x474d55, accent: 0xb8d6e8 },
    troll: { floor: 0x4a3f36, wall: 0x5e5045, ceiling: 0x3b322b, accent: 0x8a2a1f },
    atlantis: { floor: 0x3d5961, wall: 0x52737c, ceiling: 0x2f474e, accent: 0x9ed6d0 },
    barrow: { ground: 0x5f6b45, sky: 0x6e7d8c, wall: 0x7a7a74, accent: 0x3d3d3a },
  };

  // Shared material sets.
  const M = {
    field: { ground: 'grass' },
    forest: { ground: 'forest_floor' },
    canyon: { ground: 'gravel', wall: 'cliff' },
    river: { ground: 'mud', wall: 'cliff' },
    beach: { ground: 'sand', wall: 'cliff' },
    house: { floor: 'planks', wall: 'plaster', ceiling: 'rough_wood' },
    attic: { floor: 'planks', wall: 'rough_wood', ceiling: 'rough_wood' },
    cellar: { floor: 'cobble', wall: 'stone_wall', ceiling: 'stone_wall' },
    cave: { floor: 'mud', wall: 'cliff', ceiling: 'cliff' },
    maze: { floor: 'gravel', wall: 'cliff', ceiling: 'cliff' },
    mine: { floor: 'dark_rock', wall: 'dark_rock', ceiling: 'dark_rock' },
    temple: { floor: 'marble', wall: 'stone_wall', ceiling: 'stone_wall' },
    marble: { floor: 'marble', wall: 'marble', ceiling: 'marble' },
    hades: { floor: 'dark_rock', wall: 'dark_rock', ceiling: 'dark_rock' },
    dam: { floor: 'concrete', wall: 'concrete', ceiling: 'concrete' },
    gallery: { floor: 'planks', wall: 'plaster', ceiling: 'rough_wood' },
    sandcave: { floor: 'sand', wall: 'cliff', ceiling: 'cliff' },
  };
  POV.MATSETS = M;

  // Keyword fallbacks (checked in order) for anything not listed below.
  POV.DEFAULTS = [
    [/house|barrow/i, { shape: 'outdoor', palette: 'field', mats: M.field, mood: 'golden' }],
    [/forest|clearing|tree/i, { shape: 'outdoor', palette: 'forest', mats: M.forest, mood: 'forest', props: [{ type: 'trees', n: 26 }] }],
    [/canyon|ledge|rainbow|falls/i, { shape: 'outdoor', palette: 'canyon', mats: M.canyon, mood: 'canyon', props: [{ type: 'cliffs' }] }],
    [/river|shore|beach/i, { shape: 'river', palette: 'river', mats: M.river, mood: 'river' }],
    [/maze|dead end/i, { shape: 'cave', palette: 'maze', mats: M.maze, mood: 'eerie', size: [4, 3, 4], props: [{ type: 'rubble', n: 5 }] }],
    [/coal|mine|shaft|ladder|gas|smelly|slide|bat|squeaky|timber|drafty|machine/i, { shape: 'cave', palette: 'mine', mats: M.mine, mood: 'mine', size: [6, 3.2, 6], props: [{ type: 'beams' }] }],
    [/temple|altar|egyptian|torch|dome|engraving/i, { shape: 'room', palette: 'temple', mats: M.temple, mood: 'sacred', size: [9, 6, 9], props: [{ type: 'pillars', n: 4 }] }],
    [/hades|dead/i, { shape: 'cave', palette: 'hades', mats: M.hades, mood: 'infernal', size: [10, 5, 10] }],
    [/reservoir|stream/i, { shape: 'cave', palette: 'reservoir', mats: M.cave, mood: 'aquatic', size: [12, 5, 10] }],
    [/./, { shape: 'cave', palette: 'cave', mats: M.cave, mood: 'cellar', size: [7, 3.5, 7], props: [{ type: 'rubble', n: 4 }] }],
  ];

  POV.ROOMS = {
    // ---- Above ground: golden hour around the house, misty woods ---------------------------
    'West of House': { shape: 'outdoor', palette: 'field', mats: M.field, mood: 'golden', props: [{ type: 'house', side: 'e', door: 'boarded' }, { type: 'trees', n: 12, side: 'w' }, { type: 'grass' }] },
    'North of House': { shape: 'outdoor', palette: 'field', mats: M.field, mood: 'golden', props: [{ type: 'house', side: 's' }, { type: 'trees', n: 14, side: 'n' }, { type: 'grass' }] },
    'South of House': { shape: 'outdoor', palette: 'field', mats: M.field, mood: 'golden', props: [{ type: 'house', side: 'n' }, { type: 'trees', n: 10, side: 's' }, { type: 'grass' }] },
    'Behind House': { shape: 'outdoor', palette: 'field', mats: M.field, mood: 'golden', dirMap: { in: 'w' }, props: [{ type: 'house', side: 'w', window: 'kitchen window' }, { type: 'trees', n: 12, side: 'e' }, { type: 'grass' }] },
    'Stone Barrow': { shape: 'outdoor', palette: 'barrow', mats: M.field, mood: 'eerie', outdoorEerie: true, props: [{ type: 'barrow', side: 'w' }, { type: 'grass' }] },
    'Forest Path': { shape: 'outdoor', palette: 'forest', mats: M.forest, mood: 'forest', props: [{ type: 'trees', n: 22 }, { type: 'bigtree', at: [3, -2] }, { type: 'path' }] },
    'Up a Tree': { shape: 'outdoor', palette: 'forest', mats: M.forest, mood: 'forest', eye: 6, props: [{ type: 'branches' }, { type: 'trees', n: 20 }] },
    'Clearing': { shape: 'outdoor', palette: 'forest', mats: M.forest, mood: 'golden', props: [{ type: 'trees', n: 18 }, { type: 'leaves' }, { type: 'grass' }] },
    'Forest': { shape: 'outdoor', palette: 'forest', mats: M.forest, mood: 'forest', props: [{ type: 'trees', n: 34 }] },

    // ---- The house: warm, dusty, sunbeams through the windows --------------------------------
    'Kitchen': { shape: 'room', palette: 'house', mats: M.house, mood: 'house', size: [7, 3, 6], dirMap: { out: 'e' }, windows: { e: 'kitchen window' }, props: [{ type: 'table', at: [0, 0] }, { type: 'chimney', side: 'n' }, { type: 'stairs', dir: 'u', side: 'n', x: 2.6 }, { type: 'sunbeam', side: 'e' }] },
    'Living Room': { shape: 'room', palette: 'house', mats: M.house, mood: 'house', size: [9, 3, 8], props: [{ type: 'rug', at: [0, 0.5] }, { type: 'woodendoor', side: 'w' }, { type: 'fireplace', side: 'n' }, { type: 'sofa', side: 's' }, { type: 'sunbeam', side: 'e' }] },
    'Attic': { shape: 'room', palette: 'attic', mats: M.attic, mood: 'cellar', size: [6, 2.2, 5], props: [{ type: 'rafters' }, { type: 'cobwebs' }] },

    // ---- Cellar level ------------------------------------------------------------------------------
    'Cellar': { shape: 'room', palette: 'cellar', mats: M.cellar, mood: 'cellar', size: [7, 3, 7], props: [{ type: 'ramp', side: 'w' }, { type: 'stairs', dir: 'u', side: 'n', x: 0 }, { type: 'cobwebs' }] },
    'East of Chasm': { shape: 'cave', palette: 'cave', mats: M.cave, mood: 'cellar', size: [6, 4, 6], props: [{ type: 'chasm', side: 's' }] },
    'Gallery': { shape: 'room', palette: 'gallery', mats: M.gallery, mood: 'house', size: [9, 4, 7], props: [{ type: 'frames', n: 6 }] },
    'Studio': { shape: 'room', palette: 'gallery', mats: M.gallery, mood: 'eerie', size: [7, 3.2, 6], props: [{ type: 'paintspots', n: 14 }, { type: 'chimney', side: 'n' }, { type: 'cobwebs' }] },
    'The Troll Room': { shape: 'cave', palette: 'troll', mats: M.cave, mood: 'dread', size: [8, 4, 8], villain: { troll: [0.4, -2.6] }, props: [{ type: 'scratches' }, { type: 'bloodstains' }, { type: 'bones', n: 5 }] },
    'East-West Passage': { shape: 'cave', palette: 'cave', mats: M.cave, mood: 'cellar', size: [4, 3.5, 10] },
    'Round Room': { shape: 'round', palette: 'cave', mats: M.cave, mood: 'cellar', size: [10, 5, 10] },
    'Loud Room': { shape: 'room', palette: 'cave', mats: M.cave, mood: 'aquatic', size: [9, 12, 9], props: [{ type: 'ripples' }] },
    'Deep Canyon': { shape: 'cave', palette: 'cave', mats: M.cave, mood: 'aquatic', size: [8, 6, 6], props: [{ type: 'chasm', side: 'n' }] },
    'Damp Cave': { shape: 'cave', palette: 'reservoir', mats: M.cave, mood: 'aquatic', size: [6, 3, 6], props: [{ type: 'drips' }] },
    'Chasm': { shape: 'cave', palette: 'cave', mats: M.cave, mood: 'cellar', size: [8, 5, 6], props: [{ type: 'chasm', side: 'n' }] },
    'North-South Passage': { shape: 'cave', palette: 'cave', mats: M.cave, mood: 'cellar', size: [4, 3.5, 10] },
    'Mirror Room': { shape: 'room', palette: 'mirror', mats: M.cellar, mood: 'eerie', size: [8, 4, 7], props: [{ type: 'bigmirror', side: 's' }] },
    'Cold Passage': { shape: 'cave', palette: 'mirror', mats: M.cave, mood: 'eerie', size: [4, 3, 9] },
    'Narrow Passage': { shape: 'cave', palette: 'cave', mats: M.cave, mood: 'cellar', size: [3, 2.6, 9] },
    'Winding Passage': { shape: 'cave', palette: 'cave', mats: M.cave, mood: 'cellar', size: [3.5, 2.8, 8] },
    'Twisting Passage': { shape: 'cave', palette: 'cave', mats: M.cave, mood: 'eerie', size: [3.5, 2.8, 8] },
    'Cave': { shape: 'cave', palette: 'cave', mats: M.cave, mood: 'eerie', size: [6, 3.2, 6] },
    'Atlantis Room': { shape: 'room', palette: 'atlantis', mats: M.temple, mood: 'aquatic', size: [10, 6, 10], props: [{ type: 'pillars', n: 4 }, { type: 'puddles' }] },
    'Cyclops Room': { shape: 'cave', palette: 'troll', mats: M.cave, mood: 'dread', size: [9, 5, 9], villain: { cyclops: [0.4, -3.4] }, props: [{ type: 'stairs', dir: 'u', side: 'n', x: -2.5 }, { type: 'bones', n: 9 }, { type: 'bloodstains' }] },
    'Strange Passage': { shape: 'cave', palette: 'cave', mats: M.cave, mood: 'eerie', size: [4, 3, 10] },
    'Treasure Room': { shape: 'cave', palette: 'troll', mats: M.cave, mood: 'dread', size: [8, 3.5, 8], villain: { thief: [-1.7, -2.3] }, props: [{ type: 'treasurepile' }, { type: 'cobwebs' }] },
    'Grating Room': { shape: 'cave', palette: 'maze', mats: M.maze, mood: 'eerie', size: [5, 3.5, 5], props: [{ type: 'skylight' }] },
    'Maze': { shape: 'cave', palette: 'maze', mats: M.maze, mood: 'eerie', size: [6.5, 3.4, 6.5], props: [{ type: 'rubble', n: 5 }, { type: 'bones', n: 2 }] },
    'Dead End': { shape: 'cave', palette: 'maze', mats: M.maze, mood: 'eerie', size: [5, 3, 5], props: [{ type: 'rubble', n: 6 }] },

    // ---- Dam and reservoir: concrete, cold light, water everywhere ---------------------------
    'Dam': { shape: 'outdoor', palette: 'canyon', mats: { ground: 'concrete' }, mood: 'river', props: [{ type: 'damwall', side: 's' }, { type: 'controlpanel', at: [2, -2] }, { type: 'water', side: 'n' }] },
    'Dam Base': { shape: 'outdoor', palette: 'canyon', mats: { ground: 'mud' }, mood: 'river', props: [{ type: 'damface', side: 'n' }, { type: 'water', side: 's' }] },
    'Dam Lobby': { shape: 'room', palette: 'dam', mats: M.dam, mood: 'industrial', size: [8, 3.2, 7], props: [{ type: 'desk', at: [0, -1.5] }] },
    'Maintenance Room': { shape: 'room', palette: 'dam', mats: M.dam, mood: 'industrial', size: [9, 3.2, 8], props: [{ type: 'buttons', side: 'n' }, { type: 'toolchests', side: 'e' }, { type: 'pipe', side: 'w' }] },
    'Reservoir South': { shape: 'cave', palette: 'reservoir', mats: M.cave, mood: 'aquatic', size: [12, 5, 8], props: [{ type: 'lake', side: 'n', key: 'reservoir' }] },
    'Reservoir North': { shape: 'cave', palette: 'reservoir', mats: M.cave, mood: 'aquatic', size: [12, 5, 8], props: [{ type: 'lake', side: 's', key: 'reservoir' }] },
    'Reservoir': { shape: 'river', palette: 'reservoir', mats: { ground: 'mud', wall: 'rock' }, mood: 'aquatic', props: [{ type: 'lake', key: 'reservoir' }] },
    'Stream View': { shape: 'cave', palette: 'reservoir', mats: M.cave, mood: 'aquatic', size: [6, 4, 6], props: [{ type: 'stream', side: 'w' }] },
    'Stream': { shape: 'river', palette: 'reservoir', mats: { ground: 'mud', wall: 'rock' }, mood: 'aquatic' },

    // ---- River and canyon ---------------------------------------------------------------------------
    'Frigid River': { shape: 'river', palette: 'river', mats: M.river, mood: 'river', props: [{ type: 'cliffwalls' }] },
    'White Cliffs Beach': { shape: 'river', palette: 'beach', mats: M.beach, mood: 'river', props: [{ type: 'whitecliffs', side: 'w' }] },
    'Sandy Beach': { shape: 'river', palette: 'beach', mats: M.beach, mood: 'river' },
    'Sandy Cave': { shape: 'cave', palette: 'cave', mats: M.sandcave, mood: 'cellar', size: [6, 3, 6], props: [{ type: 'sand' }] },
    'Shore': { shape: 'river', palette: 'beach', mats: M.beach, mood: 'river' },
    'Aragain Falls': { shape: 'outdoor', palette: 'canyon', mats: M.canyon, mood: 'canyon', props: [{ type: 'cliffs' }, { type: 'falls', side: 'e' }, { type: 'rainbow', side: 'w' }] },
    'On the Rainbow': { shape: 'outdoor', palette: 'canyon', mats: M.canyon, mood: 'canyon', eye: 8, props: [{ type: 'rainbowdeck' }, { type: 'falls', side: 'n' }] },
    'End of Rainbow': { shape: 'outdoor', palette: 'canyon', mats: M.canyon, mood: 'canyon', props: [{ type: 'cliffs' }, { type: 'rainbow', side: 'ne' }] },
    'Canyon Bottom': { shape: 'outdoor', palette: 'canyon', mats: M.canyon, mood: 'canyon', props: [{ type: 'cliffs', high: true }] },
    'Rocky Ledge': { shape: 'outdoor', palette: 'canyon', mats: M.canyon, mood: 'canyon', eye: 10, props: [{ type: 'cliffs' }] },
    'Canyon View': { shape: 'outdoor', palette: 'canyon', mats: M.canyon, mood: 'golden', eye: 14, props: [{ type: 'cliffs' }, { type: 'trees', n: 10, side: 'w' }] },

    // ---- Temple (sacred) and Hades (infernal) ----------------------------------------------------------
    'Dome Room': { shape: 'round', palette: 'marble', mats: M.marble, mood: 'sacred', size: [11, 9, 11], props: [{ type: 'railing' }, { type: 'pit' }] },
    'Torch Room': { shape: 'round', palette: 'marble', mats: M.marble, mood: 'sacred', size: [8, 12, 8], props: [{ type: 'pedestal', at: [0, 0] }] },
    'Temple': { shape: 'room', palette: 'temple', mats: M.temple, mood: 'sacred', size: [12, 7, 10], props: [{ type: 'pillars', n: 6 }, { type: 'inscription', side: 'n' }, { type: 'candlesmoke' }] },
    'Altar': { shape: 'room', palette: 'temple', mats: M.temple, mood: 'sacred', size: [9, 6, 8], props: [{ type: 'altar', at: [0, -2] }, { type: 'pillars', n: 4 }, { type: 'candlesmoke' }] },
    'Egyptian Room': { shape: 'room', palette: 'temple', mats: { floor: 'stone_wall', wall: 'stone_wall', ceiling: 'stone_wall' }, mood: 'eerie', size: [8, 4, 8], props: [{ type: 'hieroglyphs' }] },
    'Engravings Cave': { shape: 'cave', palette: 'temple', mats: M.cave, mood: 'eerie', size: [6, 3, 6], props: [{ type: 'engravings' }] },
    'Entrance to Hades': { shape: 'cave', palette: 'hades', mats: M.hades, mood: 'infernal', size: [10, 6, 10], props: [{ type: 'gate', side: 's' }] },
    'Land of the Dead': { shape: 'cave', palette: 'hades', mats: M.hades, mood: 'infernal', size: [14, 7, 14], props: [{ type: 'bones', n: 14 }, { type: 'skulls', n: 8 }] },

    // ---- Coal mine: black rock, coal dust, dripping water ------------------------------------------------
    'Mine Entrance': { shape: 'cave', palette: 'mine', mats: M.mine, mood: 'mine', size: [6, 3.2, 6], props: [{ type: 'beams' }] },
    'Coal Mine': { shape: 'cave', palette: 'mine', mats: M.mine, mood: 'mine', size: [5, 3, 5], props: [{ type: 'beams' }, { type: 'rubble', n: 6 }] },
    'Shaft Room': { shape: 'cave', palette: 'mine', mats: M.mine, mood: 'mine', size: [7, 4, 7], props: [{ type: 'shaft', at: [0, -1.5] }, { type: 'beams' }] },
    'Gas Room': { shape: 'cave', palette: 'mine', mats: M.mine, mood: 'eerie', size: [6, 3, 6], props: [{ type: 'gas' }] },
    'Smelly Room': { shape: 'cave', palette: 'mine', mats: M.mine, mood: 'eerie', size: [6, 3, 6], props: [{ type: 'gas' }] },
    'Ladder Top': { shape: 'shaft', palette: 'mine', mats: M.mine, mood: 'mine', size: [4, 6, 4], props: [{ type: 'ladder' }] },
    'Ladder Bottom': { shape: 'shaft', palette: 'mine', mats: M.mine, mood: 'mine', size: [5, 6, 5], props: [{ type: 'ladder' }] },
    'Timber Room': { shape: 'cave', palette: 'mine', mats: M.mine, mood: 'mine', size: [6, 3, 7], props: [{ type: 'timbers' }] },
    'Drafty Room': { shape: 'cave', palette: 'mine', mats: M.mine, mood: 'mine', size: [5, 3, 5], props: [{ type: 'shaft', at: [0, 0] }] },
    'Machine Room': { shape: 'room', palette: 'mine', mats: M.mine, mood: 'industrial', size: [7, 3.5, 7], props: [{ type: 'beams' }] },
    'Bat Room': { shape: 'cave', palette: 'mine', mats: M.mine, mood: 'dread', size: [7, 4, 7], props: [{ type: 'guano' }, { type: 'bones', n: 3 }] },
    'Squeaky Room': { shape: 'cave', palette: 'mine', mats: M.mine, mood: 'eerie', size: [6, 3, 6] },
    'Slide Room': { shape: 'cave', palette: 'mine', mats: M.mine, mood: 'mine', size: [6, 3.5, 6], props: [{ type: 'ramp', side: 'e' }] },
  };
})(globalThis);

// ---- CC0 models placed in each room (see renderer.placeModels for the entry format) -------------
(function (G) {
  const POV = G.POV;
  const outdoorScatter = (extra = []) => [
    { m: ['mossy_rocks_a', 'mossy_rocks_b'], scatter: 6, inner: 4, outer: 18, h: [0.4, 1.1], sink: 0.15 },
    { m: ['fern', 'shrub'], scatter: 10, inner: 3, outer: 16, h: [0.4, 1.0] },
    { m: 'grass_tuft', scatter: 12, inner: 2.5, outer: 12, h: [0.25, 0.45] },
    ...extra,
  ];
  const forestFloor = [
    { m: ['stump', 'dead_trunk'], scatter: 3, inner: 5, outer: 14, h: [0.5, 1.0] },
    { m: 'branches', scatter: 5, inner: 2.5, outer: 10, h: [0.15, 0.3] },
  ];
  const caveFloor = (n = 4) => [{ m: ['mossy_rocks_a', 'mossy_rocks_b', 'boulder'], scatter: n, h: [0.3, 0.8], sink: 0.2 }];
  const mineGear = [
    { m: 'cage_light', at: [0, 0], hang: true, light: { color: 0xffb060, intensity: 5, distance: 7, at: 0.2 } },
    { m: ['crate', 'barrel', 'bucket'], scatter: 3, h: [0.5, 0.9] },
  ];

  const M = {
    'West of House': outdoorScatter([{ m: 'boulder', at: [-5, -4], h: 1.3, sink: 0.2 }]),
    'North of House': outdoorScatter(),
    'South of House': outdoorScatter(),
    'Behind House': outdoorScatter([{ m: 'barrel', at: [-4.2, 3.5], h: 0.9 }, { m: 'bucket', at: [-3.4, 4.1], h: 0.35 }]),
    'Stone Barrow': outdoorScatter([{ m: 'statue', at: [3.5, -5], h: 2.1, rot: 200 }]),
    'Forest Path': outdoorScatter(forestFloor),
    'Forest': outdoorScatter(forestFloor),
    'Clearing': outdoorScatter([...forestFloor, { m: 'fire_pit', at: [2.5, 3], h: 0.4 }]),
    'Up a Tree': [],
    'Kitchen': [
      { m: 'chair', at: [-0.9, 0.9], h: 0.95, rot: 20 }, { m: 'chair', at: [0.9, -0.9], h: 0.95, rot: 200 },
      { m: 'commode', side: 'w', at: [0, -1.2], h: 0.9 }, { m: 'oil_lamp', at: [-2.9, -1.2], y: 0.9, h: 0.35 },
      { m: 'barrel', at: [2.6, 2.0], h: 0.9 }, { m: 'bucket', at: [2.0, 2.4], h: 0.35 }, { m: 'crate', at: [-2.7, 2.2], h: 0.55 },
    ],
    'Living Room': [
      { m: 'chandelier', at: [0, 0.4], hang: true, h: 0.9, light: { color: 0xffd8a0, intensity: 7, distance: 10, at: 0.3 } },
      { m: 'bookshelf', side: 'w', at: [0, 2.3], h: 2.2 }, { m: 'cabinet', side: 'w', at: [0, -2.4], h: 1.9 },
      { m: 'commode', side: 'e', at: [0, -2.6], h: 0.9 }, { m: 'oil_lamp', at: [3.9, -2.6], y: 0.9, h: 0.38 },
      { m: 'frame', side: 'n', at: [-2.4, 0], y: 1.5, h: 0.6 }, { m: 'frame', side: 'n', at: [2.4, 0], y: 1.5, h: 0.6 },
      { m: 'chair', at: [-2.2, 1.6], h: 1.0, rot: 140 },
    ],
    'Attic': [{ m: ['crate', 'barrel', 'bucket', 'chest'], scatter: 6, h: [0.4, 0.8] }],
    'Cellar': [{ m: ['barrel', 'crate'], scatter: 5, h: [0.6, 0.95] }, { m: 'bucket', at: [2.4, 2.5], h: 0.35 }],
    'Gallery': [
      { m: 'frame', side: 'n', at: [-2.8, 0], y: 1.4, h: 0.9 }, { m: 'frame', side: 'n', at: [2.8, 0], y: 1.4, h: 0.9 },
      { m: 'frame', side: 'e', at: [0, -1.5], y: 1.4, h: 0.9 }, { m: 'frame', side: 'w', at: [0, 1.5], y: 1.4, h: 0.9 },
      { m: 'chandelier', at: [0, 0], hang: true, h: 0.8, light: { color: 0xffd8a0, intensity: 5, distance: 9, at: 0.3 } },
    ],
    'Studio': [{ m: ['crate', 'bucket', 'frame'], scatter: 4, h: [0.4, 0.7] }, { m: 'chair', at: [1.5, 1.2], h: 0.95, rot: 70 }],
    'The Troll Room': [...caveFloor(3), { m: 'branches', scatter: 3, h: [0.15, 0.3] }],
    'Cyclops Room': [...caveFloor(4), { m: ['crate', 'barrel'], scatter: 2, h: [0.6, 0.9], seed: 77 }],
    'Treasure Room': [{ m: 'chest', at: [1.8, -2.4], h: 0.7, rot: -20 }, { m: ['crate', 'barrel', 'bucket'], scatter: 4, h: [0.4, 0.8] }, ...caveFloor(2)],
    'Temple': [
      { m: 'statue', side: 'w', at: [0, -2.5], h: 3.2 }, { m: 'statue', side: 'w', at: [0, 2.5], h: 3.2 },
      { m: 'oil_lamp', at: [-3, -3.8], h: 0.5, light: { color: 0xffb060, intensity: 4, distance: 6 } },
      { m: 'oil_lamp', at: [3, -3.8], h: 0.5, light: { color: 0xffb060, intensity: 4, distance: 6 } },
    ],
    'Altar': [{ m: 'statue', side: 'n', at: [-3, 0], h: 3 }, { m: 'statue', side: 'n', at: [3, 0], h: 3 }],
    'Egyptian Room': [{ m: 'statue', side: 'w', at: [0, 0], h: 2.6 }, { m: ['crate', 'chest'], scatter: 2, h: [0.5, 0.7] }],
    'Entrance to Hades': [
      { m: 'iron_gate', side: 's', at: [0, 0], h: 4.6 },
      { m: 'fire_pit', at: [-3, -2], h: 0.5, light: { color: 0xff5a1a, intensity: 9, distance: 9, at: 0.6 } },
      ...caveFloor(3),
    ],
    'Land of the Dead': [{ m: 'fire_pit', at: [0, -4], h: 0.5, light: { color: 0xff4a12, intensity: 10, distance: 12, at: 0.6 } }, ...caveFloor(5)],
    'Dam Lobby': [
      { m: 'fluorescent', at: [-2, 0], hang: true, h: 0.2 }, { m: 'fluorescent', at: [2, 0], hang: true, h: 0.2 },
      { m: 'commode', side: 'w', at: [0, 1], h: 0.9 }, { m: 'chair', at: [1, -0.6], h: 0.95, rot: 180 },
    ],
    'Maintenance Room': [
      { m: 'fluorescent', at: [-2.2, 0], hang: true, h: 0.2 }, { m: 'fluorescent', at: [2.2, 0], hang: true, h: 0.2 },
      { m: 'tool_chest', side: 'e', at: [0, 2.2], h: 1.1 }, { m: 'tool_chest', side: 'e', at: [0, -2.2], h: 1.1 },
      { m: ['barrel', 'crate'], scatter: 3, h: [0.6, 0.9] },
    ],
    'Dam': [{ m: 'boulder', at: [-8, 6], h: 1.6, sink: 0.2 }],
    'Dam Base': [{ m: ['boulder', 'mossy_rocks_a'], scatter: 6, inner: 4, outer: 14, h: [0.6, 1.6], sink: 0.2 }],
    'Canyon Bottom': [{ m: ['cliff_rock', 'boulder'], scatter: 6, inner: 6, outer: 20, h: [1.5, 6], sink: 0.15 }],
    'Canyon View': [{ m: ['boulder', 'mossy_rocks_b'], scatter: 5, inner: 4, outer: 14, h: [0.6, 1.4], sink: 0.2 }],
    'Rocky Ledge': [{ m: ['cliff_rock', 'boulder'], scatter: 5, inner: 4, outer: 16, h: [1, 4], sink: 0.2 }],
    'End of Rainbow': [{ m: ['boulder', 'mossy_rocks_a'], scatter: 6, inner: 4, outer: 16, h: [0.6, 1.8], sink: 0.2 }],
    'Aragain Falls': [{ m: ['boulder', 'mossy_rocks_b'], scatter: 6, inner: 4, outer: 16, h: [0.6, 1.8], sink: 0.2 }],
    'Frigid River': [{ m: ['boulder', 'mossy_rocks_a', 'mossy_rocks_b'], scatter: 8, inner: 7, outer: 15, h: [0.8, 2.2], sink: 0.3 }],
    'Sandy Beach': [{ m: ['mossy_rocks_a', 'branches'], scatter: 6, inner: 4, outer: 12, h: [0.3, 0.9] }],
    'White Cliffs Beach': [{ m: ['boulder', 'mossy_rocks_b'], scatter: 6, inner: 4, outer: 12, h: [0.5, 1.4], sink: 0.2 }],
    'Shore': [{ m: ['boulder', 'mossy_rocks_a'], scatter: 6, inner: 4, outer: 12, h: [0.5, 1.4], sink: 0.2 }],
    'Mine Entrance': mineGear, 'Coal Mine': [mineGear[0], ...caveFloor(3)], 'Shaft Room': mineGear, 'Timber Room': mineGear,
    'Drafty Room': [], 'Machine Room': [mineGear[0], { m: 'tool_chest', side: 'w', at: [0, 1.5], h: 1.0 }], 'Ladder Bottom': [mineGear[0]], 'Ladder Top': [mineGear[0]],
    'Gas Room': caveFloor(3), 'Smelly Room': caveFloor(2), 'Bat Room': caveFloor(3), 'Squeaky Room': caveFloor(2), 'Slide Room': caveFloor(2),
    'Maze': caveFloor(2), 'Dead End': caveFloor(3), 'Grating Room': caveFloor(2), 'Round Room': caveFloor(3), 'Loud Room': caveFloor(4),
    'East of Chasm': caveFloor(3), 'Chasm': caveFloor(3), 'Deep Canyon': caveFloor(3), 'Damp Cave': caveFloor(3),
    'East-West Passage': caveFloor(2), 'North-South Passage': caveFloor(2), 'Strange Passage': caveFloor(2), 'Cold Passage': caveFloor(2),
    'Narrow Passage': caveFloor(1), 'Winding Passage': caveFloor(2), 'Twisting Passage': caveFloor(2), 'Cave': caveFloor(3),
    'Engravings Cave': caveFloor(2), 'Sandy Cave': caveFloor(2), 'Reservoir South': caveFloor(4), 'Reservoir North': caveFloor(4),
    'Stream View': caveFloor(3), 'Atlantis Room': [{ m: 'statue', side: 'n', at: [0, 0], h: 3.2, tint: 0x9ac8c0 }, ...caveFloor(2)],
  };
  for (const [name, models] of Object.entries(M)) {
    POV.ROOMS[name] = POV.ROOMS[name] || {};
    POV.ROOMS[name].models = models;
  }
  // Rooms built from cut stone rather than raw rock keep flat walls.
  for (const n of ['Mirror Room', 'Machine Room', 'Dam Lobby', 'Maintenance Room']) if (POV.ROOMS[n]) POV.ROOMS[n].rockWalls = false;
  // Coal-black rock faces in the mine; sickly green-gray in the eerie caves.
  for (const n of ['Mine Entrance', 'Coal Mine', 'Shaft Room', 'Gas Room', 'Smelly Room', 'Timber Room', 'Drafty Room', 'Bat Room', 'Squeaky Room', 'Slide Room', 'Ladder Top', 'Ladder Bottom']) {
    if (POV.ROOMS[n]) POV.ROOMS[n].rockTint = 0x504a44;
  }
  for (const n of ['Entrance to Hades', 'Land of the Dead']) if (POV.ROOMS[n]) POV.ROOMS[n].rockTint = 0x6a4848;
})(globalThis);
