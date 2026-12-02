#!/usr/bin/env node
// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Sachin Shankar. Part of POVork; see LICENSE and NOTICE.
// Scripted playthrough runner. Plays each tests/scripts/*.txt against the real story file
// through js/zmachine.js and js/world.js, checking assertions along the way.
//
// Script syntax (one per line):
//   # comment
//   @seed 7                      seed the dice (put this first)
//   > open mailbox               type a command
//   ? /regex/                    output of the last command must match (case-insensitive)
//   ! /regex/                    output of the last command must NOT match
//   = West of House              we must be in this room
//   $ 35                         score must be exactly this
//   *until /regex/ 12 > cmd      repeat cmd until its output matches (at most 12 tries)
//   *while /regex/ 12 > cmd      repeat cmd while its output matches (at most 12 tries)
//   ~ /regex/ > cmd              run cmd only if the last output matched (optional step)
//   % row 7                      mark a progression-table row reached (docs/PROGRESSION.md)
//
// Usage: node tests/run.js [script names...] [--verbose] [--transcript out.txt] [--seed N]
'use strict';
const fs = require('fs');
const path = require('path');
const ZMachine = require('../js/zmachine.js');
const World = require('../js/world.js');

const root = path.join(__dirname, '..');
const story = fs.readFileSync(path.join(root, 'story', 'zork1.z3'));
const args = process.argv.slice(2);
const verbose = args.includes('--verbose');
const tIdx = args.indexOf('--transcript');
const sIdx = args.indexOf('--seed');
const seedOverride = sIdx >= 0 ? parseInt(args[sIdx + 1], 10) : null;
const transcriptPath = tIdx >= 0 ? args[tIdx + 1] : null;
const names = args.filter((a, i) => !a.startsWith('--') && i !== tIdx + 1 && i !== sIdx + 1);

const dir = path.join(__dirname, 'scripts');
const scripts = (names.length ? names.map((n) => (n.endsWith('.txt') ? n : n + '.txt')) : fs.readdirSync(dir).filter((f) => f.endsWith('.txt')).sort());

function re(s) {
  const m = /^\/(.*)\/([a-z]*)$/.exec(s.trim());
  return m ? new RegExp(m[1], m[2].includes('i') ? m[2] : m[2] + 'i') : new RegExp(s.trim(), 'i');
}

// "#127", "where:leather bag of coins" (the room holding that object), or a unique room name.
function resolveRoom(world, zm, spec) {
  if (spec.startsWith('#')) return parseInt(spec.slice(1), 10);
  if (spec.startsWith('where:')) {
    const ids = world.byName[spec.slice(6)] || [];
    for (let o of ids) {
      let guard = 0;
      while (o && !world.roomSet.has(o) && guard++ < 10) o = zm.parent(o);
      if (world.roomSet.has(o)) return o;
    }
    return 0;
  }
  const ids = (world.byName[spec] || []).filter((o) => world.roomSet.has(o));
  return ids.length === 1 ? ids[0] : 0;
}

// Breadth-first search over exits that are open right now. Avoid takes room names or #ids.
function findRoute(world, from, to, avoid) {
  const SHORT = World.ABBREV;
  const prev = new Map([[from, null]]);
  const q = [from];
  while (q.length) {
    const r = q.shift();
    if (r === to) break;
    for (const e of world.exits(r)) {
      if (!e.to || !e.open || prev.has(e.to)) continue;
      if (avoid.has(world.names[e.to]) || avoid.has('#' + e.to)) continue;
      prev.set(e.to, { r, dir: SHORT[e.dir] || e.dir });
      q.push(e.to);
    }
  }
  if (!prev.has(to)) return null;
  const path = [];
  for (let c = to; prev.get(c); c = prev.get(c).r) path.unshift(prev.get(c).dir);
  return path;
}

function runScript(file) {
  const lines = fs.readFileSync(path.join(dir, file), 'utf8').split('\n');
  let seed = 1;
  const seedLine = lines.find((l) => l.startsWith('@seed'));
  if (seedLine) seed = parseInt(seedLine.split(/\s+/)[1], 10);
  if (seedOverride !== null) seed = seedOverride;
  const saves = {};
  const zm = new ZMachine(story, {
    seed,
    onSave: (snap) => { saves.slot = JSON.parse(JSON.stringify(snap)); return true; },
    onRestore: () => saves.slot || null,
  });
  zm.run();
  let last = zm.takeOutput();
  const world = new World(zm);
  const log = [last];
  const failures = [];
  const rows = [];
  let commands = 0;

  const send = (cmd) => {
    zm.input(cmd);
    zm.run();
    last = zm.takeOutput();
    commands++;
    log.push('> ' + cmd + '\n' + last);
    if (verbose) process.stdout.write('> ' + cmd + '\n' + last);
    return last;
  };
  const fail = (n, msg) => failures.push(`${file}:${n}: ${msg}\n    last output: ${last.trim().replace(/\n+/g, ' / ').slice(0, 300)}`);

  for (let i = 0; i < lines.length; i++) {
    const n = i + 1;
    const line = lines[i].trim();
    if (!line || line.startsWith('#') || line.startsWith('@')) continue;
    if (zm.halted && !line.startsWith('?') && !line.startsWith('!') && !line.startsWith('$') && !line.startsWith('%')) {
      fail(n, 'game has ended, cannot continue');
      break;
    }
    if (line.startsWith('>>')) {
      // >> go <Room Name | #id | where:<object name>> [avoid A, B]
      const m = /^>>\s*go\s+(.+?)(?:\s+avoid\s+(.+))?$/.exec(line);
      if (!m) { fail(n, 'bad >> line'); continue; }
      const avoid = new Set((m[2] || '').split(',').map((s) => s.trim()).filter(Boolean));
      const target = resolveRoom(world, zm, m[1].trim());
      if (!target) { fail(n, `unknown room ${m[1]}`); continue; }
      const route = findRoute(world, world.here(), target, avoid);
      if (!route) { fail(n, `no open route from ${world.names[world.here()]} to ${m[1]}`); continue; }
      for (const dir of route) {
        send(dir);
        if (zm.halted) break;
      }
      if (world.here() !== target) fail(n, `route to ${m[1]} ended in ${world.names[world.here()]}`);
    } else if (line.startsWith('>')) send(line.slice(1).trim());
    else if (line.startsWith('?')) { if (!re(line.slice(1)).test(last)) fail(n, `expected ${line.slice(1).trim()}`); }
    else if (line.startsWith('!')) { if (re(line.slice(1)).test(last)) fail(n, `did not expect ${line.slice(1).trim()}`); }
    else if (line.startsWith('=')) {
      const want = line.slice(1).trim();
      const got = world.names[world.here()];
      if (got !== want) fail(n, `expected room "${want}", got "${got}"`);
    } else if (line.startsWith('$')) {
      const want = parseInt(line.slice(1), 10);
      const got = zm.global(1) << 16 >> 16;
      if (got !== want) fail(n, `expected score ${want}, got ${got}`);
    } else if (line.startsWith('*until') || line.startsWith('*while')) {
      const m = /^\*(until|while)\s+(\/.*\/[a-z]*)\s+(\d+)\s*>\s*(.+)$/.exec(line);
      if (!m) { fail(n, 'bad repeat line'); continue; }
      const [, mode, pat, max, cmd] = m;
      const r = re(pat);
      let ok = false;
      for (let k = 0; k < +max; k++) {
        const out = send(cmd);
        const hit = r.test(out);
        if ((mode === 'until' && hit) || (mode === 'while' && !hit)) { ok = true; break; }
        if (zm.halted) break;
      }
      if (!ok) fail(n, `${mode} ${pat} not satisfied after ${max} tries of "${cmd}"`);
    } else if (line.startsWith('~')) {
      const m = /^~\s*(\/.*\/[a-z]*)\s*>\s*(.+)$/.exec(line);
      if (m && re(m[1]).test(last)) send(m[2]);
    } else if (line.startsWith('%')) {
      rows.push({ row: line.slice(1).trim(), score: zm.global(1) << 16 >> 16, moves: zm.global(2), room: world.names[world.here()] });
    } else fail(n, 'unrecognised line: ' + line);
    if (failures.length > 5) break;
  }
  if (transcriptPath) fs.writeFileSync(transcriptPath, log.join('\n'));
  return { file, failures, rows, commands, score: zm.global(1) << 16 >> 16, moves: zm.global(2), room: world.names[world.here()], halted: zm.halted };
}

let bad = 0;
for (const f of scripts) {
  const t0 = Date.now();
  const r = runScript(f);
  const ok = !r.failures.length;
  if (!ok) bad++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${f}  (${r.commands} commands, score ${r.score}, ${r.moves} moves, ends in ${r.room}${r.halted ? ', game over' : ''}, ${Date.now() - t0} ms)`);
  for (const row of r.rows) console.log(`        ${row.row.padEnd(34)} score ${String(row.score).padStart(3)}  move ${String(row.moves).padStart(4)}  ${row.room}`);
  for (const msg of r.failures) console.log('  ' + msg);
}
process.exit(bad ? 1 : 0);
