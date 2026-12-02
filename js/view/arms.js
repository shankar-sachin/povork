// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Sachin Shankar. Part of POVork; see LICENSE and NOTICE.
//
// Blades, built by hand in code: the elvish sword, the nasty knife and the rusty knife from
// reference photos of real objects, and the troll's bloody axe.
// (The thief's stiletto lives with him, in js/view/characters.js.)
// Each blade is modeled point-up along +y with its flat faces toward +z and -z; lie() puts it
// on the floor. Sizes are a little larger than life so they read from across a room.
(function (G) {
  'use strict';
  const POV = (G.POV = G.POV || {});
  const T = () => G.THREE;
  const H = () => POV.charHelpers;
  const mat = (c, o) => H().mat(c, o);

  // ---- helpers -------------------------------------------------------------------------------
  // A flat piece cut from an outline, with its edges ground down (a blade, a guard).
  function plate(points, thickness, bevel, material, curves = 24) {
    const THREE = T();
    const shape = points instanceof THREE.Shape ? points : new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
    const geo = new THREE.ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel * 2.2, bevelOffset: -bevel * 2.2, bevelSegments: 2, curveSegments: curves });
    geo.translate(0, 0, -thickness / 2);
    const m = new THREE.Mesh(geo, material);
    m.castShadow = true;
    m.receiveShadow = true;
    return m;
  }
  function add(g, m, x = 0, y = 0, z = 0) {
    m.position.set(x, y, z);
    m.castShadow = true;
    g.add(m);
    return m;
  }
  // Painted textures: each is drawn once on a small canvas and shared.
  const painted = {};
  function paint(key, w, h, draw) {
    if (!painted[key]) {
      const THREE = T();
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      draw(c.getContext('2d'), w, h, H().rand(key.length * 7919 + 13));
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.userData.shared = true;
      painted[key] = t;
    }
    return painted[key];
  }
  // Lay a point-up blade flat on the floor at a casual angle.
  function lie(raw, turn, lift = 0.012, scale = 1) {
    const g = new (T().Group)();
    raw.rotation.x = -Math.PI / 2;
    raw.position.y = lift;
    g.add(raw);
    g.rotation.y = turn;
    g.scale.setScalar(scale); // small things are drawn oversize: you see them from standing height
    return g;
  }

  // ---- elvish sword ---------------------------------------------------------------------------
  // A long single-edged blade with a slow curve, a crescent guard, a pale grip and a steel cap.
  function swordRaw(o = {}) {
    const THREE = T();
    const g = new THREE.Group();
    const glow = o.glow || 0;
    const steel = mat(0xdde4ec, { m: 0.6, r: 0.2, e: glow ? 0x3a7aff : 0x000000, ei: glow === 2 ? 1.4 : glow ? 0.5 : 0 });
    const dark = mat(0x9099a3, { m: 0.6, r: 0.32 });
    const L = 0.74;
    const center = (t) => 0.024 * Math.sin(Math.PI * t) - 0.03 * t * t;
    const width = (t) => (0.043 + 0.018 * Math.sin(Math.PI * Math.max(0, (t - 0.2) / 0.8))) * (t > 0.8 ? Math.sqrt(Math.max(0, 1 - Math.pow((t - 0.8) / 0.2, 2))) : 1);
    const edge = [], spine = [];
    for (let i = 0; i <= 44; i++) {
      const t = i / 44;
      edge.push([center(t) + width(t) * 0.62, t * L]);
      spine.push([center(t) - width(t) * 0.38, t * L]);
    }
    add(g, plate([...edge, ...spine.reverse()], 0.002, 0.003, steel), 0, 0.012, 0);
    // a single engraved line down the blade that ends in a curl, on both faces
    const path = [];
    for (let i = 0; i <= 18; i++) {
      const t = 0.05 + (i / 18) * 0.47;
      path.push(new THREE.Vector3(center(t) - width(t) * 0.1 + 0.012 * Math.sin(t * 9), t * L + 0.012, 0));
    }
    const end = path[path.length - 1];
    for (let i = 1; i <= 14; i++) {
      const a = (i / 14) * Math.PI * 2.4, r = 0.011 * (1 - i / 17);
      path.push(new THREE.Vector3(end.x - 0.011 + Math.cos(a) * r, end.y + Math.sin(a) * r * -1, 0));
    }
    const line = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(path), 90, 0.0017, 5, false);
    for (const z of [0.0038, -0.0038]) add(g, new THREE.Mesh(line, mat(0x5f6872, { m: 0.5, r: 0.4 })), 0, 0, z);
    // crescent guard, its horns sweeping toward the point, longer on the cutting side
    const gs = new THREE.Shape();
    gs.moveTo(-0.052, 0.022);
    gs.quadraticCurveTo(-0.014, -0.04, 0.04, -0.016);
    gs.quadraticCurveTo(0.084, 0.008, 0.106, 0.07);
    gs.quadraticCurveTo(0.06, 0.02, 0.016, 0.017);
    gs.quadraticCurveTo(-0.02, 0.011, -0.052, 0.022);
    add(g, plate(gs, 0.014, 0.003, dark), 0, 0.008, 0);
    // grip: pale as bone, swelling toward the guard and bending away from the edge
    const gl = 0.2;
    const prof = [];
    for (let i = 0; i <= 14; i++) {
      const s = i / 14; // 0 at the pommel, 1 at the guard
      prof.push(new THREE.Vector2(0.0128 + 0.0052 * s * s + 0.0014 * Math.sin(s * Math.PI), -gl + s * gl));
    }
    const grip = new THREE.LatheGeometry(prof, 18);
    const gp = grip.attributes.position;
    const bend = (y) => -0.009 * Math.pow(-y / gl, 2);
    for (let i = 0; i < gp.count; i++) gp.setX(i, gp.getX(i) + bend(gp.getY(i)));
    grip.computeVertexNormals();
    const gm = add(g, new THREE.Mesh(grip, mat(0xe9dcae, { r: 0.5 })), 0, -0.004, 0);
    gm.scale.z = 0.82;
    // steel cap with a hooked beak
    add(g, plate([[-0.015, 0.006], [0.015, 0.006], [0.02, -0.012], [0.036, -0.024], [0.014, -0.036], [-0.01, -0.03], [-0.02, -0.012]], 0.014, 0.0025, dark), bend(-gl), -gl - 0.006, 0);
    g.userData.length = L + gl + 0.05;
    g.userData.grip = gl + 0.04;
    return g;
  }
  function sword(o = {}) {
    if (o.held) { // upright, point up, standing on its pommel
      const raw = swordRaw(o);
      const g = new (T().Group)();
      raw.position.y = raw.userData.grip;
      g.add(raw);
      if (o.noShadow) g.traverse((c) => { if (c.isMesh) { c.castShadow = false; c.userData.noShadowCast = true; } });
      return g;
    }
    return lie(swordRaw(o), 0.7, 0.012);
  }

  // ---- nasty knife ----------------------------------------------------------------------------
  // A hunting knife: clean drop-point blade, a steel guard, a handle of black and banded layers.
  function nastyKnife() {
    const THREE = T();
    const g = new THREE.Group();
    const steel = mat(0xe2e7ec, { m: 0.6, r: 0.18 });
    const bs = new THREE.Shape();
    bs.moveTo(-0.016, 0);
    bs.lineTo(-0.016, 0.105);
    bs.quadraticCurveTo(-0.015, 0.15, -0.002, 0.172); // the spine drops to the point
    bs.quadraticCurveTo(0.019, 0.14, 0.017, 0.085); // the belly
    bs.lineTo(0.017, 0);
    bs.lineTo(-0.016, 0);
    add(g, plate(bs, 0.0022, 0.0022, steel), 0, 0.008, 0);
    add(g, new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.009, 0.014), mat(0xcfd5db, { m: 0.6, r: 0.22 })), 0.006, 0.004, 0); // guard
    // handle: stacked layers, black between bands of rippled gray and white
    const tex = paint('nasty-handle', 96, 384, (c, w, h, r) => {
      c.fillStyle = '#0d0d0f';
      c.fillRect(0, 0, w, h);
      const band = (y0, y1) => {
        for (let k = 0; k < 9; k++) {
          const y = y0 + ((k + 0.5) / 9) * (y1 - y0);
          c.strokeStyle = k % 2 ? '#d9d6cc' : '#6f6e6a';
          c.lineWidth = (y1 - y0) / 11;
          c.beginPath();
          for (let x = 0; x <= w; x += 4) c[x ? 'lineTo' : 'moveTo'](x, y + Math.sin(x * 0.11 + k * 0.9) * 5 + Math.sin(x * 0.31 + k) * 2);
          c.stroke();
        }
      };
      band(0, 40); band(118, 168); band(236, 286); band(350, 384);
      for (const y of [80, 205, 318]) { // pale islands in the black, each ringed
        for (const cx of [w * 0.25, w * 0.75]) { // one on each face of the handle
          const grd = c.createRadialGradient(cx, y, 2, cx, y, 20);
          grd.addColorStop(0, '#e8e0c4'); grd.addColorStop(0.55, '#c9c4b2'); grd.addColorStop(0.6, '#3a3936'); grd.addColorStop(0.7, '#b9b6aa'); grd.addColorStop(0.78, '#0d0d0f');
          c.fillStyle = grd;
          c.beginPath(); c.ellipse(cx, y, 20, 24, r() * 0.6, 0, Math.PI * 2); c.fill();
          c.fillStyle = '#d8a83a';
          c.beginPath(); c.ellipse(cx + 4, y - 6, 4, 3, 0.5, 0, Math.PI * 2); c.fill();
        }
      }
    });
    const hm = mat(0xffffff, { r: 0.45 });
    hm.map = tex;
    const hl = 0.132;
    const hg = new THREE.CylinderGeometry(0.0185, 0.0165, hl, 20, 10);
    const hp = hg.attributes.position;
    for (let i = 0; i < hp.count; i++) { // waisted, with a slight swell at each band
      const s = hp.getY(i) / hl + 0.5, k = 1 - 0.1 * Math.sin(Math.PI * s) + 0.045 * Math.cos(s * Math.PI * 6);
      hp.setX(i, hp.getX(i) * k);
      hp.setZ(i, hp.getZ(i) * k);
    }
    hg.computeVertexNormals();
    const handle = add(g, new THREE.Mesh(hg, hm), 0.001, -hl / 2, 0);
    handle.scale.z = 0.62;
    add(g, new THREE.Mesh(new THREE.CylinderGeometry(0.0182, 0.0182, 0.004, 20), mat(0xcfd5db, { m: 0.6, r: 0.25 })), 0.001, -hl - 0.002, 0).scale.z = 0.62;
    return lie(g, -0.5, 0.013, 1.6);
  }

  // ---- rusty knife ----------------------------------------------------------------------------
  // An old kitchen blade eaten by rust, a black collar, a rough handle of antler.
  function rustyKnife() {
    const THREE = T();
    const g = new THREE.Group();
    const rust = paint('rust', 256, 256, (c, w, h, r) => {
      c.fillStyle = '#5a2e18';
      c.fillRect(0, 0, w, h);
      const tones = ['#8a4a20', '#6e3416', '#5a2414', '#3d1c10', '#9a5a26', '#1c1410', '#241c1a', '#7a3a18', '#141a1c', '#4a2a16'];
      for (let i = 0; i < 520; i++) {
        const x = r() * w, y = r() * h, rad = 3 + r() * 16;
        const grd = c.createRadialGradient(x, y, 0, x, y, rad);
        const col = tones[Math.floor(r() * tones.length)];
        grd.addColorStop(0, col);
        grd.addColorStop(1, col + '00');
        c.globalAlpha = 0.25 + r() * 0.5;
        c.fillStyle = grd;
        c.fillRect(x - rad, y - rad, rad * 2, rad * 2);
      }
      c.globalAlpha = 0.35;
      for (let i = 0; i < 60; i++) { // old scratches
        c.strokeStyle = r() > 0.5 ? '#d8a070' : '#2a1a12';
        c.lineWidth = 0.6 + r();
        const x = r() * w, y = r() * h, a = r() * 0.6 - 0.3;
        c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * (10 + r() * 50), y + Math.sin(a) * (10 + r() * 50)); c.stroke();
      }
      c.globalAlpha = 1;
    });
    const rm = mat(0xd9cfc6, { m: 0.05, r: 1 });
    rm.map = rust.clone();
    rm.map.repeat.set(14, 6.5); // plate() maps the outline in meters: stretch one tile along the blade
    rm.map.needsUpdate = true;
    const bs = new THREE.Shape();
    bs.moveTo(-0.014, 0);
    bs.lineTo(-0.014, 0.15);
    bs.quadraticCurveTo(-0.013, 0.195, -0.002, 0.212); // spine to the point
    bs.quadraticCurveTo(0.032, 0.15, 0.042, 0.03); // the long belly
    bs.lineTo(0.042, 0.014); // the heel
    bs.lineTo(0.012, 0.004);
    bs.lineTo(0.012, 0);
    bs.lineTo(-0.014, 0);
    add(g, plate(bs, 0.0022, 0.0016, rm), 0, 0.004, 0);
    add(g, new THREE.Mesh(new THREE.CylinderGeometry(0.0125, 0.0135, 0.036, 16), mat(0x121212, { r: 0.6 })), 0, -0.016, 0).scale.z = 0.8; // collar
    const horn = paint('antler', 128, 256, (c, w, h, r) => {
      c.fillStyle = '#d6bf8e';
      c.fillRect(0, 0, w, h);
      for (let i = 0; i < 420; i++) {
        c.fillStyle = ['#b89a66', '#8a6a3c', '#efe0b8', '#6b4f2a', '#c8ac78'][Math.floor(r() * 5)];
        c.globalAlpha = 0.25 + r() * 0.45;
        c.fillRect(r() * w, r() * h, 1 + r() * 3, 4 + r() * 26); // grain runs along the handle
      }
      c.globalAlpha = 1;
    });
    const am = mat(0xffffff, { r: 0.9 });
    am.map = horn;
    const ag = new THREE.CylinderGeometry(0.0155, 0.014, 0.115, 14, 6);
    const ap = ag.attributes.position;
    for (let i = 0; i < ap.count; i++) { // lumpy, like the real thing
      const y = ap.getY(i), a = Math.atan2(ap.getZ(i), ap.getX(i)), k = 1 + 0.07 * Math.sin(y * 90 + a * 2) + 0.05 * Math.sin(a * 3 + y * 40);
      ap.setX(i, ap.getX(i) * k);
      ap.setZ(i, ap.getZ(i) * k);
    }
    ag.computeVertexNormals();
    add(g, new THREE.Mesh(ag, am), 0, -0.034 - 0.0575, 0).scale.z = 0.85;
    return lie(g, 1.9, 0.014, 1.5);
  }

  // ---- bloody axe ------------------------------------------------------------------------------
  // A double-bitted war axe: two crescent blades on a dark haft, old blood on the steel.
  function axeRaw(o = {}) {
    const THREE = T();
    const g = new THREE.Group();
    const L = o.length || 0.78;
    const blood = paint('blood-steel', 256, 256, (c, w, h, r) => {
      c.fillStyle = '#8b9199';
      c.fillRect(0, 0, w, h);
      for (let i = 0; i < 90; i++) { c.fillStyle = r() > 0.5 ? '#a3a9b0' : '#6f757c'; c.globalAlpha = 0.3; c.fillRect(r() * w, r() * h, 2 + r() * 40, 1 + r() * 2); }
      for (let i = 0; i < 46; i++) { // dried blood, heaviest toward the edges
        const x = r() > 0.5 ? r() * w * 0.3 : w - r() * w * 0.3, y = r() * h, rad = 5 + r() * 26;
        const grd = c.createRadialGradient(x, y, 0, x, y, rad);
        grd.addColorStop(0, '#5a0d0d'); grd.addColorStop(0.6, '#7a1414'); grd.addColorStop(1, '#7a141400');
        c.globalAlpha = 0.5 + r() * 0.4;
        c.fillStyle = grd;
        c.fillRect(x - rad, y - rad, rad * 2, rad * 2);
      }
      c.globalAlpha = 1;
    });
    const bm = mat(0xffffff, { m: 0.5, r: 0.38 });
    bm.map = blood.clone();
    bm.map.repeat.set(2.2, 2.6);
    bm.map.offset.set(0.5, 0.5);
    bm.map.needsUpdate = true;
    const hy = L * 0.82; // where the head sits on the haft
    for (const s of [-1, 1]) {
      const bs = new THREE.Shape();
      bs.moveTo(0.02 * s, 0.06);
      bs.quadraticCurveTo(0.1 * s, 0.07, 0.2 * s, 0.17); // upper horn
      bs.quadraticCurveTo(0.255 * s, 0.0, 0.2 * s, -0.17); // the cutting edge
      bs.quadraticCurveTo(0.1 * s, -0.07, 0.02 * s, -0.06); // lower horn
      bs.lineTo(0.02 * s, 0.06);
      add(g, plate(bs, 0.006, 0.004, bm), 0, hy, 0);
    }
    add(g, new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.15, 0.04), mat(0x5c6268, { m: 0.55, r: 0.4 })), 0, hy, 0); // the socket
    add(g, new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.07, 6), mat(0x5c6268, { m: 0.55, r: 0.4 })), 0, L + 0.03, 0); // a spike on top
    add(g, new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.024, L, 10), mat(0x4a2e18, { r: 0.8, detail: 'rough_wood' })), 0, L / 2, 0); // haft
    for (const y of [0.03, 0.09, 0.15]) add(g, new THREE.Mesh(new THREE.TorusGeometry(0.0245, 0.004, 5, 12), mat(0x241710, { r: 0.9 })), 0, y, 0).rotation.x = Math.PI / 2; // grip binding
    g.userData.length = L + 0.06;
    return g;
  }
  function bloodyAxe() {
    const raw = new (T().Group)(), axe = axeRaw();
    axe.position.y = -0.42; // centered where it lies
    raw.add(axe);
    return lie(raw, 2.4, 0.02, 1.15);
  }

  POV.arms = { sword, nastyKnife, rustyKnife, bloodyAxe, axeRaw };
  // These replace the earlier stand-ins for the same objects.
  if (POV.items && POV.items.builders) {
    const I = POV.items.builders;
    I.sword = (o) => sword(o);
    I['nasty knife'] = nastyKnife;
    I['rusty knife'] = rustyKnife;
    I['bloody axe'] = bloodyAxe;
  }
})(globalThis);
