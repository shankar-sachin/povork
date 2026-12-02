// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Sachin Shankar. Part of POVork; see LICENSE and NOTICE.
//
// The map: a 3D grid of the game's rooms, built from the story file's own exits. Rooms are
// names on points in a lattice: north, south, east and west spread them across a level, up and
// down stack the levels, so the surface sits on top and the dungeon hangs beneath it. Lines are
// the passages. Drag to orbit, right-drag (or two fingers) to pan, scroll or pinch to zoom, click
// a room next to yours to walk there.
//
// Layout: a breadth-first walk out from the starting room, one grid step per direction, nudging
// a room along until it finds a free point on its level. Rooms the walk cannot reach (joined only
// by exits the story decides at run time) become islands set beside the main map. Zork's
// geography is not always consistent, so this is a guide, not a survey.
(function (G) {
  'use strict';
  const POV = (G.POV = G.POV || {});
  // [x, level, z] per direction; compass steps are 2 grid units so half steps stay free
  const STEP = {
    north: [0, 0, -2], south: [0, 0, 2], east: [2, 0, 0], west: [-2, 0, 0],
    northeast: [2, 0, -2], northwest: [-2, 0, -2], southeast: [2, 0, 2], southwest: [-2, 0, 2],
    up: [0, 1, 0], down: [0, -1, 0], in: [1, 0, 1], out: [-1, 0, -1], land: [2, 0, 0],
  };
  const SHORT = { north: 'N', south: 'S', east: 'E', west: 'W', northeast: 'NE', northwest: 'NW', southeast: 'SE', southwest: 'SW', up: 'Up', down: 'Down', in: 'In', out: 'Out', land: 'Land' };
  const SX = 2.6, SZ = 1.7, SY = 4.2; // world units per grid unit across, deep, and per level

  function layout(graph, start) {
    const pos = {};
    const taken = new Set();
    const key = (x, y, z) => `${x},${y},${z}`;
    const free = (x, y, z) => {
      for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) if (taken.has(key(x + dx, y, z + dz))) return false;
      return true;
    };
    const place = (r, p) => { pos[r] = p; taken.add(key(...p)); };
    const spot = (x, y, z, dx, dz) => {
      // keep going the way the exit points, then spiral out on the same level
      const sx = Math.sign(dx), sz = Math.sign(dz);
      if (sx || sz) for (let k = 0; k < 6; k++) if (free(x + sx * k, y, z + sz * k)) return [x + sx * k, y, z + sz * k];
      for (let ring = 1; ring < 40; ring++) {
        for (let i = -ring; i <= ring; i++) for (const [a, b] of [[i, -ring], [i, ring], [-ring, i], [ring, i]]) {
          if (free(x + a * 2, y, z + b * 2)) return [x + a * 2, y, z + b * 2];
        }
      }
      return [x + 999, y, z];
    };
    const walk = (root, origin) => {
      const ids = [];
      const q = [root];
      place(root, origin);
      while (q.length) {
        const r = q.shift();
        ids.push(r);
        for (const e of graph[r].exits) {
          if (!graph[e.to] || pos[e.to]) continue;
          const [dx, dy, dz] = STEP[e.dir] || [2, 0, 2];
          const [x, y, z] = pos[r];
          place(e.to, spot(x + dx, y + dy, z + dz, dx, dz));
          q.push(e.to);
        }
      }
      return ids;
    };
    const islands = [walk(start, [0, 0, 0])];
    const bounds = (ids) => {
      const b = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
      for (const r of ids) for (let i = 0; i < 3; i++) { b[i] = Math.min(b[i], pos[r][i]); b[i + 3] = Math.max(b[i + 3], pos[r][i]); }
      return b;
    };
    // The islands: build each one out of the way, then pack them in rows south of the main map,
    // biggest first, so the whole thing stays roughly square instead of one long strip.
    const rest = [];
    let n = 0;
    for (const r of Object.keys(graph).map(Number)) {
      if (pos[r]) continue;
      rest.push(walk(r, [100000 + 1000 * n++, 0, 100000]));
    }
    rest.sort((p, q) => q.length - p.length);
    const [mx0, , mz0, mx1, , mz1] = bounds(islands[0]);
    const rowW = Math.max(mx1 - mx0, 36);
    let cx = mx0, cz = mz1 + 6, rowD = 0;
    for (const ids of rest) {
      const [x0, , z0, x1, , z1] = bounds(ids);
      const w = x1 - x0, d = z1 - z0;
      if (cx > mx0 && cx + w > mx0 + rowW) { cx = mx0; cz += rowD + 5; rowD = 0; }
      for (const id of ids) taken.delete(key(...pos[id]));
      for (const id of ids) pos[id] = [pos[id][0] - x0 + cx, pos[id][1], pos[id][2] - z0 + cz];
      for (const id of ids) taken.add(key(...pos[id]));
      cx += w + 5;
      rowD = Math.max(rowD, d);
      islands.push(ids);
    }
    return { pos, islands };
  }

  // A room name drawn on a little plate, as a sprite that always faces the camera.
  function plate(text, state) {
    const THREE = G.THREE;
    const c = document.createElement('canvas');
    const ctx = c.getContext('2d');
    const font = '600 30px ui-monospace, Menlo, Consolas, monospace';
    ctx.font = font;
    const w = Math.ceil(ctx.measureText(text).width) + 30, h = 50;
    c.width = w;
    c.height = h;
    const draw = (st) => {
      ctx.clearRect(0, 0, w, h);
      ctx.font = font;
      const fill = { here: '#f0c46a', seen: 'rgba(24,34,41,0.92)', unseen: 'rgba(13,18,22,0.78)' }[st];
      const edge = { here: '#ffe2a3', seen: '#4f6a78', unseen: '#2c3a42' }[st];
      ctx.beginPath();
      ctx.roundRect(2, 2, w - 4, h - 4, 10);
      ctx.fillStyle = fill;
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.setLineDash(st === 'unseen' ? [7, 6] : []);
      ctx.strokeStyle = edge;
      ctx.stroke();
      ctx.fillStyle = { here: '#1a1408', seen: '#e3ecef', unseen: '#6f838c' }[st];
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, w / 2, h / 2 + 1);
    };
    draw(state);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
    const k = 0.019; // world units per canvas pixel
    s.scale.set(w * k, h * k, 1);
    s.userData.state = state;
    s.userData.redraw = (st) => { if (st !== s.userData.state) { s.userData.state = st; draw(st); tex.needsUpdate = true; } };
    return s;
  }

  class Atlas {
    constructor(host, world, opts = {}) {
      const THREE = G.THREE;
      this.world = world;
      this.opts = opts; // { onWalk(dir), visited: Set, start }
      this.graph = world.graph();
      this.visited = opts.visited || new Set();
      this.pos = layout(this.graph, opts.start || world.here()).pos;
      this.showAll = true;
      this.current = world.here();
      this.selected = null;
      this.hovered = null;
      this.host = host;
      host.innerHTML = '';
      // renderer and scene
      const canvas = (this.canvas = document.createElement('canvas'));
      canvas.className = 'atlas-canvas';
      host.appendChild(canvas);
      this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: !!opts.preserve });
      this.renderer.setPixelRatio(Math.min(2, G.devicePixelRatio || 1));
      this.renderer.outputColorSpace = THREE.SRGBColorSpace;
      const scene = (this.scene = new THREE.Scene());
      scene.background = new THREE.Color(0x0c1115);
      scene.fog = new THREE.Fog(0x0c1115, 60, 190);
      scene.add(new THREE.HemisphereLight(0xdfe8ff, 0x1a1208, 1.4));
      const sun = new THREE.DirectionalLight(0xffe2b0, 1.6);
      sun.position.set(20, 40, 30);
      scene.add(sun);
      this.camera = new THREE.PerspectiveCamera(42, 1, 0.1, 4000);
      this.controls = new THREE.OrbitControls(this.camera, canvas);
      Object.assign(this.controls, { enableDamping: true, dampingFactor: 0.1, minDistance: 5, maxDistance: 900, maxPolarAngle: Math.PI * 0.49, screenSpacePanning: true, zoomToCursor: true });
      this.controls.addEventListener('change', () => this.wake());
      this.frame = this.frame.bind(this);
      this.build();
      this.ui();
      this.resize();
      new ResizeObserver(() => this.resize()).observe(host);
      this.refresh();
      if (this.pos[this.current]) this.look(this.W(this.current), 22);
    }

    W(r) { // world position of a room
      const [x, y, z] = this.pos[r];
      return new G.THREE.Vector3(x * SX, y * SY, z * SZ);
    }

    build() {
      const THREE = G.THREE;
      const root = (this.root = new THREE.Group());
      this.scene.add(root);
      this.nodes = {};
      const nodeGeo = new THREE.OctahedronGeometry(0.32, 0);
      this.mats = {
        here: new THREE.MeshStandardMaterial({ color: 0xf0c46a, emissive: 0xf0a030, emissiveIntensity: 0.9, flatShading: true }),
        seen: new THREE.MeshStandardMaterial({ color: 0x9fc4d0, emissive: 0x2a4a58, emissiveIntensity: 0.6, flatShading: true }),
        unseen: new THREE.MeshStandardMaterial({ color: 0x3a4a52, emissive: 0x0e161a, flatShading: true, transparent: true, opacity: 0.7 }),
      };
      const hitGeo = new THREE.SphereGeometry(0.9, 8, 6);
      const hitMat = new THREE.MeshBasicMaterial({ visible: false });
      const stemGeo = new THREE.CylinderGeometry(0.02, 0.02, 0.5, 4), stemMat = new THREE.MeshBasicMaterial({ color: 0x3a4a52 });
      this.hits = [];
      for (const id of Object.keys(this.pos).map(Number)) {
        const g = new THREE.Group();
        g.position.copy(this.W(id));
        const gem = new THREE.Mesh(nodeGeo, this.mats.unseen);
        g.add(gem);
        const stem = new THREE.Mesh(stemGeo, stemMat);
        stem.position.y = 0.5;
        g.add(stem);
        const label = plate(this.graph[id].name, 'unseen');
        label.position.y = 0.8 + label.scale.y / 2;
        label.userData.room = id;
        g.add(label);
        const hit = new THREE.Mesh(hitGeo, hitMat);
        hit.userData.room = id;
        g.add(hit);
        this.hits.push(hit, label);
        root.add(g);
        this.nodes[id] = { g, gem, label };
      }
      // passages: one line per connected pair; up and down are the vertical ones
      this.edges = [];
      const seenPair = new Set();
      for (const r of Object.keys(this.pos).map(Number)) {
        for (const e of this.graph[r].exits) {
          if (!this.pos[e.to] || e.to === r) continue;
          const pair = r < e.to ? `${r}-${e.to}` : `${e.to}-${r}`;
          if (seenPair.has(pair)) continue;
          seenPair.add(pair);
          const back = this.graph[e.to].exits.some((b) => b.to === r);
          this.edges.push({ a: r, b: e.to, oneWay: !back, vertical: e.dir === 'up' || e.dir === 'down' });
        }
      }
      const pts = [];
      for (const ed of this.edges) pts.push(this.W(ed.a), this.W(ed.b));
      const lineGeo = new THREE.BufferGeometry().setFromPoints(pts);
      lineGeo.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(pts.length * 3), 3));
      this.lines = new THREE.LineSegments(lineGeo, new THREE.LineBasicMaterial({ vertexColors: true }));
      root.add(this.lines);
      // arrowheads on one-way passages
      const coneGeo = new THREE.ConeGeometry(0.16, 0.45, 8);
      coneGeo.rotateX(Math.PI / 2);
      this.arrows = [];
      for (const ed of this.edges) {
        if (!ed.oneWay) continue;
        const a = this.W(ed.a), b = this.W(ed.b);
        const m = new THREE.Mesh(coneGeo, new THREE.MeshBasicMaterial({ color: 0x6f838c }));
        m.position.copy(a).lerp(b, 0.55);
        m.lookAt(b);
        m.userData.edge = ed;
        root.add(m);
        this.arrows.push(m);
      }
      // a faint grid under each level, with the level's name at its corner
      const byLevel = {};
      for (const r of Object.keys(this.pos)) (byLevel[this.pos[r][1]] = byLevel[this.pos[r][1]] || []).push(+r);
      this.levels = [];
      for (const lv of Object.keys(byLevel).map(Number).sort((a, b) => b - a)) {
        const xs = byLevel[lv].map((r) => this.pos[r][0] * SX), zs = byLevel[lv].map((r) => this.pos[r][2] * SZ);
        const x0 = Math.min(...xs) - 3, x1 = Math.max(...xs) + 3, z0 = Math.min(...zs) - 3, z1 = Math.max(...zs) + 3;
        const size = Math.max(x1 - x0, z1 - z0);
        const grid = new THREE.GridHelper(size, Math.max(2, Math.round(size / SX)), 0x8a6a30, 0x26323a);
        grid.material.transparent = true;
        grid.material.opacity = 0.5;
        grid.material.depthWrite = false;
        grid.position.set((x0 + x1) / 2, lv * SY - 0.35, (z0 + z1) / 2);
        grid.scale.set((x1 - x0) / size, 1, (z1 - z0) / size);
        root.add(grid);
        const name = lv === 0 ? 'LEVEL 0' : lv > 0 ? `LEVEL +${lv}` : `LEVEL ${lv}`;
        const tag = plate(name, 'unseen');
        tag.scale.multiplyScalar(1.3);
        tag.position.set(x0 + tag.scale.x / 2, lv * SY - 0.1, z1 + 0.6);
        root.add(tag);
        this.levels.push({ lv, grid, tag, ids: byLevel[lv] });
      }
      // you-are-here ring
      this.ring = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.05, 8, 40), new THREE.MeshBasicMaterial({ color: 0xf0c46a, transparent: true }));
      this.ring.rotation.x = Math.PI / 2;
      root.add(this.ring);
      this.refresh();
    }

    // Colors, labels and visibility from what you know.
    refresh() {
      const THREE = G.THREE;
      const known = (r) => this.visited.has(r) || r === this.current;
      const near = new Set((this.graph[this.current] || { exits: [] }).exits.filter((e) => e.open !== false).map((e) => e.to));
      for (const [id, n] of Object.entries(this.nodes)) {
        const r = +id, here = r === this.current, seen = known(r);
        const st = here ? 'here' : seen ? 'seen' : 'unseen';
        n.gem.material = this.mats[st];
        n.label.userData.redraw(st);
        n.g.visible = this.showAll || seen;
        n.gem.scale.setScalar(here ? 1.6 : near.has(r) ? 1.2 : 1);
        n.label.material.opacity = r === this.hovered || r === this.selected || here ? 1 : seen ? 0.95 : 0.72;
      }
      const col = this.lines.geometry.attributes.color;
      const c = new THREE.Color();
      this.edges.forEach((ed, i) => {
        const both = known(ed.a) && known(ed.b);
        const show = this.showAll || both;
        const fromHere = ed.a === this.current || ed.b === this.current;
        c.setHex(!show ? 0x0c1115 : fromHere ? 0xffd27a : both ? 0xd7a44a : ed.vertical ? 0x3f6a78 : 0x3a4a52);
        col.setXYZ(i * 2, c.r, c.g, c.b);
        col.setXYZ(i * 2 + 1, c.r, c.g, c.b);
      });
      col.needsUpdate = true;
      for (const m of this.arrows) {
        const ed = m.userData.edge, both = known(ed.a) && known(ed.b);
        m.visible = this.showAll || both;
        m.material.color.setHex(both ? 0xd7a44a : 0x4a5a62);
      }
      for (const L of this.levels) L.grid.visible = L.tag.visible = this.showAll || L.ids.some(known);
      if (this.pos[this.current]) this.ring.position.copy(this.W(this.current));
      this.updateInfo();
      this.wake();
    }

    ui() {
      const bar = document.createElement('div');
      bar.className = 'atlas-bar';
      bar.innerHTML =
        '<button type="button" data-a="me">Center on me</button>' +
        '<button type="button" data-a="fit">Whole map</button>' +
        '<button type="button" data-a="top">Top down</button>' +
        '<label><input type="checkbox" data-a="all" checked /> Show unexplored rooms</label>';
      this.host.appendChild(bar);
      const info = (this.info = document.createElement('div'));
      info.className = 'atlas-info';
      this.host.appendChild(info);
      const help = document.createElement('div');
      help.className = 'atlas-help';
      help.textContent = 'Drag to orbit · right-drag to pan · scroll to zoom · click a room next to yours to walk there';
      this.host.appendChild(help);
      bar.addEventListener('click', (e) => {
        const a = e.target.dataset && e.target.dataset.a;
        if (a === 'me') this.center(this.current);
        if (a === 'fit') this.fit();
        if (a === 'top') this.topDown();
      });
      bar.querySelector('[data-a=all]').addEventListener('change', (e) => { this.showAll = e.target.checked; this.refresh(); });
      const ray = new G.THREE.Raycaster();
      const pick = (e) => {
        const r = this.canvas.getBoundingClientRect();
        ray.setFromCamera({ x: ((e.clientX - r.left) / r.width) * 2 - 1, y: -((e.clientY - r.top) / r.height) * 2 + 1 }, this.camera);
        const hit = ray.intersectObjects(this.hits.filter((h) => h.parent.visible), false)[0];
        return hit ? hit.object.userData.room : null;
      };
      this.pick = pick;
      let down = null;
      this.canvas.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY }; });
      this.canvas.addEventListener('pointerup', (e) => {
        if (!down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 5) { down = null; return; }
        down = null;
        const room = pick(e);
        if (!room) { this.selected = null; this.refresh(); return; }
        const exit = this.exitTo(room);
        if (exit && this.opts.onWalk) { this.opts.onWalk(exit.dir); return; }
        this.selected = room;
        this.refresh();
      });
      this.canvas.addEventListener('pointermove', (e) => {
        if (e.buttons) return;
        const room = pick(e);
        this.canvas.style.cursor = room && this.exitTo(room) ? 'pointer' : 'grab';
        if (room !== this.hovered) { this.hovered = room; this.refresh(); }
      });
    }

    exitTo(room) {
      const g = this.graph[this.current];
      return g && g.exits.find((e) => e.to === room && e.open !== false); // only ways that are open right now
    }

    updateInfo() {
      if (!this.info) return; // not built yet
      const focus = this.selected || this.hovered || this.current;
      const g = focus && this.graph[focus];
      if (!g) { this.info.innerHTML = ''; return; }
      const seen = this.visited.has(focus) || focus === this.current;
      const exits = g.exits.map((e) => `${SHORT[e.dir] || e.dir} → ${this.showAll || this.visited.has(e.to) ? this.graph[e.to].name : '?'}`);
      const lv = this.pos[focus] ? this.pos[focus][1] : 0;
      this.info.innerHTML = `<strong>${esc(g.name)}</strong>${focus === this.current ? ' <span class="atlas-you">you are here</span>' : seen ? '' : ' <span class="atlas-new">not visited yet</span>'}` +
        ` <span class="atlas-lv">level ${lv > 0 ? '+' + lv : lv}</span>` +
        (exits.length ? `<div>${exits.map(esc).join(' · ')}</div>` : '') +
        (this.exitTo(focus) ? '<div class="atlas-hint">Click to walk there.</div>' : '') +
        `<div class="atlas-count">${[...this.visited].filter((r) => this.graph[r]).length} of ${Object.keys(this.graph).length} rooms visited</div>`;
    }

    setCurrent(r) {
      const moved = r !== this.current;
      this.current = r;
      this.selected = null;
      this.refresh();
      if (moved && this.pos[r]) this.glide(this.W(r)); // follow the player around the map
    }

    // Move the camera's focus smoothly to a point, keeping the angle (and optionally a distance).
    glide(target, dist) {
      const c = this.controls;
      const from = c.target.clone();
      const fromOff = this.camera.position.clone().sub(c.target);
      const toOff = dist ? fromOff.clone().setLength(dist) : fromOff.clone();
      const t0 = performance.now();
      this.anim = (now) => {
        const k = Math.min(1, (now - t0) / 550), e = k * k * (3 - 2 * k);
        c.target.copy(from).lerp(target, e);
        this.camera.position.copy(c.target).add(fromOff.clone().lerp(toOff, e));
        if (k >= 1) this.anim = null;
      };
      this.wake();
    }
    center(r, dist = 22) {
      if (this.pos[r]) this.glide(this.W(r), dist);
    }
    // a three-quarter view looking down at a point
    look(target, dist) {
      const THREE = G.THREE;
      this.controls.target.copy(target);
      this.camera.position.copy(target).add(new THREE.Vector3(0.35, 0.8, 1).normalize().multiplyScalar(dist));
      this.controls.update();
      this.wake();
    }
    fit() {
      const THREE = G.THREE;
      const box = new THREE.Box3();
      for (const [id, n] of Object.entries(this.nodes)) if (n.g.visible) box.expandByPoint(this.W(+id));
      if (box.isEmpty()) return;
      const size = box.getSize(new THREE.Vector3());
      this.glide(box.getCenter(new THREE.Vector3()), Math.max(18, Math.max(size.x, size.z * 1.4, size.y * 1.6) * 0.9));
    }
    topDown() {
      const THREE = G.THREE;
      const t = this.controls.target.clone();
      const d = this.camera.position.distanceTo(t);
      this.camera.position.copy(t).add(new THREE.Vector3(0, d, 0.01));
      this.controls.update();
      this.wake();
    }

    resize() {
      const w = this.host.clientWidth, h = this.host.clientHeight;
      if (!w || !h) return;
      this.renderer.setSize(w, h, false);
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.wake();
    }

    // Draw while the map is on screen; stop when it is hidden.
    wake() {
      if (this.running) return;
      this.running = true;
      requestAnimationFrame(this.frame);
    }
    frame(now) {
      if (!this.host.offsetParent) { this.running = false; return; }
      if (this.anim) this.anim(now);
      this.controls.update();
      // depth fog that follows the zoom, so far rooms fade but the whole map never vanishes
      const d = this.camera.position.distanceTo(this.controls.target);
      this.scene.fog.near = d * 0.85;
      this.scene.fog.far = d * 2.6 + 30;
      const k = ((now / 1000) % 1.6) / 1.6;
      this.ring.scale.setScalar(1 + k * 1.6);
      this.ring.material.opacity = 0.9 * (1 - k);
      const n = this.nodes[this.current];
      if (n) n.gem.rotation.y = now / 800;
      this.renderer.render(this.scene, this.camera);
      requestAnimationFrame(this.frame);
    }

    draw() { this.wake(); } // the page calls this after changes; drawing is continuous while shown
  }

  function esc(s) { return String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]); }

  POV.Atlas = Atlas;
  POV.atlasLayout = layout;
})(globalThis);
