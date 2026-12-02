// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Sachin Shankar. Part of POVork; see LICENSE and NOTICE.
//
// Fixtures, built by hand in code: the small mailbox, the front door and its lion knocker, the
// pile of leaves, the grating, the trophy case, the rug, the trap door, the mirror and the dam's
// control panel. Object fixtures replace builders in POV.items; room fixtures replace entries in
// POV.props. Each keeps the open and closed states and the anchor points the view relies on
// (the mailbox slot, the trophy case shelves, the grating and trap door hinges).
(function (G) {
  'use strict';
  const POV = (G.POV = G.POV || {});
  const T = () => G.THREE;
  const H = () => POV.charHelpers;
  const mat = (c, o) => H().mat(c, o);
  function put(g, geo, material, x = 0, y = 0, z = 0) {
    const m = new (T().Mesh)(geo, material);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    g.add(m);
    return m;
  }
  const grp = (x = 0, y = 0, z = 0) => { const g = new (T().Group)(); g.position.set(x, y, z); return g; };
  const boxG = (w, h, d) => new (T().BoxGeometry)(w, h, d);
  const painted = {};
  function paint(key, w, h, draw) {
    if (!painted[key]) {
      const THREE = T(), c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      draw(c.getContext('2d'), w, h, H().rand(key.length * 7907 + 11));
      painted[key] = new THREE.CanvasTexture(c);
      painted[key].colorSpace = THREE.SRGBColorSpace;
      painted[key].anisotropy = 4;
    }
    return painted[key];
  }
  const iron = () => mat(0x2c2d30, { m: 0.55, r: 0.55 });
  const brass = () => mat(0xc49a3c, { m: 0.6, r: 0.34 });
  // Wood planks with dark grooves between them; w x h, boards run vertically.
  function planks(key, n, base, line) {
    return paint(key, 256, 512, (c, w, h, r) => {
      const bw = w / n;
      for (let i = 0; i < n; i++) {
        c.fillStyle = base[i % base.length];
        c.fillRect(i * bw, 0, bw, h);
        c.globalAlpha = 0.35;
        for (let k = 0; k < 26; k++) { // grain
          c.strokeStyle = r() > 0.5 ? line : '#00000040';
          c.lineWidth = 1 + r() * 1.5;
          const x = i * bw + r() * bw;
          c.beginPath();
          c.moveTo(x, 0);
          for (let y = 0; y <= h; y += 32) c.lineTo(x + Math.sin(y * 0.02 + k) * 3, y);
          c.stroke();
        }
        c.globalAlpha = 1;
        c.fillStyle = '#1a120a';
        c.fillRect(i * bw, 0, 3, h); // the groove
      }
    });
  }

  // ---- small mailbox --------------------------------------------------------------------------
  // A rural mailbox: an arched metal box on a wooden post, a red flag on its side.
  function mailbox(o = {}) {
    const THREE = T(), g = grp();
    const wood = mat(0x6b4a2c, { r: 0.85, detail: 'rough_wood' });
    const paintM = mat(0xdfe2e4, { m: 0.35, r: 0.45, double: true }), trim = mat(0x8f969c, { m: 0.5, r: 0.4 });
    put(g, boxG(0.11, 1.08, 0.11), wood, 0, 0.54, 0); // post
    put(g, boxG(0.16, 0.05, 0.42), wood, 0, 1.03, 0); // the board it sits on
    for (let i = 0; i < 9; i++) { // grass around the foot of the post
      const blade = put(g, new THREE.ConeGeometry(0.012, 0.16 + (i % 3) * 0.05, 3), mat(0x5f8a3a, { r: 0.8 }), Math.cos(i * 2.4) * 0.08, 0.08, Math.sin(i * 2.4) * 0.08);
      blade.rotation.set(Math.sin(i) * 0.3, 0, Math.cos(i * 1.7) * 0.3);
    }
    const box = grp(0, 1.15, 0);
    const len = 0.5, wdt = 0.24;
    put(box, boxG(wdt, 0.12, len), paintM, 0, -0.04, 0);
    const arch = put(box, new THREE.CylinderGeometry(wdt / 2, wdt / 2, len, 22, 1, false, -Math.PI / 2, Math.PI), paintM, 0, 0.02, 0);
    arch.rotation.x = Math.PI / 2;
    const back = put(box, new THREE.CircleGeometry(wdt / 2, 22, 0, Math.PI), paintM, 0, 0.02, -len / 2);
    back.rotation.y = Math.PI;
    put(box, boxG(wdt, 0.12, 0.004), paintM, 0, -0.04, -len / 2);
    for (const z of [-0.16, 0.0, 0.16]) { // pressed ribs across the top
      put(box, new THREE.TorusGeometry(wdt / 2 + 0.001, 0.0028, 4, 20, Math.PI), trim, 0, 0.02, z);
    }
    // the door, hinged along the bottom edge
    const door = grp(0, -0.1, len / 2 + 0.004);
    put(door, boxG(wdt + 0.012, 0.125, 0.008), paintM, 0, 0.0625, 0);
    put(door, new THREE.CircleGeometry(wdt / 2 + 0.006, 22, 0, Math.PI), paintM, 0, 0.122, 0.001).material.side = THREE.DoubleSide;
    put(door, boxG(0.05, 0.018, 0.025), trim, 0, 0.17, 0.014); // latch handle
    door.rotation.x = o.open ? 1.35 : 0;
    box.add(door);
    // the red flag on its pivot
    const flag = grp(wdt / 2 + 0.012, -0.02, -0.08);
    put(flag, new THREE.CylinderGeometry(0.012, 0.012, 0.01, 10), trim, 0, 0, 0).rotation.z = Math.PI / 2;
    const red = mat(0xc8262a, { m: 0.25, r: 0.4 });
    put(flag, boxG(0.008, 0.26, 0.022), red, 0, 0.12, 0);
    put(flag, boxG(0.008, 0.075, 0.12), red, 0, 0.215, 0.06);
    flag.rotation.x = -0.15;
    box.add(flag);
    g.add(box);
    g.userData.slot = [0, 1.15, 0];
    return g;
  }

  // ---- front door with a lion knocker ----------------------------------------------------------
  // Faces +z, standing on y = 0, 1.5 m wide and 2.6 m tall. The house boards it over.
  function frontDoor() {
    const THREE = T(), g = grp();
    const wm = mat(0xffffff, { r: 0.75 });
    wm.map = planks('door-planks', 6, ['#6e4a2a', '#76502e', '#684526', '#7a5532'], '#3a2410');
    put(g, boxG(1.5, 2.6, 0.08), wm, 0, 1.3, 0);
    const stone = mat(0x8c867c, { r: 0.9, detail: 'stone_wall' });
    for (const s of [-1, 1]) for (let i = 0; i < 6; i++) put(g, boxG(0.22, 0.42, 0.16), stone, s * (0.86 + (i % 2) * 0.03), 0.22 + i * 0.44, -0.02); // dressed stones around it
    for (let i = 0; i < 5; i++) put(g, boxG(0.42, 0.2, 0.16), stone, -0.86 + i * 0.43, 2.72, -0.02);
    const fe = iron();
    for (const y of [0.45, 2.15]) { // strap hinges with arrow ends
      put(g, boxG(1.05, 0.07, 0.015), fe, -0.2, y, 0.05);
      const tip = put(g, new THREE.CylinderGeometry(0.06, 0.06, 0.015, 3), fe, 0.35, y, 0.05);
      tip.rotation.set(Math.PI / 2, 0, -Math.PI / 2);
      for (const x of [-0.6, -0.3, 0, 0.25]) put(g, new THREE.SphereGeometry(0.014, 6, 4), fe, x, y, 0.06);
    }
    const handle = put(g, new THREE.TorusGeometry(0.06, 0.012, 6, 14, Math.PI), fe, 0.5, 1.2, 0.06); // pull handle
    handle.rotation.z = -Math.PI / 2;
    put(g, boxG(0.05, 0.18, 0.012), fe, 0.5, 1.2, 0.045);
    // the lion: a brass head with a mane, a ring held in its jaws
    const lion = grp(0, 1.32, 0.06), b = brass();
    put(lion, new THREE.SphereGeometry(0.09, 14, 10), b, 0, 0, 0).scale.set(1, 1, 0.45);
    for (let i = 0; i < 14; i++) { // the mane
      const a = (i / 14) * Math.PI * 2;
      const lock = put(lion, new THREE.ConeGeometry(0.03, 0.06, 5), b, Math.cos(a) * 0.088, Math.sin(a) * 0.088, -0.005);
      lock.rotation.z = a - Math.PI / 2;
      lock.scale.z = 0.5;
    }
    put(lion, new THREE.SphereGeometry(0.052, 12, 8), b, 0, -0.005, 0.03).scale.set(1, 1.05, 0.7); // face
    put(lion, new THREE.SphereGeometry(0.024, 8, 6), b, 0, -0.028, 0.065).scale.set(1.2, 0.8, 0.8); // muzzle
    for (const s of [-1, 1]) {
      put(lion, new THREE.SphereGeometry(0.009, 6, 5), mat(0x2a1e0a, { r: 0.5 }), 0.02 * s, 0.015, 0.068);
      put(lion, new THREE.SphereGeometry(0.018, 8, 6), b, 0.06 * s, 0.06, 0.012); // ears
    }
    const ring = put(lion, new THREE.TorusGeometry(0.075, 0.012, 8, 24), b, 0, -0.1, 0.06);
    ring.rotation.x = -0.25;
    g.add(lion);
    return g;
  }

  // ---- pile of leaves -----------------------------------------------------------------------------
  let leafGeo = null;
  function leaf() {
    if (leafGeo) return leafGeo;
    const THREE = T(), s = new THREE.Shape();
    s.moveTo(0, -0.06);
    s.quadraticCurveTo(0.05, -0.03, 0.045, 0.02);
    s.lineTo(0.02, 0.025);
    s.lineTo(0.03, 0.055);
    s.lineTo(0.0, 0.04);
    s.lineTo(-0.03, 0.055);
    s.lineTo(-0.02, 0.025);
    s.lineTo(-0.045, 0.02);
    s.quadraticCurveTo(-0.05, -0.03, 0, -0.06);
    leafGeo = new THREE.ShapeGeometry(s, 4);
    return leafGeo;
  }
  const FALL = [0xd9541c, 0xe8862a, 0xc23a1a, 0xe9b23a, 0x9a4a1e, 0xb8661e, 0x7a3a18, 0xd8962a];
  // surface(q): the height of the heap at distance q from its middle (for leaves lying on a mound)
  function leafHeap(n, radius, height, seed, flat = false, surface = null) {
    const THREE = T(), r = H().rand(seed), d = new THREE.Object3D();
    const im = new THREE.InstancedMesh(leaf(), new THREE.MeshStandardMaterial({ roughness: 0.8, side: THREE.DoubleSide }), n);
    const c = new THREE.Color();
    for (let i = 0; i < n; i++) {
      const a = r() * Math.PI * 2, q = Math.sqrt(r()) * radius;
      const y = flat ? 0.012 + r() * 0.01 : surface ? surface(q) + 0.006 + r() * 0.03 : 0.01 + height * Math.pow(1 - q / radius, 1.3) * (0.55 + r() * 0.45);
      d.position.set(Math.cos(a) * q, y, Math.sin(a) * q);
      d.rotation.set(-Math.PI / 2 + (r() - 0.5) * (flat ? 0.3 : 1.4), (r() - 0.5) * 0.8, r() * Math.PI * 2);
      d.scale.setScalar(0.8 + r() * 0.9);
      d.updateMatrix();
      im.setMatrixAt(i, d.matrix);
      im.setColorAt(i, c.setHex(FALL[Math.floor(r() * FALL.length)]).multiplyScalar(0.8 + r() * 0.35));
    }
    im.castShadow = !flat;
    im.receiveShadow = true;
    im.frustumCulled = false;
    return im;
  }
  function leafPile() {
    const THREE = T(), g = grp();
    const R = 0.62, Hm = 0.26;
    put(g, new THREE.SphereGeometry(R, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2), mat(0x5a2e12, { r: 1 }), 0, 0, 0).scale.y = Hm / R; // the mound under the top layer
    const surface = (q) => (q < R ? Hm * Math.sqrt(1 - (q / R) * (q / R)) : 0);
    g.add(leafHeap(900, 0.74, 0, 17, false, surface));
    g.add(leafHeap(260, 0.7, 0, 29, false, (q) => surface(q) + 0.02)); // a second, looser layer on top
    for (let i = 0; i < 5; i++) { // twigs poking out
      const t = put(g, new THREE.CylinderGeometry(0.006, 0.01, 0.3 + (i % 3) * 0.12, 5), mat(0x4a3220, { r: 0.9 }), Math.cos(i * 1.9) * 0.4, 0.14, Math.sin(i * 1.9) * 0.4);
      t.rotation.set(Math.sin(i) * 1.2, i, Math.PI / 2 - 0.3);
    }
    return g;
  }

  // ---- grating -------------------------------------------------------------------------------------
  // Set in the ground: a riveted iron frame and round bars, hinged on one side, padlocked on the other.
  function grating(o = {}) {
    const THREE = T(), g = grp(), fe = iron();
    const frame = grp();
    for (const [w, d, x, z] of [[1.44, 0.12, 0, -0.66], [1.44, 0.12, 0, 0.66], [0.12, 1.44, -0.66, 0], [0.12, 1.44, 0.66, 0]]) {
      put(frame, boxG(w, 0.07, d), fe, x, 0, z);
    }
    for (let i = -3; i <= 3; i++) {
      const bar = put(frame, new THREE.CylinderGeometry(0.022, 0.022, 1.3, 8), fe, i * 0.18, 0.015, 0);
      bar.rotation.x = Math.PI / 2;
    }
    for (const z of [-0.33, 0, 0.33]) put(frame, boxG(1.3, 0.05, 0.05), fe, 0, 0.0, z); // cross straps under the bars
    for (const sx of [-1, 1]) for (const sz of [-1, 0, 1]) put(frame, new THREE.SphereGeometry(0.02, 6, 4), mat(0x4a4b4e, { m: 0.6, r: 0.4 }), 0.66 * sx, 0.04, sz * 0.6); // rivets
    // hasp and padlock on the free side
    put(frame, boxG(0.1, 0.08, 0.16), fe, 0.66, 0.05, 0);
    const lock = grp(0.73, 0.02, 0);
    put(lock, boxG(0.05, 0.09, 0.1), brass(), 0, 0, 0);
    const shackle = put(lock, new THREE.TorusGeometry(0.035, 0.008, 6, 14, Math.PI), mat(0x9aa0a6, { m: 0.6, r: 0.3 }), 0, 0.045, 0);
    shackle.rotation.y = Math.PI / 2;
    if (!o.open) frame.add(lock);
    const hinge = grp(-0.72, 0.035, 0);
    frame.position.x = 0.72;
    hinge.add(frame);
    hinge.rotation.z = o.open ? 1.9 : 0;
    g.add(hinge);
    put(g, boxG(1.6, 0.03, 1.6), mat(0x6a645a, { r: 0.95, detail: 'stone_wall' }), 0, -0.012, 0); // the stone collar it sits in
    const hole = put(g, new THREE.PlaneGeometry(1.3, 1.3), mat(0x040404), 0, 0.006, 0);
    hole.rotation.x = -Math.PI / 2;
    return g;
  }

  // ---- trophy case -----------------------------------------------------------------------------------
  // A carved cabinet: plinth with scrolled feet, glazed doors, a shelf inside, a cornice on top.
  function trophyCase(o = {}) {
    const THREE = T(), g = grp();
    const wood = mat(0x5e331a, { r: 0.5, detail: 'rough_wood' }), dark = mat(0x3e2110, { r: 0.55 });
    const glass = mat(0xd6ecf6, { op: 0.16, r: 0.04, m: 0.1 });
    glass.depthWrite = false;
    const b = brass();
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { // scrolled feet
      const foot = put(g, new THREE.TorusGeometry(0.055, 0.03, 8, 14, Math.PI * 1.2), wood, sx * 1.0, 0.07, sz * 0.27);
      foot.rotation.set(0, sz > 0 ? 0 : Math.PI, sx * 0.4 + Math.PI / 2);
    }
    put(g, boxG(2.2, 0.46, 0.7), wood, 0, 0.37, 0); // plinth
    for (const x of [-0.55, 0.55]) put(g, boxG(0.9, 0.3, 0.02), dark, x, 0.37, 0.355); // panels in the plinth
    put(g, boxG(2.28, 0.05, 0.76), dark, 0, 0.6, 0);
    put(g, boxG(2.1, 0.03, 0.6), mat(0x7a4a28, { r: 0.6 }), 0, 0.62, 0); // bottom of the case
    put(g, boxG(2.1, 0.03, 0.6), mat(0x7a4a28, { r: 0.6 }), 0, 1.3, 0); // the shelf
    put(g, boxG(2.16, 1.46, 0.02), dark, 0, 1.35, -0.33); // back
    for (const x of [-1.06, 0, 1.06]) put(g, boxG(x ? 0.08 : 0.05, 1.46, 0.08), wood, x, 1.35, 0.31); // front stiles
    for (const x of [-1.06, 1.06]) put(g, boxG(0.08, 1.46, 0.08), wood, x, 1.35, -0.31);
    for (const x of [-1.06, 1.06]) put(g, boxG(0.02, 1.4, 0.58), glass, x, 1.35, 0); // glass sides
    // the glazed doors; the right one swings open
    const glazed = (parent) => {
      put(parent, boxG(1.0, 1.4, 0.015), glass, 0, 0, 0);
      for (const y of [-0.69, 0.69]) put(parent, boxG(1.0, 0.04, 0.03), wood, 0, y, 0);
      for (const x of [-0.48, 0.48]) put(parent, boxG(0.04, 1.4, 0.03), wood, x, 0, 0);
      put(parent, boxG(1.0, 0.025, 0.025), wood, 0, 0.23, 0); // a glazing bar
    };
    const left = grp(-0.53, 1.35, 0.33);
    glazed(left);
    g.add(left);
    const pivot = grp(1.03, 1.35, 0.33), right = grp(-0.5, 0, 0);
    glazed(right);
    put(right, new THREE.SphereGeometry(0.018, 8, 6), b, -0.44, 0, 0.03); // knob
    pivot.add(right);
    pivot.rotation.y = o.open ? 1.25 : 0;
    g.add(pivot);
    // cornice with a carved crest
    put(g, boxG(2.3, 0.08, 0.78), wood, 0, 2.11, 0);
    put(g, boxG(2.2, 0.08, 0.72), dark, 0, 2.04, 0);
    const crest = new THREE.Shape();
    crest.moveTo(-0.55, 0);
    crest.quadraticCurveTo(-0.3, 0.05, -0.18, 0.16);
    crest.quadraticCurveTo(0, 0.3, 0.18, 0.16);
    crest.quadraticCurveTo(0.3, 0.05, 0.55, 0);
    crest.lineTo(-0.55, 0);
    put(g, new THREE.ExtrudeGeometry(crest, { depth: 0.05, bevelEnabled: true, bevelSize: 0.01, bevelThickness: 0.01, bevelSegments: 1 }), wood, 0, 2.15, 0.3);
    put(g, new THREE.SphereGeometry(0.05, 12, 8), b, 0, 2.38, 0.33);
    put(g, boxG(0.5, 0.1, 0.02), b, 0, 0.4, 0.365); // brass nameplate
    // a soft light inside, so the trophies read through the glass
    const glow = new THREE.PointLight(0xffe2b0, 1.6, 2.2, 2);
    glow.position.set(0, 1.9, 0.05);
    g.add(glow);
    g.userData.shelves = [0.64, 1.32];
    g.userData.width = 2;
    return g;
  }

  // ---- rug ---------------------------------------------------------------------------------------------
  function rug() {
    const THREE = T(), g = grp();
    const tex = paint('oriental-rug', 768, 512, (c, w, h, r) => {
      c.fillStyle = '#7a1e22';
      c.fillRect(0, 0, w, h);
      const band = (inset, color, wdt) => { c.strokeStyle = color; c.lineWidth = wdt; c.strokeRect(inset, inset, w - inset * 2, h - inset * 2); };
      band(10, '#e6d3a8', 6); band(26, '#1f3a6e', 24); band(48, '#e6d3a8', 4);
      for (let x = 40; x < w - 30; x += 22) for (const y of [26, h - 26]) { c.fillStyle = (x / 22) % 2 ? '#d8a23a' : '#e6d3a8'; c.beginPath(); c.arc(x, y, 5, 0, 7); c.fill(); } // border beads
      for (let y = 40; y < h - 30; y += 22) for (const x of [26, w - 26]) { c.fillStyle = (y / 22) % 2 ? '#d8a23a' : '#e6d3a8'; c.beginPath(); c.arc(x, y, 5, 0, 7); c.fill(); }
      c.fillStyle = '#1b2f58'; // the field
      c.fillRect(60, 60, w - 120, h - 120);
      const lozenge = (cx, cy, rx, ry, col) => { c.fillStyle = col; c.beginPath(); c.moveTo(cx - rx, cy); c.lineTo(cx - rx * 0.5, cy - ry); c.lineTo(cx + rx * 0.5, cy - ry); c.lineTo(cx + rx, cy); c.lineTo(cx + rx * 0.5, cy + ry); c.lineTo(cx - rx * 0.5, cy + ry); c.closePath(); c.fill(); };
      lozenge(w / 2, h / 2, 200, 140, '#e6d3a8'); // the central medallion
      lozenge(w / 2, h / 2, 176, 118, '#9a2a26');
      lozenge(w / 2, h / 2, 120, 80, '#e6d3a8');
      lozenge(w / 2, h / 2, 96, 60, '#1f3a6e');
      for (let i = 0; i < 8; i++) { // a rosette in the middle
        const a = (i / 8) * Math.PI * 2;
        c.fillStyle = i % 2 ? '#d8a23a' : '#c8462a';
        c.beginPath(); c.ellipse(w / 2 + Math.cos(a) * 26, h / 2 + Math.sin(a) * 26, 18, 8, a, 0, 7); c.fill();
      }
      c.fillStyle = '#e6d3a8'; c.beginPath(); c.arc(w / 2, h / 2, 14, 0, 7); c.fill();
      for (const [x, y] of [[110, 110], [w - 110, 110], [110, h - 110], [w - 110, h - 110]]) { // corner pieces
        c.fillStyle = '#9a2a26'; c.beginPath(); c.arc(x, y, 34, 0, 7); c.fill();
        c.fillStyle = '#d8a23a'; c.beginPath(); c.arc(x, y, 16, 0, 7); c.fill();
      }
      for (let i = 0; i < 70; i++) { // small flowers scattered over the field
        const x = 70 + r() * (w - 140), y = 70 + r() * (h - 140);
        if (Math.abs((x - w / 2) / 210) + Math.abs((y - h / 2) / 150) < 1) continue;
        c.fillStyle = ['#c8462a', '#d8a23a', '#e6d3a8', '#3f8a7a'][i % 4];
        c.beginPath(); c.arc(x, y, 4 + r() * 4, 0, 7); c.fill();
      }
      c.globalAlpha = 0.12; // worn patches
      for (let i = 0; i < 30; i++) { c.fillStyle = '#e6d3a8'; c.beginPath(); c.ellipse(r() * w, r() * h, 20 + r() * 50, 8 + r() * 20, r() * 3, 0, 7); c.fill(); }
      c.globalAlpha = 1;
    });
    const rm = mat(0xffffff, { r: 0.95, double: true });
    rm.map = tex;
    put(g, new THREE.PlaneGeometry(2.8, 1.8), rm, 0, 0.012, 0).rotation.x = -Math.PI / 2;
    const fringe = new THREE.InstancedMesh(boxG(0.012, 0.004, 0.09), mat(0xe9dcbc, { r: 0.9 }), 90), d = new THREE.Object3D();
    for (let i = 0; i < 90; i++) {
      const s = i < 45 ? -1 : 1, k = i % 45;
      d.position.set(s * 1.44, 0.013, -0.86 + (k / 44) * 1.72);
      d.rotation.set(0, Math.PI / 2 + Math.sin(i * 3.1) * 0.15, 0);
      d.updateMatrix();
      fringe.setMatrixAt(i, d.matrix);
    }
    fringe.receiveShadow = true;
    g.add(fringe);
    return g;
  }

  // ---- trap door ----------------------------------------------------------------------------------------
  function trapDoor(o = {}) {
    const THREE = T(), g = grp(), fe = iron();
    const wm = mat(0xffffff, { r: 0.8 });
    wm.map = planks('trap-planks', 5, ['#5a3a22', '#62402a', '#553620'], '#2a1a0c');
    const door = grp();
    put(door, boxG(1.3, 1.3, 0.05), wm, 0, 0, 0);
    for (const y of [-0.42, 0.42]) { // two iron straps with hinge knuckles
      put(door, boxG(1.36, 0.08, 0.014), fe, 0, y, 0.032);
      for (const x of [-0.5, -0.2, 0.1, 0.4]) put(door, new THREE.SphereGeometry(0.014, 6, 4), fe, x, y, 0.04);
      put(door, new THREE.CylinderGeometry(0.03, 0.03, 0.12, 10), fe, -0.66, y, 0.0).rotation.z = 0;
    }
    put(door, new THREE.CylinderGeometry(0.06, 0.06, 0.012, 14), fe, 0.42, 0, 0.032).rotation.x = Math.PI / 2; // ring plate
    const ring = put(door, new THREE.TorusGeometry(0.075, 0.013, 8, 20), fe, 0.42, -0.05, 0.05);
    ring.rotation.x = -0.4;
    if (!o.open) {
      door.rotation.x = -Math.PI / 2;
      door.position.y = 0.026;
      door.rotation.z = Math.PI / 2; // hinge side toward -z
      g.add(door);
    } else {
      const hole = put(g, new THREE.PlaneGeometry(1.3, 1.3), mat(0x030303), 0, 0.01, 0);
      hole.rotation.x = -Math.PI / 2;
      door.position.set(0, 0.65, -0.68);
      door.rotation.set(-0.15, 0, Math.PI / 2);
      g.add(door);
      for (let i = 0; i < 4; i++) put(g, boxG(1.0, 0.04, 0.22), mat(0x4a3220, { r: 0.85 }), 0, -0.25 - i * 0.28, -0.4 + i * 0.26); // the top of the stairs down
    }
    return g;
  }

  // ---- the mirror -----------------------------------------------------------------------------------------
  function bigMirror(s, look) {
    const THREE = T();
    const [sx, sz] = POV.SIDE[s.side || 's'];
    const g = grp(sx * (look.size[0] / 2 - 0.1), 0, sz * (look.size[2] / 2 - 0.1));
    g.rotation.y = POV.faceIn(s.side || 's');
    const gilt = mat(0xb8902e, { m: 0.6, r: 0.36 }), dark = mat(0x5a4018, { m: 0.4, r: 0.5 });
    const W = 3.6, Hh = 2.6, cy = 1.75;
    const streaks = paint('mirror-glass', 256, 192, (c, w, h, r) => {
      const grd = c.createLinearGradient(0, 0, w, h);
      grd.addColorStop(0, '#5f6f7a'); grd.addColorStop(0.5, '#8c9ca6'); grd.addColorStop(1, '#4a5660');
      c.fillStyle = grd;
      c.fillRect(0, 0, w, h);
      c.globalAlpha = 0.35;
      for (let i = 0; i < 7; i++) { // diagonal reflections
        c.fillStyle = '#e6f2f8';
        const x = r() * w * 1.4 - w * 0.2, bw = 6 + r() * 22;
        c.beginPath(); c.moveTo(x, 0); c.lineTo(x + bw, 0); c.lineTo(x + bw - h * 0.7, h); c.lineTo(x - h * 0.7, h); c.fill();
      }
      c.globalAlpha = 1;
    });
    let glass;
    if (THREE.Reflector) {
      // a real mirror: the room is drawn again from the mirrored point of view, every frame
      const dpr = Math.min(2, G.devicePixelRatio || 1);
      const preset = POV.settings && POV.settings.preset ? POV.settings.preset() : 'high';
      const res = Math.round(Math.min(preset === 'low' ? 512 : preset === 'medium' ? 768 : 1280, (G.innerWidth || 1280) * dpr * 0.75));
      glass = new THREE.Reflector(new THREE.PlaneGeometry(W, Hh), { clipBias: 0.003, textureWidth: res, textureHeight: Math.round((res * Hh) / W), color: 0xe2e8ec });
      glass.position.set(0, cy, 0.06);
      g.add(glass);
      // a faint sheen and old silvering on the glass, so it still reads as glass
      const sheen = put(g, new THREE.PlaneGeometry(W, Hh), new THREE.MeshBasicMaterial({ map: streaks, transparent: true, opacity: 0.1, blending: THREE.AdditiveBlending, depthWrite: false }), 0, cy, 0.066);
      sheen.castShadow = false;
      sheen.userData.noShadowCast = true;
    } else {
      const glassM = new THREE.MeshStandardMaterial({ color: 0xffffff, map: streaks, emissive: 0xffffff, emissiveMap: streaks, emissiveIntensity: 0.35, metalness: 0.85, roughness: 0.08 });
      glass = put(g, new THREE.PlaneGeometry(W, Hh), glassM, 0, cy, 0.06);
    }
    glass.userData.mirror = true;
    put(g, boxG(W + 0.1, Hh + 0.1, 0.06), dark, 0, cy, 0.02);
    // a molded frame: an outer roll and an inner bead
    for (const [w, h, t, z] of [[W + 0.5, Hh + 0.5, 0.16, 0.08], [W + 0.16, Hh + 0.16, 0.06, 0.1]]) {
      for (const y of [-1, 1]) { const bar = put(g, new THREE.CylinderGeometry(t / 2, t / 2, w, 10), gilt, 0, cy + (y * h) / 2, z); bar.rotation.z = Math.PI / 2; }
      for (const x of [-1, 1]) put(g, new THREE.CylinderGeometry(t / 2, t / 2, h, 10), gilt, (x * w) / 2, cy, z);
    }
    for (const x of [-1, 1]) for (const y of [-1, 1]) { // carved corners
      put(g, new THREE.SphereGeometry(0.14, 12, 8), gilt, (x * (W + 0.5)) / 2, cy + (y * (Hh + 0.5)) / 2, 0.1).scale.z = 0.5;
      const scroll = put(g, new THREE.TorusGeometry(0.12, 0.03, 6, 14, Math.PI * 1.4), gilt, (x * (W + 0.2)) / 2, cy + (y * (Hh + 0.2)) / 2, 0.13);
      scroll.rotation.z = Math.atan2(y, x) + 1.2;
    }
    // the crest: scrolls rising to a shell
    const crest = grp(0, cy + Hh / 2 + 0.28, 0.1);
    for (const sgn of [-1, 1]) { const sc = put(crest, new THREE.TorusGeometry(0.2, 0.04, 6, 18, Math.PI * 1.3), gilt, sgn * 0.28, 0.05, 0); sc.rotation.z = sgn > 0 ? 0.2 : Math.PI - 0.2 + Math.PI * 0.0; sc.scale.x = sgn; }
    const shell = put(crest, new THREE.SphereGeometry(0.18, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), gilt, 0, 0.12, 0);
    shell.scale.set(1, 1.2, 0.4);
    for (let i = 0; i < 7; i++) { const rib = put(crest, boxG(0.02, 0.2, 0.04), dark, Math.sin((i - 3) * 0.32) * 0.1, 0.2, 0.06); rib.rotation.z = -(i - 3) * 0.32; }
    g.add(crest);
    put(g, new THREE.SphereGeometry(0.12, 10, 8), gilt, 0, cy - Hh / 2 - 0.3, 0.1).scale.set(1.8, 1, 0.5); // a pendant below
    // a candle sconce at each side, as in the room's description of torchlight
    for (const sgn of [-1, 1]) {
      const sconce = grp(sgn * (W / 2 + 0.75), 2.0, 0.12);
      put(sconce, boxG(0.08, 0.3, 0.04), dark, 0, 0, 0);
      put(sconce, new THREE.CylinderGeometry(0.06, 0.03, 0.06, 10), gilt, 0, 0.12, 0.08);
      put(sconce, new THREE.CylinderGeometry(0.025, 0.025, 0.16, 10), mat(0xefe6cc, { r: 0.5 }), 0, 0.23, 0.08);
      put(sconce, new THREE.ConeGeometry(0.02, 0.06, 8), mat(0xffa030, { e: 0xff8a20, ei: 1.6, op: 0.6 }), 0, 0.34, 0.08).castShadow = false;
      const l = new THREE.PointLight(0xffb060, 3, 4, 2);
      l.position.set(0, 0.36, 0.2);
      sconce.add(l);
      g.add(sconce);
    }
    return g;
  }

  // ---- the dam's control panel ------------------------------------------------------------------------------
  // A riveted steel cabinet: a pressure gauge, rows of colored buttons and lamps, a lever, and the
  // large metal bolt with the small green plastic bubble directly above it.
  function controlPanel(s) {
    const THREE = T(), g = grp(s.at[0], 0, s.at[1]);
    const steel = mat(0x7d848b, { m: 0.5, r: 0.45, detail: 'rust' }), dark = mat(0x3c4146, { m: 0.5, r: 0.5 });
    put(g, boxG(1.6, 1.25, 0.6), steel, 0, 0.625, 0);
    put(g, boxG(1.66, 0.06, 0.66), dark, 0, 1.28, 0);
    put(g, boxG(1.66, 0.1, 0.66), dark, 0, 0.05, 0);
    for (const x of [-0.78, 0.78]) for (const y of [0.15, 0.6, 1.15]) put(g, new THREE.SphereGeometry(0.018, 6, 4), dark, x, y, 0.305); // rivets
    // the gauge
    const dial = paint('gauge', 128, 128, (c, w, h) => {
      c.fillStyle = '#efe9dc'; c.beginPath(); c.arc(64, 64, 62, 0, 7); c.fill();
      c.strokeStyle = '#222'; c.lineWidth = 3;
      for (let i = 0; i <= 10; i++) { const a = Math.PI * 0.75 + (i / 10) * Math.PI * 1.5; c.beginPath(); c.moveTo(64 + Math.cos(a) * 50, 64 + Math.sin(a) * 50); c.lineTo(64 + Math.cos(a) * 58, 64 + Math.sin(a) * 58); c.stroke(); }
      c.strokeStyle = '#c0281e'; c.lineWidth = 6; c.beginPath(); c.arc(64, 64, 54, Math.PI * 1.95, Math.PI * 2.25); c.stroke(); // the red zone
      c.strokeStyle = '#111'; c.lineWidth = 4; c.beginPath(); c.moveTo(64, 64); c.lineTo(64 + Math.cos(-0.9) * 46, 64 + Math.sin(-0.9) * 46); c.stroke();
      c.fillStyle = '#111'; c.beginPath(); c.arc(64, 64, 6, 0, 7); c.fill();
    });
    const face = mat(0xffffff, { r: 0.4 });
    face.map = dial;
    put(g, new THREE.CylinderGeometry(0.17, 0.17, 0.05, 28), dark, -0.45, 0.98, 0.31).rotation.x = Math.PI / 2;
    put(g, new THREE.CircleGeometry(0.15, 28), face, -0.45, 0.98, 0.337);
    // buttons, three rows of four
    const cols = [0xd8262a, 0x2aa84a, 0x2a5ad8, 0xe8c22a, 0xe8742a, 0xd8262a];
    for (let row = 0; row < 3; row++) for (let i = 0; i < 4; i++) {
      put(g, new THREE.CylinderGeometry(0.035, 0.035, 0.012, 14), dark, -0.62 + i * 0.12, 0.66 - row * 0.12, 0.306).rotation.x = Math.PI / 2;
      const c = cols[(row * 4 + i) % cols.length];
      put(g, new THREE.CylinderGeometry(0.028, 0.03, 0.03, 14), mat(c, { r: 0.35, e: c, ei: 0.25 }), -0.62 + i * 0.12, 0.66 - row * 0.12, 0.322).rotation.x = Math.PI / 2;
    }
    // a strip of indicator lamps
    put(g, boxG(0.55, 0.08, 0.02), dark, -0.45, 0.2, 0.31);
    [0xd8262a, 0xe8742a, 0xe8c22a, 0x2aa84a, 0x2a5ad8].forEach((c, i) => put(g, boxG(0.08, 0.04, 0.01), mat(c, { e: c, ei: 0.9 }), -0.65 + i * 0.1, 0.2, 0.322));
    // a lever switch
    put(g, boxG(0.1, 0.22, 0.04), dark, 0.05, 0.62, 0.31);
    const lever = put(g, new THREE.CylinderGeometry(0.014, 0.014, 0.18, 8), mat(0xb8bcc0, { m: 0.6, r: 0.3 }), 0.05, 0.68, 0.38);
    lever.rotation.x = 0.7;
    put(g, new THREE.SphereGeometry(0.03, 10, 8), mat(0x1a1a1a, { r: 0.4 }), 0.05, 0.74, 0.45);
    // the large metal bolt, and the green bubble directly above it
    put(g, new THREE.CylinderGeometry(0.16, 0.16, 0.03, 6), dark, 0.48, 0.55, 0.315).rotation.x = Math.PI / 2;
    const bolt = put(g, new THREE.CylinderGeometry(0.1, 0.1, 0.16, 6), mat(0x9aa0a4, { m: 0.65, r: 0.3 }), 0.48, 0.55, 0.4);
    bolt.rotation.x = Math.PI / 2;
    put(g, new THREE.SphereGeometry(0.075, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x3aff6a, emissive: 0x20ff40, emissiveIntensity: 2.2, roughness: 0.2, transparent: true, opacity: 0.85 }), 0.48, 0.92, 0.31).rotation.x = Math.PI / 2;
    put(g, new THREE.TorusGeometry(0.078, 0.012, 6, 20), dark, 0.48, 0.92, 0.31);
    return g;
  }

  POV.fixtures = { mailbox, frontDoor, leafPile, leafHeap, grating, trophyCase, rug, trapDoor, bigMirror, controlPanel };
  // These replace the earlier stand-ins for the same things.
  if (POV.items && POV.items.builders) {
    Object.assign(POV.items.builders, {
      'small mailbox': mailbox,
      'pile of leaves': leafPile,
      grating,
      'trophy case': trophyCase,
      carpet: rug,
      'trap door': trapDoor,
    });
    POV.items.has = ((has) => (n) => has(n) || n === 'pile of leaves')(POV.items.has);
  }
  if (POV.props) {
    POV.props.bigmirror = bigMirror;
    POV.props.controlpanel = controlPanel;
    POV.props.leaves = () => { const g = grp(); g.add(leafHeap(140, 4.5, 0, 23, true)); return g; }; // fallen leaves scattered over the clearing
  }
})(globalThis);
