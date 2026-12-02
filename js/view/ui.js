// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Sachin Shankar. Part of POVork; see LICENSE and NOTICE.
// Wires the interpreter, the world reader, the 3D view and the page together.
(function (G) {
  'use strict';
  const POV = (G.POV = G.POV || {});
  const $ = (s) => document.querySelector(s);

  const SAVE_PREFIX = 'povork.save.';

  function storageOK() {
    try {
      const k = '__povork_probe__';
      G.localStorage.setItem(k, '1');
      G.localStorage.removeItem(k);
      return true;
    } catch (e) {
      return false;
    }
  }

  function decodeStory() {
    const bin = atob(G.STORY_B64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return bytes;
  }

  // Sword glow comes from the game's own messages.
  function swordGlowFrom(text, prev) {
    if (/sword is glowing very brightly/i.test(text)) return 2;
    if (/sword is glowing with a faint blue glow/i.test(text)) return 1;
    if (/sword is no longer glowing/i.test(text)) return 0;
    return prev;
  }

  function start() {
    const log = $('#log');
    const input = $('#cmd');
    const slotSel = $('#slot');
    const hasStorage = storageOK();
    if (!hasStorage) $('#storage-note').hidden = false;

    const hooks = {
      onSave(snap) {
        const slot = slotSel.value;
        const data = JSON.stringify(snap);
        if (hasStorage) {
          try {
            G.localStorage.setItem(SAVE_PREFIX + slot, data);
            G.localStorage.setItem(SAVE_PREFIX + slot + '.meta', JSON.stringify({ when: Date.now(), room: zm.objName(zm.global(0)), score: zm.global(1), moves: zm.global(2) }));
            refreshSlots();
            return true;
          } catch (e) {
            /* fall through to the manual copy */
          }
        }
        showExport(data);
        return true;
      },
      onRestore() {
        const slot = slotSel.value;
        let data = null;
        if (hasStorage) {
          try { data = G.localStorage.getItem(SAVE_PREFIX + slot); } catch (e) { data = null; }
        }
        if (!data) data = G.prompt(hasStorage ? `Slot ${slot} is empty. Paste a save code instead (or cancel):` : 'Browser storage is unavailable. Paste a save code:');
        if (!data) return null;
        try {
          return JSON.parse(data.trim());
        } catch (e) {
          return null;
        }
      },
    };

    // ?seed=N makes the dice repeatable (tests, bug reports). Otherwise every game rolls fresh.
    const seedParam = new URLSearchParams(location.search).get('seed');
    if (seedParam !== null) hooks.seed = parseInt(seedParam, 10) | 0;
    const zm = new G.ZMachine(decodeStory(), hooks);
    zm.run(); // run to the first prompt so the world (rooms, player) is set up before we read it
    const world = new G.World(zm);
    const minimap = new POV.Minimap($('#minimap'), world, world.here());
    let view = null;
    let roleplay = null;
    let swordGlow = 0;
    let firstPrompt = true;
    const history = [];
    let hIndex = 0;

    // The 3D view starts once Three.js (loaded as modules from unpkg) is ready. The text game
    // doesn't wait for it: you can play immediately, and the view joins in a moment later.
    function attachView() {
      try {
        const params = new URLSearchParams(location.search);
        view = new POV.View($('#view'), {
          preserve: params.has('shots'), // keep frames readable for screenshot tests
          preset: params.get('gfx') || null, // ?gfx=low|medium|high|ultra forces a preset (tests)
          style: params.get('style') || null, // ?style=ink forces the ink look (tests)
          onCommand: (cmd) => run(cmd),
          onSettings: () => refreshGfx(),
          onFade: (rebuild) => {
            const f = $('#fade');
            f.classList.add('on');
            setTimeout(() => {
              rebuild();
              f.classList.remove('on');
            }, 180);
          },
        });
        view.swordGlow = swordGlow;
        if (zm.waiting) {
          const snap = world.snapshot();
          view.update(snap, null);
          $('#grue-warn').hidden = snap.lit;
        }
        refreshGfx();
      } catch (e) {
        console.error(e);
        viewFailed(e.message);
      }
    }
    function viewFailed(why) {
      const msg = $('#view-msg');
      msg.hidden = false;
      msg.textContent = '3D view unavailable (' + why + '). The game still works: type below.';
    }
    Promise.race([
      POV.threeReady,
      new Promise((_, reject) => setTimeout(() => reject(new Error('Three.js did not load; check your connection')), 20000)),
    ]).then(attachView, (e) => viewFailed(e.message));

    // ---- graphics settings panel -------------------------------------------------------------
    const SW = {
      tex: ['select', [['1k', '1K'], ['2k', '2K']]],
      scale: ['range', 0.5, 1.5, 0.05],
      shadows: ['select', [['off', 'Off'], ['hard', 'Hard'], ['soft', 'Soft']]],
      shadowSize: ['select', [[512, '512'], [1024, '1024'], [2048, '2048'], [4096, '4096']]],
      ao: ['check'], bloom: ['check'], aa: ['check'], grade: ['check'], grain: ['check'],
      foliage: ['range', 0, 1, 0.05], particles: ['range', 0, 1, 0.05],
      sky: ['select', [['bg2k', '2K'], ['bg4k', '4K']]],
    };
    function refreshGfx() {
      const S = POV.settings;
      if (!S) return;
      $('#gfx-preset').value = S.mode;
      $('#gfx-style').value = S.style;
      const hw = S.hardware;
      $('#gfx-auto').textContent = S.mode === 'auto'
        ? `Auto picked ${S.autoPreset.toUpperCase()}${hw && hw.gpu ? ' for ' + hw.gpu : ''}. It steps down if the frame rate drops and back up when there's headroom.`
        : 'Fixed preset. Choose Auto to let POVork tune itself.';
      const v = S.values();
      const box = $('#gfx-switches');
      box.innerHTML = '';
      for (const [k, spec] of Object.entries(SW)) {
        const row = document.createElement('label');
        row.className = 'gfx-row';
        row.textContent = S.LABELS[k];
        let el;
        if (spec[0] === 'select') {
          el = document.createElement('select');
          for (const [val, txt] of spec[1]) {
            const o = document.createElement('option');
            o.value = val;
            o.textContent = txt;
            el.appendChild(o);
          }
          el.value = String(v[k]);
          el.onchange = () => S.override(k, typeof spec[1][0][0] === 'number' ? +el.value : el.value);
        } else if (spec[0] === 'range') {
          el = document.createElement('input');
          el.type = 'range';
          el.min = spec[1];
          el.max = spec[2];
          el.step = spec[3];
          el.value = v[k];
          el.onchange = () => S.override(k, +el.value);
        } else {
          el = document.createElement('input');
          el.type = 'checkbox';
          el.checked = !!v[k];
          el.onchange = () => S.override(k, el.checked);
        }
        row.appendChild(el);
        box.appendChild(row);
      }
    }
    $('#gfx-preset').addEventListener('change', (e) => POV.settings.set(e.target.value));
    $('#gfx-style').addEventListener('change', (e) => POV.settings.setStyle(e.target.value));
    $('#btn-gfx').addEventListener('click', () => {
      $('#gfx').hidden = !$('#gfx').hidden;
      refreshGfx();
    });
    $('#gfx-close').addEventListener('click', () => ($('#gfx').hidden = true));

    function print(text, cls) {
      // Split into paragraphs; the game's room title lines are short lines followed by a newline.
      const chunks = text.replace(/\r/g, '').split('\n');
      for (const line of chunks) {
        const p = document.createElement('p');
        p.textContent = line;
        if (cls) p.className = cls;
        else if (line && line === world.names[zm.global(0)]) p.className = 'title';
        else if (!line.trim()) continue;
        log.appendChild(p);
      }
      log.scrollTop = log.scrollHeight;
    }

    function status() {
      const here = zm.global(0);
      if (zm.global(G.World.GLOBALS.LIT)) minimap.visit(here);
      minimap.draw(here);
      if (POV.sound && POV.lookFor) POV.sound.setMood(POV.lookFor(world.names[here]).shape === 'outdoor');
      const s = zm.status;
      $('#st-room').textContent = s.room;
      $('#st-score').textContent = 'Score: ' + s.score;
      $('#st-moves').textContent = 'Moves: ' + s.moves;
    }

    function flags(text) {
      // Visual-only states inferred from what the game just said.
      if (!view) return;
      const f = view.flags;
      if (/troll .*(unconscious|knocked out|out cold)|unconscious troll/i.test(text)) f.trollOut = true;
      if (/troll .*(stirs|regains|awake)|troll, now wide awake/i.test(text)) f.trollOut = false;
      if (/cyclops .*(fall(s|en)? asleep|sleeping|snor)/i.test(text)) f.cyclopsAsleep = true;
      if (/cyclops .*(wakes|awakens|yawns)/i.test(text)) f.cyclopsAsleep = false;
      if (/sluice gates open|water pours through the dam|reservoir is empty|now be dry/i.test(text)) f.reservoirDrained = true;
      if (/sluice gates close|reservoir.*fill|water level is now quite high/i.test(text)) f.reservoirDrained = false;
    }

    let busy = false;
    function after(text, move) {
      if (roleplay) roleplay.onText(text);
      swordGlow = swordGlowFrom(text, swordGlow);
      if (view) view.swordGlow = swordGlow;
      flags(text);
      // Eaten in the dark: play the strike before revealing what happened.
      // The game has several wordings ("slavering fangs", "slithered into the room and devoured you"...).
      if (view && /grue/i.test(text) && /you have died/i.test(text)) {
        busy = true;
        input.disabled = true;
        $('#grue-warn').hidden = true;
        view.grueAttack($('#overlay'), (clearOverlay) => {
          print(text);
          status();
          view.key = '';
          view.update(world.snapshot(), null);
          setTimeout(() => {
            clearOverlay();
            busy = false;
            input.disabled = false;
            input.focus();
          }, 250);
          endCheck();
        });
        return;
      }
      print(text);
      status();
      const snap = world.snapshot();
      if (view) view.update(snap, move);
      $('#grue-warn').hidden = snap.lit;
      endCheck();
    }

    function endCheck() {
      if (zm.halted) {
        print('[The story has ended. Reload the page or type RESTART to play again.]', 'note');
        input.placeholder = 'The end.';
      }
    }

    const DIRS = { n: 'north', s: 'south', e: 'east', w: 'west', ne: 'northeast', nw: 'northwest', se: 'southeast', sw: 'southwest', u: 'up', d: 'down', north: 'north', south: 'south', east: 'east', west: 'west', northeast: 'northeast', northwest: 'northwest', southeast: 'southeast', southwest: 'southwest', up: 'up', down: 'down', in: 'in', out: 'out', enter: 'in', exit: 'out', land: 'land' };

    function guessMove(cmd, before, afterRoom) {
      if (before === afterRoom) return null;
      const words = cmd.toLowerCase().trim().split(/\s+/);
      const w = words[0] === 'go' || words[0] === 'walk' || words[0] === 'climb' || words[0] === 'run' ? words[1] : words[0];
      return { dir: DIRS[w] || null };
    }

    function run(cmd) {
      if (busy) return;
      if (!zm.waiting) {
        if (zm.halted && /^\s*restart\s*$/i.test(cmd)) {
          zm.reset();
          log.innerHTML = '';
          boot();
        }
        return;
      }
      const clean = cmd.replace(/[^\x20-\x7e]/g, '').trim();
      print('> ' + clean, 'echo');
      if (clean) {
        history.push(clean);
        hIndex = history.length;
      }
      const before = zm.global(0);
      zm.input(clean);
      try {
        zm.run();
      } catch (e) {
        print('[Interpreter error: ' + e.message + ']', 'note');
        console.error(e);
        return;
      }
      const out = zm.takeOutput().replace(/\n>\s*$/, '').replace(/^\s*\n/, '');
      after(out, guessMove(clean, before, zm.global(0)));
      if (zm.status.room !== world.names[zm.global(0)]) status();
    }

    function boot() {
      if (!zm.waiting) zm.run();
      // Verbose by default (the game starts in brief mode; this flips the same switch VERBOSE does).
      zm.setGlobal(G.World.GLOBALS.VERBOSE, 1);
      const out = zm.takeOutput().replace(/\n>\s*$/, '');
      print('POVork: an unofficial first-person 3D port of Zork I. Type HELP-style commands below, or click doorways and objects in the view. Type BRIEF for shorter room descriptions.', 'note');
      after(out, null);
      firstPrompt = false;
    }

    $('#prompt').addEventListener('submit', (e) => {
      e.preventDefault();
      const v = input.value;
      input.value = '';
      run(v);
    });
    input.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowUp' && history.length) {
        hIndex = Math.max(0, hIndex - 1);
        input.value = history[hIndex];
        e.preventDefault();
      } else if (e.key === 'ArrowDown' && history.length) {
        hIndex = Math.min(history.length, hIndex + 1);
        input.value = history[hIndex] || '';
        e.preventDefault();
      } else if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && !input.value && view) {
        view.turn(e.key === 'ArrowLeft' ? 0.25 : -0.25);
        e.preventDefault();
      }
    });
    document.addEventListener('keydown', (e) => {
      if (roleplay && roleplay.active) return;
      if (document.activeElement !== input && e.key.length === 1 && !e.metaKey && !e.ctrlKey) input.focus();
    });

    // ---- save slots -------------------------------------------------------------------
    function refreshSlots() {
      for (const opt of slotSel.options) {
        let meta = null;
        if (hasStorage) {
          try { meta = JSON.parse(G.localStorage.getItem(SAVE_PREFIX + opt.value + '.meta') || 'null'); } catch (e) { meta = null; }
        }
        opt.textContent = meta ? `Slot ${opt.value}: ${meta.room}, ${meta.score} pts` : `Slot ${opt.value}: empty`;
      }
    }
    function showExport(data) {
      const box = $('#export');
      box.hidden = false;
      $('#export-text').value = data;
      $('#export-text').select();
    }
    $('#export-close').addEventListener('click', () => ($('#export').hidden = true));
    $('#btn-save').addEventListener('click', () => run('save'));
    $('#btn-restore').addEventListener('click', () => run('restore'));
    $('#btn-sound').addEventListener('click', () => POV.sound && POV.sound.toggle($('#btn-sound')));
    $('#btn-map').addEventListener('click', () => {
      const m = $('#minimap');
      m.hidden = !m.hidden;
      minimap.draw(zm.global(0));
    });
    refreshSlots();

    // Hide the tip after the first few commands.
    setTimeout(() => $('#view-tip').classList.add('gone'), 15000);

    roleplay = new POV.Roleplay({ zm, world, run, view: () => view });
    $('#btn-rp').addEventListener('click', () => {
      const on = roleplay.toggle();
      $('#btn-rp').textContent = on ? 'Text mode' : 'Roleplay';
      if (!on) input.focus();
    });
    G.__povork = { zm, world, run, roleplay, get view() { return view; } };
    boot();
    input.focus();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})(globalThis);
