// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Sachin Shankar. Part of POVork; see LICENSE and NOTICE.
//
// The games Inkwell can play. Each entry names its story file and the numbers the world reader
// needs: which attribute means "invisible", which global holds "lit", and so on. Infocom's
// compiler numbered these per game, so they differ. Zork I's were recovered from its story file;
// Zork II's and III's come from the assembler sources Microsoft released with the story files
// (zork2dat.zap, zork3dat.zap) and were checked against the running games.
(function (G) {
  'use strict';
  const GAMES = {
    zork1: {
      id: 'zork1',
      title: 'Zork I',
      subtitle: 'The Great Underground Empire',
      year: 1980,
      story: 'story/zork1.z3.js',
      release: 119,
      maxScore: 350,
      blurb: 'A white house, a mailbox, a trap door under the rug, and below it a dark world of trolls, thieves and treasure. The one that started it all.',
      modes: ['Text', '3D', 'Map', 'Roleplay'],
      status: 'Complete',
      rooms3d: true, // hand-designed 3D rooms, creatures and items
      attrs: {}, // Zork I uses the world reader's built-in numbers
      globals: {},
      globalProp: null, // found at run time from West of House and the white house
    },
    zork2: {
      id: 'zork2',
      title: 'Zork II',
      subtitle: 'The Wizard of Frobozz',
      year: 1981,
      story: 'story/zork2.z3.js',
      release: 63,
      maxScore: 400,
      blurb: 'Deeper underground: a carousel room, a dragon, a princess, a bank you have to rob, and a wizard who will not stop casting spells on you.',
      modes: ['Text', '3D', 'Map'],
      status: 'Early',
      rooms3d: false,
      attrs: { TOUCH: 2, TRANS: 7, SURFACE: 8, INVISIBLE: 9, OPEN: 11, NDESC: 14, READ: 16, TAKE: 17, CONT: 18, ON: 19, FOOD: 20, DOOR: 22, VEH: 27, WEAPON: 29, ACTOR: 30, LIGHT: 31 },
      globals: { HERE: 0, SCORE: 1, MOVES: 2, VERBOSE: 9, LIT: 52 },
      globalProp: 12,
      // objects drawn with a Zork I model of the same kind of thing
      items: {
        lamp: 'brass lantern', 'elvish sword': 'sword', 'broken brass lantern': 'broken lantern',
        'blue book': 'black book', 'green book': 'black book', 'purple book': 'black book', 'white book': 'black book',
        newspaper: 'leaflet', card: 'leaflet', 'bank brochure': 'leaflet', 'green piece of paper': 'leaflet',
        'black string': 'rope', 'stoppered glass flask filled with liquid': 'glass bottle', 'Frobozz Magic Grue Repellent': 'glass bottle',
        'priceless zorkmid': 'zorkmid', 'rotten wooden chest': 'trunk of jewels', 'golden dragon statuette': 'jade figurine',
        'red crystal sphere': 'beautiful brass bauble', 'blue crystal sphere': 'beautiful brass bauble', 'black crystal sphere': 'beautiful brass bauble', 'clear crystal sphere': 'beautiful brass bauble',
      },
    },
    zork3: {
      id: 'zork3',
      title: 'Zork III',
      subtitle: 'The Dungeon Master',
      year: 1982,
      story: 'story/zork3.z3.js',
      release: 25,
      maxScore: 7,
      blurb: 'The final test. An endless stair, a royal museum, a sea you cannot cross, and a mysterious old man who knows more than he says.',
      modes: ['Text', '3D', 'Map'],
      status: 'Early',
      rooms3d: false,
      attrs: { TRANS: 6, SURFACE: 8, TOUCH: 9, INVISIBLE: 10, OPEN: 11, NDESC: 14, READ: 16, TAKE: 17, CONT: 18, ON: 19, FOOD: 20, DOOR: 22, VEH: 27, WEAPON: 29, ACTOR: 30, LIGHT: 31 },
      globals: { HERE: 0, SCORE: 1, MOVES: 2, VERBOSE: 11, LIT: 62 },
      globalProp: 10,
      items: {
        lamp: 'brass lantern', 'very ancient book': 'black book', chest: 'trunk of jewels', 'piece of waybread': 'lunch',
        vial: 'glass bottle', 'Frobozz Magic Grue Repellent': 'glass bottle', 'jewelled knife': 'nasty knife',
        'pile of assorted valuables': 'pot of gold', 'golden amulet': 'beautiful brass bauble', 'warning note': 'leaflet',
      },
    },
  };
  const POV = (G.POV = G.POV || {});
  POV.GAMES = GAMES;
  if (typeof module !== 'undefined' && module.exports) module.exports = GAMES;
})(typeof globalThis !== 'undefined' ? globalThis : this);
