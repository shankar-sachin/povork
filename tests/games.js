#!/usr/bin/env node
// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Sachin Shankar. Part of POVork; see LICENSE and NOTICE.
//
// Boots each game in js/data/games.js and checks the world reader's numbers against the running
// game: the start room, the player, "lit" in light and in darkness, verbose mode, and a few moves.
// Usage: node tests/games.js
'use strict';
const fs = require('fs');
const path = require('path');
const ZMachine = require('../js/zmachine.js');
const World = require('../js/world.js');
const GAMES = require('../js/data/games.js');

// [start room, moves to make, room you should end in, a room that is dark without a light]
const CHECKS = {
  zork1: ['West of House', ['north', 'east', 'open window', 'in'], 'Kitchen', null],
  zork2: ['Inside the Barrow', ['take sword', 'take lamp', 'south', 'south'], 'Foot Bridge', null],
  zork3: ['Endless Stair', ['south'], 'Junction', 'Junction'],
};
let failed = 0;
const ok = (cond, msg) => { console.log(`${cond ? 'ok  ' : 'FAIL'} ${msg}`); if (!cond) failed++; };
for (const [id, g] of Object.entries(GAMES)) {
  const [start, moves, end, dark] = CHECKS[id];
  const story = fs.readFileSync(path.join(__dirname, '..', 'story', `${id}.z3`));
  const zm = new ZMachine(story, { seed: 1 });
  zm.run();
  zm.takeOutput();
  const w = new World(zm, g);
  ok(story.readUInt16BE(2) === g.release, `${id}: release ${g.release}`);
  ok(w.names[w.here()] === start, `${id}: starts in ${start}`);
  ok(w.player && w.names[w.player] === 'cretin', `${id}: found the player`);
  ok(w.snapshot().lit, `${id}: the start room reads as lit`);
  zm.input('verbose'); zm.run(); zm.takeOutput();
  ok(zm.global(w.GL.VERBOSE) === 1, `${id}: verbose flag at global ${w.GL.VERBOSE}`);
  for (const m of moves) { zm.input(m); zm.run(); zm.takeOutput(); }
  const s = w.snapshot();
  ok(s.roomName === end, `${id}: after ${moves.join(', ')} you are in ${end} (got ${s.roomName})`);
  if (dark) ok(!s.lit, `${id}: ${dark} reads as dark without a light`);
  ok(Object.keys(w.graph()).length === w.rooms.length && w.rooms.length > 80, `${id}: ${w.rooms.length} rooms in the map`);
}
console.log(failed ? `${failed} check(s) failed` : 'PASS');
process.exit(failed ? 1 : 0);
