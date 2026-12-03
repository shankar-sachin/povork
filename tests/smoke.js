#!/usr/bin/env node
// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Sachin Shankar. Part of POVork; see LICENSE and NOTICE.
//
// Headless browser smoke test. Opens play.html (Zork I) from file://, plays a short route on a fixed
// seed, and checks: no page errors, the 3D view started, textures loaded in each room, and the
// dark cellar renders dark while lit rooms don't. Saves a screenshot per checkpoint.
//
// Needs Playwright (with Chromium) and network access to unpkg.com: over file:// the page loads
// Three.js from there (served over http it uses the copy in vendor/three).
// Usage: node tests/smoke.js [outDir] [--gfx low|medium|high|ultra]
'use strict';
const path = require('path');
const fs = require('fs');
let chromium;
try {
  ({ chromium } = require('playwright'));
} catch (e) {
  console.error('Playwright is not installed: npm i -g playwright && npx playwright install chromium');
  process.exit(2);
}

const root = path.join(__dirname, '..');
const args = process.argv.slice(2);
const gIdx = args.indexOf('--gfx');
const gfx = gIdx >= 0 ? args[gIdx + 1] : 'medium';
const out = args.find((a, i) => !a.startsWith('--') && i !== gIdx + 1) || path.join(root, 'tests', 'output');
fs.mkdirSync(out, { recursive: true });

// [command or '@name' checkpoint, expectation]
const ROUTE = [
  ['@west-of-house', { lit: true }],
  ['open mailbox'], ['n'], ['e'], ['open window'], ['in'],
  ['@kitchen', { lit: true }],
  ['w'], ['take lamp'], ['move rug'], ['open trap door'],
  ['@living-room', { lit: true }],
  ['d'],
  ['@cellar-dark', { lit: false }],
  ['turn on lamp'],
  ['@cellar-lamp', { lit: true }],
  ['n'],
  ['@troll-room', { lit: true }],
];

(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage({ viewport: { width: 1100, height: 720 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push('page error: ' + e.message));
  page.on('console', (m) => {
    if (m.type() === 'error' && !/ERR_FILE_NOT_FOUND/.test(m.text())) errors.push('console: ' + m.text());
  });
  await page.goto('file://' + path.join(root, 'play.html') + '?shots&seed=1&gfx=' + gfx);
  await page.waitForFunction(() => window.__povork && window.__povork.view, null, { timeout: 60000 });
  const failures = [];
  for (const [step, expect] of ROUTE) {
    if (!step.startsWith('@')) {
      await page.fill('#cmd', step);
      await page.press('#cmd', 'Enter');
      await page.waitForTimeout(400);
      continue;
    }
    // Let textures, sky and fades settle, then measure.
    await page.waitForTimeout(6000);
    const name = step.slice(1);
    const file = path.join(out, `${gfx}-${name}.png`);
    await page.screenshot({ path: file });
    const m = await page.evaluate(() => {
      const v = window.__povork.view;
      let wanted = 0, textured = 0;
      v.roomGroup.traverse((o) => {
        const mat = o.material;
        if (mat && mat.userData && mat.userData.textureKey) {
          wanted++;
          if (mat.userData.textured) textured++;
        }
      });
      // Average brightness of the 3D view (sampled from a downscaled copy of the canvas).
      const c = document.getElementById('view');
      const s = document.createElement('canvas');
      s.width = 64;
      s.height = 40;
      const ctx = s.getContext('2d');
      ctx.drawImage(c, 0, 0, 64, 40);
      const d = ctx.getImageData(0, 0, 64, 40).data;
      let sum = 0;
      for (let i = 0; i < d.length; i += 4) sum += (d[i] + d[i + 1] + d[i + 2]) / 3;
      return { room: window.__povork.zm.status.room, wanted, textured, brightness: sum / (d.length / 4), lit: window.__povork.world.snapshot().lit };
    });
    const line = `${name.padEnd(16)} room=${m.room.padEnd(16)} textures ${m.textured}/${m.wanted}  brightness ${m.brightness.toFixed(1)}`;
    console.log(line);
    if (expect && expect.lit !== m.lit) failures.push(`${name}: expected lit=${expect.lit}, game says lit=${m.lit}`);
    if (expect && expect.lit === false && m.brightness > 12) failures.push(`${name}: dark room renders too bright (${m.brightness.toFixed(1)})`);
    if (expect && expect.lit && m.brightness < 6) failures.push(`${name}: lit room renders too dark (${m.brightness.toFixed(1)})`);
    if (m.wanted && m.textured < m.wanted) failures.push(`${name}: only ${m.textured}/${m.wanted} textured surfaces loaded`);
  }
  await browser.close();
  for (const e of errors) failures.push(e);
  if (failures.length) {
    console.log('FAIL\n  ' + failures.join('\n  '));
    process.exit(1);
  }
  console.log(`PASS (${gfx}); screenshots in ${out}`);
})();
