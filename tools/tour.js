#!/usr/bin/env node
// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Sachin Shankar. Part of POVork; see LICENSE and NOTICE.
//
// Visual review tool: teleports the player into rooms (carrying a lit lantern) and screenshots
// each one, so every room can be checked without replaying the game. Development only: it
// pokes the game's memory directly, which a real player can't do.
//
// Usage: node tools/tour.js outDir [--game zork2] [--gfx high] [--rooms "West of House,Troll Room"] [--size 960x540]
'use strict';
const path = require('path');
const fs = require('fs');
const { chromium } = require('playwright');

const root = path.join(__dirname, '..');
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const out = args.find((a, i) => !a.startsWith('--') && !(i > 0 && args[i - 1].startsWith('--'))) || path.join(root, 'tests', 'output', 'tour');
const gfx = opt('--gfx', 'medium');
const only = opt('--rooms', '');
const [W, H] = opt('--size', '960x540').split('x').map(Number);
const settle = +opt('--settle', '5000');
const style = opt('--style', '');
const withObj = opt('--with', '');
const game = opt('--game', 'zork1'); // zork1 | zork2 | zork3 // e.g. --with thief: drop that creature into every room toured
fs.mkdirSync(out, { recursive: true });

(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage({ viewport: { width: W, height: H } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/ERR_FILE_NOT_FOUND/.test(m.text())) errors.push(m.text()); });
  await page.goto('file://' + path.join(root, 'play.html') + '?game=' + game + '&shots&seed=1&gfx=' + gfx + (style ? '&style=' + style : ''));
  await page.waitForFunction(() => window.__povork && window.__povork.view, null, { timeout: 60000 });
  const rooms = await page.evaluate(() => {
    const w = window.__povork.world;
    return w.rooms.map((r) => ({ id: r, name: w.names[r] }));
  });
  const wanted = only ? rooms.filter((r) => only.split(',').map((s) => s.trim()).includes(r.name)) : rooms;
  const seen = new Set();
  const report = [];
  for (const r of wanted) {
    const before = errors.length;
    const info = await page.evaluate(([room, withObj]) => {
      const { zm, world, run } = window.__povork;
      if (withObj && world.byName[withObj]) {
        const o = world.byName[withObj][0];
        zm.setAttr(o, world.A.INVISIBLE, false);
        zm.insertObj(o, room);
      }
      const lamp = (world.byName['brass lantern'] || world.byName.lamp)[0];
      zm.insertObj(lamp, world.player); // carry the lantern...
      zm.setAttr(lamp, world.A.ON, true); // ...switched on
      zm.insertObj(world.player, room);
      zm.setGlobal(0, room); // HERE
      run('look');
      return world.snapshot().lit;
    }, [r.id, withObj]);
    await page.waitForTimeout(settle);
    const n = seen.has(r.name) ? `${r.name}-${r.id}` : r.name;
    seen.add(r.name);
    const file = path.join(out, `${n.replace(/[^A-Za-z0-9]+/g, '_')}.jpg`);
    await page.screenshot({ path: file, type: 'jpeg', quality: 80 });
    const stats = await page.evaluate(() => {
      const c = document.getElementById('view');
      const s = document.createElement('canvas');
      s.width = 48; s.height = 27;
      const ctx = s.getContext('2d');
      ctx.drawImage(c, 0, 0, 48, 27);
      const d = ctx.getImageData(0, 0, 48, 27).data;
      let sum = 0;
      for (let i = 0; i < d.length; i += 4) sum += (d[i] + d[i + 1] + d[i + 2]) / 3;
      return { brightness: +(sum / (d.length / 4)).toFixed(1), calls: window.__povork.view.renderer.info.render.calls };
    });
    const line = { room: r.name, id: r.id, lit: info, ...stats, errors: errors.slice(before) };
    report.push(line);
    console.log(`${r.name.padEnd(22)} #${String(r.id).padEnd(3)} lit=${info} bright=${String(stats.brightness).padStart(5)} calls=${stats.calls}${line.errors.length ? '  ERR ' + line.errors[0] : ''}`);
  }
  fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify(report, null, 1));
  await browser.close();
})();
