// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Sachin Shankar. Part of POVork; see LICENSE and NOTICE.
// Wires the interpreter, the world reader, the 3D view and the page together.
(function (G) {
  'use strict';
  const POV = (G.POV = G.POV || {});
  const $ = (s) => document.querySelector(s);

  // Which game: play.html?game=zork1|zork2|zork3 (Zork I if none or unknown).
  const GAMES = POV_GAMES();
  function POV_GAMES() { return (G.POV && G.POV.GAMES) || { zork1: { id: 'zork1', title: 'Zork I', story: 'story/zork1.z3.js', rooms3d: true } }; }
  const GAME = GAMES[new URLSearchParams(location.search).get('game')] || GAMES.zork1;
  G.POV = G.POV || {};
  G.POV.GAME = GAME;
  // Zork I keeps the save names it has always used; the others get their own.
  const SAVE_PREFIX = GAME.id === 'zork1' ? 'povork.save.' : `inkwell.${GAME.id}.save.`;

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
    const b64 = (G.STORIES && G.STORIES[GAME.id]) || (GAME.id === 'zork1' && G.STORY_B64);
    if (!b64) throw new Error('Story file for ' + GAME.title + ' did not load.');
    const bin = atob(b64);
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
    const hasStorage = storageOK();
    let saveTarget = null; // which save the game's own SAVE / RESTORE commands should use next
    if (!hasStorage) $('#storage-note').hidden = false;

    const hooks = {
      // The game's own SAVE / RESTORE instructions. With browser storage these are only reached for
      // saves made before the Saves panel existed; without it, saving hands the player a code.
      onSave(snap) {
        showExport(JSON.stringify(snap));
        return true;
      },
      onRestore() {
        let data = null;
        if (hasStorage && saveTarget) {
          try { data = G.localStorage.getItem(SAVE_PREFIX + saveTarget); } catch (e) { data = null; }
        }
        saveTarget = null;
        if (!data) data = G.prompt('Paste a save code:');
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
    const world = new G.World(zm, GAME);
    const minimap = new POV.Minimap($('#minimap'), world, world.here());
    const firstRoom = world.here();
    let atlas = null;
    let viewMode = '3d';
    let view = null;
    let roleplay = null;
    let swordGlow = 0;
    let firstPrompt = true;
    const history = [];
    let hIndex = 0;

    // The 3D view starts once Three.js (loaded as modules from vendor/three) is ready. The text game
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
      $('#saves').hidden = true;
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
      if (zm.global(world.GL.LIT)) minimap.visit(here);
      minimap.draw(here);
      if (atlas && viewMode === 'map') atlas.setCurrent(here);
      if (POV.sound && POV.lookFor) POV.sound.setMood(POV.lookFor(world.names[here]).shape === 'outdoor');
      const s = zm.status;
      $('#st-room').textContent = s.room;
      $('#st-score').textContent = 'Score: ' + s.score;
      $('#st-moves').textContent = 'Moves: ' + s.moves;
    }

    function flags(text) {
      // Visual-only states inferred from what the game just said.
      if (POV.villains) POV.villains.hear(text);
      if (!view) return;
      const f = view.flags;
      if (/troll .*(unconscious|knocked out|out cold)|unconscious troll/i.test(text)) f.trollOut = true;
      if (/troll .*(stirs|regains|awake)|troll, now wide awake/i.test(text)) f.trollOut = false;
      if (/cyclops .*(fall(s|en)? asleep|sleeping|snor)/i.test(text)) f.cyclopsAsleep = true;
      if (/cyclops .*(wakes|awakens|yawns)/i.test(text)) f.cyclopsAsleep = false;
      if (/thief[^.]*(unconscious|knocked out|out cold)|unconscious thief/i.test(text)) f.thiefOut = true;
      if (/(thief|robber)[^.]*(revives|recovers|regains|comes to)/i.test(text)) f.thiefOut = false;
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

    function run(cmd, raw) {
      if (busy) return;
      // SAVE and RESTORE typed at the prompt use the same saves as the panel (no storage: the game's own)
      if (!raw && hasStorage && /^\s*(save|restore)\s*$/i.test(cmd)) {
        print('> ' + cmd.trim(), 'echo');
        if (/save/i.test(cmd)) {
          if (saveGame()) print('[Saved.]', 'note');
        } else {
          const all = listSaves();
          const latest = all.find((x) => x.kind !== 'auto') || all[0]; // your own last save, else the autosave
          if (latest) loadGame(latest.id);
          else print('[There are no saved games yet.]', 'note');
        }
        return;
      }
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
      const rawOut = zm.takeOutput();
      const out = rawOut.replace(/\n>\s*$/, '').replace(/^\s*\n/, '');
      after(out, guessMove(clean, before, zm.global(0)));
      // autosave on arriving somewhere new, when the game is back at its ordinary prompt
      if (hasStorage && !busy && zm.waiting && />\s*$/.test(rawOut) && before !== zm.global(0) && zm.global(2) - lastAuto >= 5) {
        lastAuto = zm.global(2);
        if (saveGame('auto', 'auto', true)) setTimeout(() => refreshThumb('auto'), 1800); // once the new room has faded in
      }
      if (zm.status.room !== world.names[zm.global(0)]) status();
    }

    function boot() {
      if (!zm.waiting) zm.run();
      // Verbose by default (the game starts in brief mode; this flips the same switch VERBOSE does).
      zm.setGlobal(world.GL.VERBOSE, 1);
      const out = zm.takeOutput().replace(/\n>\s*$/, '');
      print(`${GAME.title}${GAME.rooms3d ? ' in POVork, the first-person 3D port' : ', running its original story file'}. Type commands below, or click doorways and objects in the view. Type BRIEF for shorter room descriptions.${GAME.rooms3d ? '' : ' Its 3D rooms are generic for now: the Map is the best way to find your way around.'}`, 'note');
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

    // ---- saves ------------------------------------------------------------------------
    // Each save is a checkpoint of the game at its prompt, with a card: room, score, moves, time
    // and a small picture of the view. One card is the autosave.
    const MAX_SAVES = 12;
    let lastAuto = 0;
    function readMeta(id) {
      try { return JSON.parse(G.localStorage.getItem(SAVE_PREFIX + id + '.meta') || 'null'); } catch (e) { return null; }
    }
    function listSaves() {
      if (!hasStorage) return [];
      const out = [];
      try {
        for (let i = 0; i < G.localStorage.length; i++) {
          const k = G.localStorage.key(i);
          if (!k || !k.startsWith(SAVE_PREFIX) || !k.endsWith('.meta')) continue;
          const id = k.slice(SAVE_PREFIX.length, -5);
          const meta = readMeta(id);
          if (meta) out.push(Object.assign({ id }, meta));
        }
      } catch (e) { /* storage went away */ }
      return out.sort((a, b) => b.when - a.when);
    }
    function removeSave(id) {
      try { G.localStorage.removeItem(SAVE_PREFIX + id); G.localStorage.removeItem(SAVE_PREFIX + id + '.meta'); } catch (e) { /* ignore */ }
    }
    function toast(text) {
      const t = $('#toast');
      t.textContent = text;
      t.hidden = false;
      clearTimeout(toast.timer);
      toast.timer = setTimeout(() => (t.hidden = true), 1800);
    }
    function saveGame(id, kind = 'manual', quiet = false) {
      if (!hasStorage) { run('save', true); return false; } // the game's own SAVE shows a code to copy
      const snap = zm.checkpoint();
      if (!snap) { if (!quiet) toast('Nothing to save right now.'); return false; }
      id = id || 's' + Date.now().toString(36);
      const meta = { when: Date.now(), room: zm.objName(zm.global(0)), score: zm.global(1), moves: zm.global(2), kind, thumb: view && kind !== 'auto' ? view.thumbnail() : (readMeta(id) || {}).thumb || '' };
      const write = () => {
        G.localStorage.setItem(SAVE_PREFIX + id, JSON.stringify(snap));
        G.localStorage.setItem(SAVE_PREFIX + id + '.meta', JSON.stringify(meta));
      };
      try {
        write();
      } catch (e) {
        // out of room: drop the oldest saves and try once more
        const old = listSaves().filter((x) => x.kind !== 'auto' && x.id !== id).slice(-3);
        old.forEach((x) => removeSave(x.id));
        try { write(); } catch (e2) { if (!quiet) showExport(JSON.stringify(snap)); return false; }
      }
      listSaves().filter((x) => x.kind !== 'auto').slice(MAX_SAVES).forEach((x) => removeSave(x.id));
      renderSaves();
      if (!quiet) toast('Game saved');
      return true;
    }
    function refreshThumb(id) {
      const meta = readMeta(id);
      if (!meta || !view) return;
      meta.thumb = view.thumbnail();
      try { G.localStorage.setItem(SAVE_PREFIX + id + '.meta', JSON.stringify(meta)); } catch (e) { /* keep the old picture */ }
      if (!$('#saves').hidden) renderSaves();
    }
    function loadGame(id) {
      if (busy) return;
      let snap = null;
      try { snap = JSON.parse(G.localStorage.getItem(SAVE_PREFIX + id)); } catch (e) { snap = null; }
      if (!snap) { toast('That save could not be read.'); return; }
      $('#saves').hidden = true;
      if (!snap.waiting) {
        // a save made by the game's own SAVE command: only its RESTORE can load it
        if (!zm.waiting) { zm.reset(); zm.run(); zm.takeOutput(); }
        saveTarget = id;
        run('restore', true);
        return;
      }
      try {
        zm.resume(snap);
      } catch (e) {
        toast(e.message);
        return;
      }
      lastAuto = zm.global(2);
      input.placeholder = 'What do you do?';
      print(`[Loaded: ${zm.objName(zm.global(0))}, score ${zm.global(1)} in ${zm.global(2)} moves. Type LOOK to see where you are.]`, 'note');
      status();
      const s2 = world.snapshot();
      if (view) { view.flags = {}; view.update(s2); }
      $('#grue-warn').hidden = s2.lit;
      if (roleplay) roleplay.onText('');
      toast('Game loaded');
    }
    function ago(when) {
      const m = Math.round((Date.now() - when) / 60000);
      if (m < 1) return 'just now';
      if (m < 60) return m + ' min ago';
      if (m < 60 * 24) return Math.round(m / 60) + ' h ago';
      return new Date(when).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
    }
    function renderSaves() {
      const list = $('#save-list');
      list.textContent = '';
      const saves = listSaves();
      if (!saves.length) {
        const p = document.createElement('p');
        p.className = 'save-empty';
        p.textContent = hasStorage ? 'No saves yet. The game will also save by itself as you explore.' : 'Browser storage is blocked here, so saving gives you a code to keep instead.';
        list.appendChild(p);
        return;
      }
      for (const sv of saves) {
        const card = document.createElement('div');
        card.className = 'save-card';
        const thumb = document.createElement(sv.thumb ? 'img' : 'div');
        thumb.className = 'save-thumb';
        if (sv.thumb) { thumb.src = sv.thumb; thumb.alt = ''; }
        const body = document.createElement('div');
        const room = document.createElement('div');
        room.className = 'save-room';
        room.textContent = sv.room || 'Saved game';
        if (sv.kind === 'auto') {
          const tag = document.createElement('span');
          tag.className = 'save-tag';
          tag.textContent = 'Autosave';
          room.appendChild(tag);
        }
        const meta = document.createElement('div');
        meta.className = 'save-meta';
        meta.textContent = `${sv.score} points · ${sv.moves} moves · ${ago(sv.when)}`;
        const actions = document.createElement('div');
        actions.className = 'save-actions';
        const btn = (label, cls, fn) => {
          const b = document.createElement('button');
          b.type = 'button';
          b.textContent = label;
          if (cls) b.className = cls;
          b.addEventListener('click', fn);
          actions.appendChild(b);
        };
        btn('Load', 'primary', () => loadGame(sv.id));
        if (sv.kind !== 'auto') btn('Overwrite', '', () => saveGame(sv.id));
        btn('Delete', 'danger', () => { removeSave(sv.id); renderSaves(); });
        body.append(room, meta, actions);
        card.append(thumb, body);
        list.appendChild(card);
      }
    }
    function showExport(data) {
      const box = $('#export');
      box.hidden = false;
      $('#export-text').value = data;
      $('#export-text').select();
    }
    $('#export-close').addEventListener('click', () => ($('#export').hidden = true));
    $('#btn-saves').addEventListener('click', () => {
      $('#saves').hidden = !$('#saves').hidden;
      $('#gfx').hidden = true;
      renderSaves();
    });
    $('#saves-close').addEventListener('click', () => ($('#saves').hidden = true));
    $('#save-new').addEventListener('click', () => saveGame());
    $('#save-import').addEventListener('click', () => {
      const code = G.prompt('Paste a save code:');
      if (!code) return;
      let snap = null;
      try { snap = JSON.parse(code.trim()); } catch (e) { snap = null; }
      if (!snap || !snap.dynamic) { toast('That is not a save code.'); return; }
      if (!hasStorage) { run('restore', true); return; }
      const id = 's' + Date.now().toString(36);
      try {
        G.localStorage.setItem(SAVE_PREFIX + id, JSON.stringify(snap));
        G.localStorage.setItem(SAVE_PREFIX + id + '.meta', JSON.stringify({ when: Date.now(), room: 'Imported save', score: '?', moves: '?', kind: 'manual', thumb: '' }));
      } catch (e) { toast('No room left to store that save.'); return; }
      loadGame(id);
    });
    $('#btn-sound').addEventListener('click', () => POV.sound && POV.sound.toggle($('#btn-sound')));
    // ---- 3D / Map --------------------------------------------------------------------------
    // The map takes the 3D view's place; the 3D view pauses while it is up.
    function setViewMode(mode) {
      viewMode = mode;
      try { G.localStorage.setItem('inkwell.viewmode', mode); } catch (e) { /* not remembered */ }
      for (const b of document.querySelectorAll('#viewmode button')) b.classList.toggle('on', b.dataset.v === mode);
      const box = $('#atlas');
      box.hidden = mode !== 'map';
      document.body.classList.toggle('mapmode', mode === 'map');
      if (mode === 'map') {
        if (roleplay && roleplay.active) { roleplay.toggle(); $('#btn-rp').textContent = 'Roleplay'; }
        // the map is a 3D scene too, so it waits for Three.js like the view does
        POV.threeReady.then(() => {
          if (viewMode !== 'map') return;
          if (!atlas) {
            try {
              atlas = new POV.Atlas(box, world, { visited: minimap.visited, start: firstRoom, onWalk: (dir) => run(dir), preserve: new URLSearchParams(location.search).has('shots') });
            } catch (e) {
              console.error(e);
              box.textContent = 'The map could not start (' + e.message + ').';
              return;
            }
          }
          atlas.setCurrent(zm.global(0));
          atlas.draw();
        });
      }
      if (view) {
        view.paused = mode === 'map';
        view.lastFrame = performance.now();
      }
    }
    $('#viewmode').addEventListener('click', (e) => { if (e.target.dataset.v) setViewMode(e.target.dataset.v); });

    // Hide the tip after the first few commands.
    setTimeout(() => $('#view-tip').classList.add('gone'), 15000);

    roleplay = new POV.Roleplay({ zm, world, run, view: () => view });
    if (!GAME.rooms3d) $('#btn-rp').hidden = true; // roleplay is built for Zork I's rooms for now
    $('#btn-rp').addEventListener('click', () => {
      if (viewMode === 'map') setViewMode('3d');
      const on = roleplay.toggle();
      $('#btn-rp').textContent = on ? 'Text mode' : 'Roleplay';
      if (!on) input.focus();
    });
    G.__povork = { zm, world, run, roleplay, setViewMode, get view() { return view; }, get atlas() { return atlas; } };
    boot();
    {
      let saved = null;
      try { saved = G.localStorage.getItem('inkwell.viewmode'); } catch (e) { /* none */ }
      const qs = new URLSearchParams(location.search);
      const want = qs.get('view') || saved;
      if (want === 'map') setViewMode('map');
      // play.html?game=...&resume=1 (the homepage's Continue button): pick up from the newest save
      if (qs.has('resume')) { const latest = listSaves()[0]; if (latest) loadGame(latest.id); }
    }
    input.focus();
  }

  // Load the chosen game's story file, then start.
  function load() {
    document.title = `${GAME.title}${GAME.subtitle ? ': ' + GAME.subtitle : ''} · Inkwell`;
    if ((G.STORIES && G.STORIES[GAME.id]) || (GAME.id === 'zork1' && G.STORY_B64)) return start();
    const s = document.createElement('script');
    s.src = GAME.story;
    s.onload = start;
    s.onerror = () => { document.getElementById('log').textContent = 'Could not load the story file for ' + GAME.title + '.'; };
    document.head.appendChild(s);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', load);
  else load();
})(globalThis);
