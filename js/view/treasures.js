// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Sachin Shankar. Part of POVork; see LICENSE and NOTICE.
//
// The treasures, built by hand in code so each one reads as what it is from across a room:
// cut stones, the platinum bar, the bracelet, the crystal skull, the jade figurine, the pot of
// gold, the bag of coins, the bauble, the scarab, the clockwork canary, the trident, the sceptre,
// the chalice, the painting, the ivory torch, the gold coffin and the brass bell.
// They stand on the floor at y = 0 and are drawn a little larger than life.
(function (G) {
  'use strict';
  const POV = (G.POV = G.POV || {});
  const T = () => G.THREE;
  const H = () => POV.charHelpers;
  const mat = (c, o) => H().mat(c, o);

  // ---- materials and small parts -------------------------------------------------------------
  const gold = () => mat(0xdcb445, { m: 0.65, r: 0.28 });
  const silver = () => mat(0xd5dae0, { m: 0.6, r: 0.25 });
  const brass = () => mat(0xc49a3c, { m: 0.6, r: 0.36 });
  const stone = (color, op) => mat(color, { m: 0.15, r: 0.06, e: color, ei: 0.22, flat: true, op }); // a cut gem
  function put(g, geo, material, x = 0, y = 0, z = 0) {
    const m = new (T().Mesh)(geo, material);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    g.add(m);
    return m;
  }
  const grp = (scale = 1) => { const g = new (T().Group)(); g.scale.setScalar(scale); return g; };
  const lathe = (pts, seg = 28) => new (T().LatheGeometry)(pts.map(([r, y]) => new (T().Vector2)(r, y)), seg);
  // A scatter of gold coins: spots is a list of [x, y, z].
  function coins(g, spots, seed = 3) {
    const THREE = T(), r = H().rand(seed), d = new THREE.Object3D();
    const im = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.017, 0.017, 0.0035, 12), gold(), spots.length);
    spots.forEach(([x, y, z], i) => {
      d.position.set(x, y, z);
      d.rotation.set((r() - 0.5) * 0.9, r() * 6, (r() - 0.5) * 0.9);
      d.updateMatrix();
      im.setMatrixAt(i, d.matrix);
    });
    im.castShadow = true;
    im.frustumCulled = false;
    g.add(im);
    return im;
  }
  const heap = (n, radius, y0, height, seed) => { // coin positions piled into a mound
    const r = H().rand(seed), out = [];
    for (let i = 0; i < n; i++) {
      const a = r() * Math.PI * 2, q = Math.sqrt(r()) * radius;
      out.push([Math.cos(a) * q, y0 + height * (1 - q / radius) * (0.4 + r() * 0.6), Math.sin(a) * q]);
    }
    return out;
  };
  const painted = {};
  function paint(key, w, h, draw) {
    if (!painted[key]) {
      const THREE = T(), c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      draw(c.getContext('2d'), w, h, H().rand(key.length * 104729 + 7));
      painted[key] = new THREE.CanvasTexture(c);
      painted[key].colorSpace = THREE.SRGBColorSpace;
    }
    return painted[key];
  }

  const B = {};

  // ---- cut stones -----------------------------------------------------------------------------
  B['huge diamond'] = () => { // a brilliant cut, resting on one of its lower facets
    const g = grp(1.5);
    const d = put(g, lathe([[0, 0], [0.085, 0.07], [0.085, 0.076], [0.05, 0.105], [0, 0.105]], 12), stone(0xeaf6ff, 0.9), 0, 0, 0);
    d.rotation.z = 0.86;
    d.position.set(0.045, 0.012, 0);
    return g;
  };
  B['large emerald'] = () => { // an emerald cut: a long octagon in steps
    const THREE = T(), g = grp(1.5);
    const oct = (w, h, c) => new THREE.Shape([[-w + c, -h], [w - c, -h], [w, -h + c], [w, h - c], [w - c, h], [-w + c, h], [-w, h - c], [-w, -h + c]].map(([x, y]) => new THREE.Vector2(x, y)));
    const cut = (w, h, c, depth, bevel) => new THREE.ExtrudeGeometry(oct(w, h, c), { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 1 });
    const green = (c) => mat(c, { m: 0.15, r: 0.06, e: 0x06401f, ei: 0.5, flat: true, op: 0.93 });
    const e = put(g, cut(0.05, 0.062, 0.02, 0.012, 0.016), green(0x0c8f44), 0, 0.024, 0);
    e.rotation.x = -Math.PI / 2;
    const table = put(g, cut(0.028, 0.04, 0.012, 0.004, 0.006), green(0x17a856), 0, 0.05, 0);
    table.rotation.x = -Math.PI / 2;
    return g;
  };

  // ---- platinum bar ---------------------------------------------------------------------------
  B['platinum bar'] = () => {
    const THREE = T(), g = grp(1.4);
    const bar = new THREE.CylinderGeometry(0.066, 0.082, 0.045, 4, 1);
    bar.rotateY(Math.PI / 4);
    const b = put(g, bar, mat(0xe3e7ea, { m: 0.65, r: 0.22, flat: true }), 0, 0.0225, 0);
    b.scale.set(1.9, 1, 1);
    const stamp = paint('platinum', 256, 128, (c, w, h) => {
      c.fillStyle = '#d9dde0';
      c.fillRect(0, 0, w, h);
      c.strokeStyle = '#8b9096';
      c.lineWidth = 4;
      c.strokeRect(14, 14, w - 28, h - 28);
      c.fillStyle = '#7d8288';
      c.font = 'bold 34px Georgia, serif';
      c.textAlign = 'center';
      c.fillText('PLATINUM', w / 2, 76);
      c.font = '18px Georgia, serif';
      c.fillText('999.5', w / 2, 104);
      c.beginPath(); c.moveTo(w / 2 - 22, 42); c.lineTo(w / 2 - 14, 24); c.lineTo(w / 2 - 6, 38); c.lineTo(w / 2, 20); c.lineTo(w / 2 + 6, 38); c.lineTo(w / 2 + 14, 24); c.lineTo(w / 2 + 22, 42); c.closePath(); c.fill(); // a little crown
    });
    const sm = mat(0xffffff, { m: 0.5, r: 0.3 });
    sm.map = stamp;
    put(g, new THREE.PlaneGeometry(0.15, 0.075), sm, 0, 0.0455, 0).rotation.x = -Math.PI / 2;
    g.rotation.y = 0.4;
    return g;
  };

  // ---- sapphire-encrusted bracelet --------------------------------------------------------------
  B['sapphire-encrusted bracelet'] = () => {
    const THREE = T(), g = grp(1.5);
    const band = mat(0xc9ced4, { m: 0.6, r: 0.3, double: true });
    put(g, new THREE.CylinderGeometry(0.062, 0.062, 0.034, 40, 1, true), band, 0, 0.017, 0);
    for (const y of [0.001, 0.033]) put(g, new THREE.TorusGeometry(0.062, 0.003, 6, 40), silver(), 0, y, 0).rotation.x = Math.PI / 2;
    for (let i = 0; i < 9; i++) { // stones around the band, a large one in front
      const a = (i / 9) * Math.PI * 2, big = i === 0, r = big ? 0.015 : 0.009;
      const s = put(g, new THREE.SphereGeometry(r, 10, 8), stone(0x2456d8), Math.sin(a) * 0.064, 0.017, Math.cos(a) * 0.064);
      s.scale.set(1.25, 1, 0.5);
      s.rotation.y = a;
      const bezel = put(g, new THREE.TorusGeometry(r * 1.12, 0.0022, 6, 16), silver(), Math.sin(a) * 0.0645, 0.017, Math.cos(a) * 0.0645);
      bezel.rotation.y = a;
      bezel.scale.x = 1.25;
    }
    return g;
  };

  // ---- crystal skull ----------------------------------------------------------------------------
  B['crystal skull'] = () => {
    const THREE = T(), g = grp(1.35);
    const crystal = mat(0xdcefff, { m: 0.1, r: 0.05, e: 0x9fc4e8, ei: 0.3, flat: true, op: 0.88 });
    const dark = mat(0x243848, { r: 0.4 });
    put(g, new THREE.IcosahedronGeometry(0.09, 1), crystal, 0, 0.125, -0.01).scale.set(0.92, 1, 1.15);
    put(g, new THREE.IcosahedronGeometry(0.058, 1), crystal, 0, 0.062, 0.035).scale.set(0.95, 0.95, 0.9); // face and jaw
    for (const s of [-1, 1]) {
      put(g, new THREE.SphereGeometry(0.023, 10, 8), dark, 0.033 * s, 0.108, 0.078).scale.z = 0.5; // sockets
      put(g, new THREE.IcosahedronGeometry(0.02, 0), crystal, 0.058 * s, 0.085, 0.045); // cheekbones
    }
    const nose = put(g, new THREE.ConeGeometry(0.012, 0.024, 3), dark, 0, 0.076, 0.088);
    nose.scale.z = 0.4;
    for (let i = 0; i < 7; i++) put(g, new THREE.BoxGeometry(0.0085, 0.016, 0.006), mat(0xf4fbff, { r: 0.2, e: 0xbfd8ee, ei: 0.3 }), (i - 3) * 0.0098, 0.04, 0.083 - Math.abs(i - 3) * 0.004);
    put(g, new THREE.BoxGeometry(0.07, 0.022, 0.05), crystal, 0, 0.02, 0.05); // lower jaw
    return g;
  };

  // ---- jade figurine: a seated guardian beast on a plinth -----------------------------------------
  B['jade figurine'] = () => {
    const THREE = T(), g = grp(1.5);
    const jade = mat(0x2f9a62, { m: 0.05, r: 0.22, e: 0x0c3a22, ei: 0.5 });
    const ball = (r, x, y, z, sx = 1, sy = 1, sz = 1) => put(g, new THREE.SphereGeometry(r, 14, 10), jade, x, y, z).scale.set(sx, sy, sz);
    put(g, new THREE.BoxGeometry(0.13, 0.022, 0.085), jade, 0, 0.011, 0);
    ball(0.042, 0, 0.058, -0.012, 1, 1, 1.15); // haunches
    ball(0.036, 0, 0.088, 0.012, 1, 1.15, 0.95); // chest
    ball(0.034, 0, 0.138, 0.026, 1.05, 1, 1.05); // head
    put(g, new THREE.BoxGeometry(0.036, 0.024, 0.03), jade, 0, 0.128, 0.058); // muzzle
    put(g, new THREE.BoxGeometry(0.03, 0.01, 0.026), jade, 0, 0.11, 0.058).rotation.x = 0.25; // open jaw
    for (const s of [-1, 1]) {
      put(g, new THREE.ConeGeometry(0.011, 0.026, 5), jade, 0.022 * s, 0.172, 0.014).rotation.z = -0.35 * s; // ears
      put(g, new THREE.CylinderGeometry(0.011, 0.013, 0.06, 8), jade, 0.022 * s, 0.05, 0.04); // forelegs
      ball(0.014, 0.022 * s, 0.026, 0.046, 1, 0.7, 1.3); // paws
      ball(0.007, 0.014 * s, 0.146, 0.056); // eyes
    }
    for (let i = 0; i < 9; i++) { // a mane of curls
      const a = (i / 8) * Math.PI - Math.PI / 2;
      ball(0.012, Math.sin(a) * 0.034, 0.13 + Math.cos(a) * 0.03, 0.0);
    }
    const tail = put(g, new THREE.TorusGeometry(0.022, 0.008, 6, 14, Math.PI * 1.4), jade, 0, 0.085, -0.055);
    tail.rotation.y = Math.PI / 2;
    return g;
  };

  // ---- pot of gold --------------------------------------------------------------------------------
  B['pot of gold'] = () => {
    const THREE = T(), g = grp(1.25);
    const iron = mat(0x1c1c1e, { m: 0.45, r: 0.5, double: true });
    put(g, lathe([[0.0, 0.03], [0.09, 0.035], [0.135, 0.09], [0.14, 0.15], [0.118, 0.2], [0.108, 0.215], [0.125, 0.225], [0.125, 0.232], [0.1, 0.232], [0.1, 0.2]], 28), iron);
    for (let i = 0; i < 3; i++) put(g, new THREE.ConeGeometry(0.018, 0.045, 8), iron, Math.sin(i * 2.094) * 0.085, 0.022, Math.cos(i * 2.094) * 0.085).rotation.x = Math.PI;
    for (const s of [-1, 1]) put(g, new THREE.TorusGeometry(0.024, 0.005, 6, 14), iron, 0.142 * s, 0.185, 0).rotation.y = Math.PI / 2;
    put(g, new THREE.SphereGeometry(0.1, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), gold(), 0, 0.2, 0).scale.y = 0.35; // the heap under the loose coins
    coins(g, heap(70, 0.095, 0.215, 0.04, 11), 5);
    put(g, new THREE.OctahedronGeometry(0.014, 0), stone(0x2456d8), 0.03, 0.262, 0.01);
    put(g, new THREE.OctahedronGeometry(0.012, 0), stone(0xc8323c), -0.035, 0.252, -0.02);
    return g;
  };

  // ---- leather bag of coins -------------------------------------------------------------------------
  B['leather bag of coins'] = () => {
    const THREE = T(), g = grp(1.3);
    const leather = mat(0x6b4526, { r: 0.85, detail: 'burlap', repeat: 2, double: true });
    const bag = lathe([[0.0, 0.0], [0.07, 0.004], [0.105, 0.04], [0.11, 0.09], [0.085, 0.135], [0.045, 0.158], [0.04, 0.168], [0.062, 0.19], [0.07, 0.2]], 20);
    const bp = bag.attributes.position;
    for (let i = 0; i < bp.count; i++) { // slump and wrinkle it
      const a = Math.atan2(bp.getZ(i), bp.getX(i)), y = bp.getY(i), k = 1 + 0.06 * Math.sin(a * 5 + y * 30) + 0.04 * Math.sin(a * 3);
      bp.setX(i, bp.getX(i) * k);
      bp.setZ(i, bp.getZ(i) * k);
    }
    bag.computeVertexNormals();
    put(g, bag, leather);
    put(g, new THREE.TorusGeometry(0.043, 0.005, 6, 18), mat(0x3a2412, { r: 0.9 }), 0, 0.163, 0).rotation.x = Math.PI / 2; // drawstring
    coins(g, heap(22, 0.05, 0.185, 0.02, 21), 7);
    coins(g, [[0.15, 0.003, 0.05], [0.17, 0.006, 0.02], [0.13, 0.003, 0.1], [0.19, 0.003, 0.08], [0.155, 0.009, 0.04], [-0.14, 0.003, 0.09]], 9);
    put(g, new THREE.OctahedronGeometry(0.012, 0), stone(0x1fbf63), 0.02, 0.21, 0.02);
    put(g, new THREE.OctahedronGeometry(0.011, 0), stone(0xb23ad0), -0.02, 0.208, -0.01);
    return g;
  };

  // ---- beautiful brass bauble -------------------------------------------------------------------------
  B['beautiful brass bauble'] = () => {
    const THREE = T(), g = grp(1.5);
    put(g, new THREE.SphereGeometry(0.055, 24, 18), brass(), 0, 0.055, 0);
    for (const [y, r] of [[0.055, 0.0562], [0.08, 0.0502], [0.03, 0.0502]]) put(g, new THREE.TorusGeometry(r, 0.0022, 6, 32), mat(0x8a6a22, { m: 0.6, r: 0.4 }), 0, y, 0).rotation.x = Math.PI / 2;
    for (let i = 0; i < 8; i++) { // engraved leaves around the middle
      const a = (i / 8) * Math.PI * 2;
      const leaf = put(g, new THREE.SphereGeometry(0.011, 8, 6), mat(0xe2bd5c, { m: 0.6, r: 0.3 }), Math.sin(a) * 0.054, 0.0675, Math.cos(a) * 0.054);
      leaf.scale.set(0.6, 1, 0.25);
      leaf.rotation.y = a;
    }
    put(g, new THREE.CylinderGeometry(0.012, 0.016, 0.012, 12), brass(), 0, 0.113, 0);
    put(g, new THREE.TorusGeometry(0.009, 0.0025, 6, 14), brass(), 0, 0.127, 0);
    return g;
  };

  // ---- beautiful jeweled scarab ---------------------------------------------------------------------------
  B['beautiful jeweled scarab'] = () => {
    const THREE = T(), g = grp(1.6);
    const shell = stone(0x16a79a);
    put(g, new THREE.SphereGeometry(0.04, 16, 10), shell, 0, 0.02, -0.008).scale.set(0.8, 0.45, 1.1); // wing cases
    put(g, new THREE.SphereGeometry(0.024, 12, 8), gold(), 0, 0.018, 0.038).scale.set(1, 0.5, 0.75); // thorax
    put(g, new THREE.SphereGeometry(0.014, 10, 8), gold(), 0, 0.016, 0.058).scale.set(1, 0.6, 0.9); // head
    put(g, new THREE.BoxGeometry(0.002, 0.004, 0.08), gold(), 0, 0.038, -0.008); // the line between the wings
    put(g, new THREE.TorusGeometry(0.034, 0.003, 6, 24), gold(), 0, 0.012, -0.008).rotation.x = Math.PI / 2;
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
      const leg = put(g, new THREE.CylinderGeometry(0.0022, 0.0022, 0.034, 5), gold(), 0.04 * s, 0.008, 0.03 - i * 0.028);
      leg.rotation.set(0, (0.5 - i * 0.5) * s, Math.PI / 2 - 0.25 * s);
      put(g, new THREE.SphereGeometry(0.0045, 6, 5), stone([0xc8323c, 0x2456d8, 0xe0b030][i]), 0.014 * s, 0.037, 0.012 - i * 0.02);
    }
    return g;
  };

  // ---- golden clockwork canary -------------------------------------------------------------------------------
  B['golden clockwork canary'] = () => {
    const THREE = T(), g = grp(1.5);
    const au = gold();
    put(g, new THREE.SphereGeometry(0.036, 16, 12), au, 0, 0.062, 0).scale.set(0.85, 0.9, 1.25); // body
    put(g, new THREE.SphereGeometry(0.024, 14, 10), au, 0, 0.1, 0.03); // head
    put(g, new THREE.ConeGeometry(0.007, 0.02, 6), mat(0xb8862a, { m: 0.6, r: 0.3 }), 0, 0.098, 0.058).rotation.x = Math.PI / 2; // beak
    for (const s of [-1, 1]) {
      put(g, new THREE.SphereGeometry(0.0042, 8, 6), stone(0x1a1a1e), 0.014 * s, 0.106, 0.046); // eyes
      const wing = put(g, new THREE.SphereGeometry(0.03, 10, 8), mat(0xc9a13c, { m: 0.65, r: 0.32 }), 0.03 * s, 0.066, -0.006);
      wing.scale.set(0.22, 0.6, 1.1);
      put(g, new THREE.CylinderGeometry(0.002, 0.002, 0.034, 5), au, 0.012 * s, 0.017, 0.004); // legs
      put(g, new THREE.BoxGeometry(0.014, 0.002, 0.02), au, 0.012 * s, 0.001, 0.01); // feet
    }
    const tail = put(g, new THREE.BoxGeometry(0.03, 0.004, 0.05), au, 0, 0.066, -0.062);
    tail.rotation.x = -0.35;
    // the wind-up key in its back
    put(g, new THREE.CylinderGeometry(0.0025, 0.0025, 0.024, 6), brass(), 0, 0.105, -0.016);
    for (const s of [-1, 1]) put(g, new THREE.TorusGeometry(0.008, 0.0022, 6, 12), brass(), 0.008 * s, 0.123, -0.016);
    return g;
  };

  // ---- crystal trident -------------------------------------------------------------------------------------------
  B['crystal trident'] = () => {
    const THREE = T(), g = grp(1);
    const crystal = mat(0xbfe6f8, { m: 0.1, r: 0.06, e: 0x7fbfe0, ei: 0.35, flat: true, op: 0.86 });
    const raw = new THREE.Group();
    put(raw, new THREE.CylinderGeometry(0.012, 0.014, 0.7, 6), crystal, 0, 0.35, 0);
    put(raw, new THREE.OctahedronGeometry(0.022, 0), crystal, 0, 0.0, 0);
    put(raw, new THREE.CylinderGeometry(0.011, 0.011, 0.19, 6), crystal, 0, 0.7, 0).rotation.z = Math.PI / 2;
    for (const s of [-1, 0, 1]) {
      const len = s ? 0.2 : 0.27;
      put(raw, new THREE.CylinderGeometry(0.008, 0.011, len, 6), crystal, 0.09 * s, 0.7 + len / 2, 0);
      put(raw, new THREE.ConeGeometry(0.02, 0.06, 4), crystal, 0.09 * s, 0.7 + len + 0.03, 0); // barbed points
    }
    raw.rotation.z = Math.PI / 2 - 0.06;
    raw.position.set(0.45, 0.03, 0);
    g.add(raw);
    g.rotation.y = 0.5;
    return g;
  };

  // ---- sceptre -----------------------------------------------------------------------------------------------------
  B.sceptre = () => {
    const THREE = T(), g = grp(1);
    const raw = new THREE.Group(), au = gold();
    put(raw, lathe([[0.0, 0.0], [0.016, 0.004], [0.011, 0.02], [0.009, 0.25], [0.012, 0.26], [0.009, 0.27], [0.009, 0.5], [0.016, 0.515], [0.02, 0.54], [0.012, 0.56], [0.0, 0.565]], 14), au);
    for (const y of [0.1, 0.19, 0.36, 0.44]) put(raw, new THREE.TorusGeometry(0.0105, 0.0035, 6, 14), mat([0xc8323c, 0x2456d8, 0x1fbf63, 0xc8323c][Math.round(y * 10) % 4], { r: 0.25 }), 0, y, 0).rotation.x = Math.PI / 2; // enamel bands
    put(raw, new THREE.IcosahedronGeometry(0.03, 0), stone(0xc83a8a), 0, 0.6, 0);
    for (let i = 0; i < 5; i++) { // the crown that holds the stone
      const a = (i / 5) * Math.PI * 2;
      const tine = put(raw, new THREE.ConeGeometry(0.006, 0.05, 5), au, Math.sin(a) * 0.026, 0.59, Math.cos(a) * 0.026);
      tine.rotation.set(Math.cos(a) * -0.3, 0, Math.sin(a) * 0.3);
    }
    raw.rotation.z = Math.PI / 2 - 0.05;
    raw.position.set(0.32, 0.03, 0);
    g.add(raw);
    g.rotation.y = -0.6;
    return g;
  };

  // ---- chalice --------------------------------------------------------------------------------------------------------
  B.chalice = () => {
    const THREE = T(), g = grp(1.35);
    const ag = mat(0xd5dae0, { m: 0.6, r: 0.25, double: true });
    put(g, lathe([[0.0, 0.0], [0.05, 0.0], [0.052, 0.006], [0.02, 0.022], [0.011, 0.04], [0.02, 0.066], [0.011, 0.082], [0.012, 0.098], [0.034, 0.112], [0.056, 0.15], [0.062, 0.2], [0.06, 0.2], [0.054, 0.152], [0.03, 0.118], [0.0, 0.112]], 28), ag);
    for (const y of [0.196, 0.138]) put(g, new THREE.TorusGeometry(y > 0.19 ? 0.0615 : 0.05, 0.0028, 6, 30), silver(), 0, y, 0).rotation.x = Math.PI / 2;
    for (let i = 0; i < 6; i++) { // stones set around the bowl
      const a = (i / 6) * Math.PI * 2;
      put(g, new THREE.SphereGeometry(0.008, 8, 6), stone([0xc8323c, 0x1fbf63, 0x2456d8][i % 3]), Math.sin(a) * 0.058, 0.168, Math.cos(a) * 0.058).scale.z = 0.6;
    }
    return g;
  };

  // ---- painting ------------------------------------------------------------------------------------------------------------
  B.painting = () => {
    const THREE = T(), g = grp(1);
    const scene = paint('landscape', 384, 256, (c, w, h, r) => {
      const sky = c.createLinearGradient(0, 0, 0, h * 0.6);
      sky.addColorStop(0, '#6f93b8'); sky.addColorStop(0.7, '#e6c79a'); sky.addColorStop(1, '#f2dcae');
      c.fillStyle = sky; c.fillRect(0, 0, w, h);
      const hill = (y, amp, col, f) => { c.fillStyle = col; c.beginPath(); c.moveTo(0, h); for (let x = 0; x <= w; x += 6) c.lineTo(x, y + Math.sin(x * f) * amp + Math.sin(x * f * 2.7 + 1) * amp * 0.4); c.lineTo(w, h); c.fill(); };
      hill(h * 0.5, 16, '#8aa0a8', 0.018); hill(h * 0.6, 12, '#5f8a5a', 0.026);
      c.fillStyle = '#8f8a86'; // a castle on the far hill
      c.fillRect(w * 0.6, h * 0.34, 44, 46);
      for (const x of [w * 0.6 - 8, w * 0.6 + 40]) { c.fillRect(x, h * 0.26, 14, 66); c.beginPath(); c.moveTo(x - 3, h * 0.26); c.lineTo(x + 7, h * 0.16); c.lineTo(x + 17, h * 0.26); c.fill(); }
      hill(h * 0.72, 10, '#3f6e3c', 0.034);
      c.fillStyle = '#7fb3c8'; c.beginPath(); c.moveTo(w * 0.3, h); c.quadraticCurveTo(w * 0.5, h * 0.8, w * 0.42, h * 0.66); c.quadraticCurveTo(w * 0.62, h * 0.82, w * 0.6, h); c.fill(); // a river
      for (let i = 0; i < 26; i++) { c.fillStyle = ['#2f5a2c', '#4a7a35', '#8a4a2a', '#a8762a'][Math.floor(r() * 4)]; c.beginPath(); c.arc(r() * w, h * (0.74 + r() * 0.24), 8 + r() * 14, 0, 7); c.fill(); }
    });
    const cm = mat(0xffffff, { r: 0.8 });
    cm.map = scene;
    const W = 0.62, Ht = 0.44, raw = new THREE.Group();
    put(raw, new THREE.PlaneGeometry(W, Ht), cm, 0, 0, 0.012);
    put(raw, new THREE.BoxGeometry(W + 0.02, Ht + 0.02, 0.02), mat(0x3a2a18), 0, 0, 0);
    const frame = mat(0xb8902e, { m: 0.6, r: 0.38 });
    for (const s of [-1, 1]) {
      put(raw, new THREE.BoxGeometry(W + 0.13, 0.065, 0.045), frame, 0, (Ht / 2 + 0.032) * s, 0.008);
      put(raw, new THREE.BoxGeometry(0.065, Ht + 0.13, 0.045), frame, (W / 2 + 0.032) * s, 0, 0.008);
      for (const t of [-1, 1]) put(raw, new THREE.SphereGeometry(0.04, 10, 8), frame, (W / 2 + 0.032) * s, (Ht / 2 + 0.032) * t, 0.02).scale.z = 0.5; // carved corners
      put(raw, new THREE.SphereGeometry(0.03, 10, 8), frame, 0, (Ht / 2 + 0.04) * s, 0.02).scale.set(2, 1, 0.5);
    }
    raw.position.y = Ht / 2 + 0.07;
    raw.rotation.x = -0.22; // leaning back, as if propped against something
    g.add(raw);
    return g;
  };

  // ---- ivory torch --------------------------------------------------------------------------------------------------------------
  B.torch = (o = {}) => {
    const THREE = T(), g = grp(1.2);
    const raw = new THREE.Group(), ivory = mat(0xece2c4, { r: 0.45 });
    put(raw, lathe([[0.0, 0.0], [0.012, 0.004], [0.014, 0.05], [0.019, 0.06], [0.016, 0.07], [0.02, 0.2], [0.026, 0.21], [0.022, 0.222], [0.028, 0.34], [0.036, 0.352], [0.036, 0.37], [0.026, 0.376], [0.0, 0.36]], 16), ivory);
    for (const y of [0.1, 0.15, 0.26, 0.3]) put(raw, new THREE.TorusGeometry(0.0175 + y * 0.03, 0.0022, 5, 16), mat(0xb9a67c, { r: 0.6 }), 0, y, 0).rotation.x = Math.PI / 2; // carved rings
    // it burns forever: a hot core, a soft flame around it, and its own light
    put(raw, new THREE.SphereGeometry(0.02, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffe2a8 }), 0, 0.395, 0).scale.y = 1.6;
    const flame = put(raw, new THREE.ConeGeometry(0.034, 0.12, 10), mat(0xff9a30, { e: 0xff7a1a, ei: 1.6, op: 0.45 }), 0, 0.43, 0);
    flame.castShadow = false;
    flame.userData.noShadowCast = true;
    if (!o.noLight) {
      const light = new THREE.PointLight(0xffb060, 9, 7, 2);
      light.position.set(0, 0.45, 0);
      raw.add(light);
    }
    raw.rotation.z = -0.5; // propped at a slant
    raw.position.set(-0.08, 0.004, 0);
    g.add(raw);
    g.userData.glow = 0xffb060;
    return g;
  };

  // ---- gold coffin: a king's sarcophagus ----------------------------------------------------------------------------------------
  B['gold coffin'] = () => {
    const THREE = T(), g = grp(1);
    const au = gold(), blue = mat(0x1f3f8a, { r: 0.35 }), L = 1.5;
    const glyphs = paint('glyphs', 512, 96, (c, w, h, r) => {
      c.fillStyle = '#caa23c';
      c.fillRect(0, 0, w, h);
      c.strokeStyle = '#6e5416';
      c.fillStyle = '#6e5416';
      c.lineWidth = 3;
      for (const y of [6, h - 6]) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); }
      for (let x = 14; x < w - 10; x += 26) for (let row = 0; row < 2; row++) { // rows of carved signs
        const y = 28 + row * 36, k = Math.floor(r() * 6);
        c.beginPath();
        if (k === 0) c.arc(x, y, 8, 0, 7);
        else if (k === 1) { c.moveTo(x - 8, y + 8); c.lineTo(x, y - 9); c.lineTo(x + 8, y + 8); c.closePath(); }
        else if (k === 2) c.rect(x - 7, y - 8, 14, 16);
        else if (k === 3) { c.moveTo(x - 9, y); c.quadraticCurveTo(x, y - 14, x + 9, y); c.quadraticCurveTo(x, y + 14, x - 9, y); }
        else if (k === 4) { c.moveTo(x, y - 10); c.lineTo(x, y + 10); c.moveTo(x - 7, y - 3); c.lineTo(x + 7, y - 3); }
        else { c.moveTo(x - 8, y + 6); c.lineTo(x - 2, y - 8); c.lineTo(x + 3, y + 4); c.lineTo(x + 9, y - 8); }
        k % 2 ? c.stroke() : c.fill();
      }
    });
    const side = mat(0xffffff, { m: 0.55, r: 0.35 });
    side.map = glyphs;
    put(g, new THREE.BoxGeometry(0.52, 0.2, L), [side, side, au, au, au, au], 0, 0.1, 0); // the carved chest
    put(g, new THREE.BoxGeometry(0.56, 0.03, L + 0.04), au, 0, 0.215, 0);
    put(g, new THREE.SphereGeometry(1, 20, 12), au, 0, 0.26, -0.08).scale.set(0.2, 0.11, 0.56); // the king, wrapped
    put(g, new THREE.BoxGeometry(0.2, 0.16, 0.07), au, 0, 0.3, -0.66); // upturned feet
    // he lies on his back: the face looks up, the striped headcloth spreads beneath and around it
    put(g, new THREE.SphereGeometry(0.15, 18, 12), au, 0, 0.3, 0.53).scale.set(1.3, 0.5, 1.05);
    put(g, new THREE.SphereGeometry(0.082, 16, 12), au, 0, 0.365, 0.5).scale.set(0.95, 0.9, 1.1); // the face
    put(g, new THREE.BoxGeometry(0.02, 0.022, 0.03), au, 0, 0.44, 0.49); // nose
    for (const s of [-1, 1]) put(g, new THREE.SphereGeometry(0.014, 8, 6), blue, 0.03 * s, 0.428, 0.525).scale.set(1.5, 0.4, 0.7); // painted eyes
    put(g, new THREE.BoxGeometry(0.026, 0.026, 0.1), blue, 0, 0.385, 0.385).rotation.x = -0.3; // the beard
    for (let i = 0; i < 6; i++) put(g, new THREE.TorusGeometry(0.11 + i * 0.012, 0.006, 5, 20, Math.PI), blue, 0, 0.31, 0.5).rotation.set(-Math.PI / 2 + 0.25, 0, 0); // stripes on the headcloth
    for (const s of [-1, 1]) {
      const lap = put(g, new THREE.BoxGeometry(0.075, 0.035, 0.26), au, 0.115 * s, 0.335, 0.36); // lappets on the shoulders
      lap.rotation.x = 0.12;
      for (let i = 0; i < 5; i++) put(g, new THREE.BoxGeometry(0.08, 0.012, 0.018), blue, 0.115 * s, 0.36 - i * 0.004, 0.46 - i * 0.05);
      const arm = put(g, new THREE.CylinderGeometry(0.03, 0.03, 0.26, 8), au, 0.035 * s, 0.375, 0.18); // arms crossed on the chest
      arm.rotation.set(0, 0, Math.PI / 2 + 0.62 * s);
      const rod = put(g, new THREE.CylinderGeometry(0.009, 0.009, 0.24, 6), blue, 0.1 * s, 0.41, 0.25); // crook and flail
      rod.rotation.set(Math.PI / 2 - 0.35, 0, 0.3 * s);
    }
    for (let i = 0; i < 6; i++) put(g, new THREE.BoxGeometry(0.36 - i * 0.03, 0.012, 0.022), blue, 0, 0.365 - i * 0.012, -0.02 - i * 0.1); // bands down the legs
    g.rotation.y = 0.35;
    return g;
  };

  // ---- brass bell ------------------------------------------------------------------------------------------------------------------
  B['brass bell'] = () => {
    const THREE = T(), g = grp(1.3);
    const br = mat(0xc49a3c, { m: 0.6, r: 0.34, double: true });
    put(g, lathe([[0.078, 0.0], [0.074, 0.008], [0.058, 0.03], [0.045, 0.07], [0.04, 0.105], [0.03, 0.125], [0.012, 0.135], [0.0, 0.136]], 26), br);
    put(g, new THREE.TorusGeometry(0.076, 0.004, 6, 30), brass(), 0, 0.004, 0).rotation.x = Math.PI / 2;
    put(g, new THREE.SphereGeometry(0.014, 10, 8), mat(0x6a5320, { m: 0.6, r: 0.4 }), 0.02, 0.012, 0); // the clapper
    put(g, lathe([[0.0, 0.136], [0.011, 0.14], [0.009, 0.16], [0.016, 0.2], [0.017, 0.25], [0.012, 0.268], [0.0, 0.272]], 14), mat(0x4a2c16, { r: 0.6 })); // a turned wooden handle
    return g;
  };
  B['red hot brass bell'] = () => {
    const g = B['brass bell']();
    g.traverse((c) => { if (c.isMesh && c.material.metalness > 0.4) { c.material.emissive.setHex(0xff3a10); c.material.emissiveIntensity = 1.2; } });
    return g;
  };

  // ---- jewel-encrusted egg ------------------------------------------------------------------------------------------------------------
  // Crimson enamel ribbed and banded in gold, set with rubies and pearls, crowned, on three scrolled
  // feet. The upper part is a lid on a hinge; the clasp is the large ruby in front.
  B['jewel-encrusted egg'] = (o = {}) => {
    const THREE = T(), g = grp(o.scale ?? 1.5);
    const Hh = 0.19, R = 0.068, SPLIT = 0.1, FOOT = 0.034;
    const radius = (t) => R * Math.sqrt(Math.max(0, 1 - t * t)) * (1 - 0.15 * t);
    const yOf = (t) => FOOT + (Hh / 2) * (t + 1);
    const at = (t, phi, lift = 0) => {
      const r = radius(t), dr = (radius(t + 0.002) - radius(t - 0.002)) / 0.004, dy = Hh / 2;
      const n = new THREE.Vector3(Math.sin(phi) * dy, -dr, Math.cos(phi) * dy).normalize();
      return { p: new THREE.Vector3(Math.sin(phi) * r, yOf(t), Math.cos(phi) * r).addScaledVector(n, lift), n };
    };
    const enamel = mat(0x9a1030, { m: 0.25, r: 0.2, e: 0x38040f, ei: 0.45 });
    const au = gold(), ruby = stone(0xd4182e), pearl = mat(0xf3ede2, { m: 0.1, r: 0.22 });
    const up = new THREE.Vector3(0, 1, 0), d = new THREE.Object3D(), RIBS = 8;
    const cabochon = (parent, q, r) => { // a domed ruby in a gold collar
      const s = put(parent, new THREE.SphereGeometry(r, 12, 8), ruby, q.p.x, q.p.y, q.p.z);
      s.quaternion.setFromUnitVectors(up, q.n);
      s.scale.set(1, 0.55, 1.3);
      const c = put(parent, new THREE.TorusGeometry(r * 1.08, r * 0.2, 6, 18), au, q.p.x, q.p.y, q.p.z);
      c.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), q.n);
      c.scale.y = 1.3;
    };
    function part(lo, hi) {
      const p = new THREE.Group(), prof = [], dots = [];
      for (let i = 0; i <= 26; i++) {
        const t = Math.max(-0.999, Math.min(0.999, lo + (i / 26) * (hi - lo)));
        prof.push(new THREE.Vector2(radius(t), yOf(t)));
      }
      const shell = new THREE.LatheGeometry(prof, 40);
      put(p, shell, enamel);
      const lining = put(p, shell, mat(0xc9a13c, { m: 0.6, r: 0.4 }));
      lining.material.side = THREE.BackSide;
      lining.scale.set(0.985, 1, 0.985);
      for (let i = 0; i < RIBS; i++) { // gold ribs from foot to crown, a string of pearls beside each
        const phi = (i / RIBS) * Math.PI * 2, pts = [];
        for (let k = 0; k <= 30; k++) {
          const t = -0.95 + (k / 30) * 1.9;
          if (t < lo || t > hi) continue;
          pts.push(at(t, phi, 0.001).p);
          if (k % 2 === 0 && radius(t) > R * 0.35) for (const s of [-1, 1]) dots.push(at(t, phi + (s * 0.0075) / Math.max(0.02, radius(t)), 0.002));
        }
        if (pts.length > 2) put(p, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), pts.length * 2, 0.0034, 6, false), au);
        for (const t of i % 2 ? [-0.5, 0.52] : [-0.18]) if (t >= lo && t <= hi) cabochon(p, at(t, phi + Math.PI / RIBS, 0.002), i % 2 ? 0.0075 : 0.0095); // rubies in the panels
      }
      const im = new THREE.InstancedMesh(new THREE.SphereGeometry(0.0026, 8, 6), pearl, dots.length);
      dots.forEach((q, i) => { d.position.copy(q.p); d.updateMatrix(); im.setMatrixAt(i, d.matrix); });
      im.castShadow = true;
      im.frustumCulled = false;
      p.add(im);
      return p;
    }
    const body = part(-1, SPLIT), lid = part(SPLIT, 1);
    const ySplit = yOf(SPLIT), rSplit = radius(SPLIT);
    const ring = (parent, r, y, tube) => { const m = put(parent, new THREE.TorusGeometry(r, tube, 8, 44), au, 0, y, 0); m.rotation.x = Math.PI / 2; return m; };
    ring(body, rSplit + 0.001, ySplit - 0.004, 0.0042); // the wide gold band around the middle
    ring(lid, rSplit + 0.001, ySplit + 0.004, 0.0042);
    cabochon(body, { p: new THREE.Vector3(0, ySplit - 0.004, rSplit + 0.004), n: new THREE.Vector3(0, 0, 1) }, 0.013); // the clasp
    // three scrolled feet
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + 0.5, leg = new THREE.Group();
      const scroll = put(leg, new THREE.TorusGeometry(0.017, 0.0048, 6, 14, Math.PI * 1.35), au, 0.03, 0.019, 0);
      scroll.rotation.z = -0.5;
      put(leg, new THREE.SphereGeometry(0.0075, 8, 6), au, 0.045, 0.0075, 0);
      leg.rotation.y = a;
      body.add(leg);
    }
    put(body, new THREE.CylinderGeometry(0.026, 0.034, 0.012, 16), au, 0, yOf(-0.97) - 0.002, 0);
    // the crown: a collar, four arches over a red cap, an orb and cross on top
    const yTop = yOf(0.95), crown = new THREE.Group();
    ring(crown, radius(0.9) + 0.002, 0, 0.0036);
    put(crown, new THREE.SphereGeometry(0.02, 12, 8), mat(0x7a0d24, { r: 0.6 }), 0, 0.016, 0).scale.y = 0.8;
    for (let i = 0; i < 4; i++) {
      const arch = put(crown, new THREE.TorusGeometry(0.024, 0.0028, 6, 14, Math.PI), au, 0, 0.004, 0);
      arch.rotation.y = (i / 4) * Math.PI;
      put(crown, new THREE.SphereGeometry(0.0034, 8, 6), pearl, Math.sin((i / 4) * Math.PI * 2) * 0.028, 0.004, Math.cos((i / 4) * Math.PI * 2) * 0.028);
    }
    put(crown, new THREE.SphereGeometry(0.007, 10, 8), au, 0, 0.034, 0);
    put(crown, new THREE.BoxGeometry(0.003, 0.016, 0.003), au, 0, 0.047, 0);
    put(crown, new THREE.BoxGeometry(0.011, 0.003, 0.003), au, 0, 0.049, 0);
    crown.position.y = yOf(0.9);
    lid.add(crown);
    const hinge = new THREE.Group();
    hinge.position.set(0, ySplit, -rSplit);
    lid.position.set(0, -ySplit, rSplit);
    hinge.add(lid);
    if (o.open) hinge.rotation.x = -1.75;
    g.add(body, hinge);
    g.userData.slot = [0, ySplit * 0.9, 0]; // where something inside it sits
    return g;
  };
  B['broken jewel-encrusted egg'] = () => { const e = B['jewel-encrusted egg']({ open: true }); e.rotation.z = 0.45; e.position.y = 0.03; return e; };

  // ---- lunch and garlic ---------------------------------------------------------------------------------------------------------------
  B.lunch = () => { // a crusty loaf and a wedge of cheese on a checked cloth
    const THREE = T(), g = grp(1.4);
    const cloth = paint('cloth', 128, 128, (c, w, h) => {
      c.fillStyle = '#e9e4d6'; c.fillRect(0, 0, w, h);
      c.fillStyle = 'rgba(70,90,120,0.45)';
      for (let i = 0; i < w; i += 32) { c.fillRect(i, 0, 12, h); c.fillRect(0, i, w, 12); }
    });
    const cm = mat(0xffffff, { r: 0.95 });
    cm.map = cloth;
    put(g, new THREE.BoxGeometry(0.26, 0.004, 0.2), cm, 0, 0.002, 0).rotation.y = 0.3;
    const loaf = put(g, new THREE.SphereGeometry(0.05, 16, 10), mat(0xb9793a, { r: 0.85, detail: 'burlap' }), -0.03, 0.036, -0.02);
    loaf.scale.set(2, 0.72, 0.9);
    loaf.rotation.y = 0.4;
    for (let i = -1; i <= 1; i++) put(g, new THREE.BoxGeometry(0.007, 0.006, 0.034), mat(0xdcae6c, { r: 0.9 }), -0.03 + i * 0.04, 0.0685 - Math.abs(i) * 0.004, -0.02 + i * 0.017).rotation.y = 1.1; // slashes in the crust
    const cheese = put(g, new THREE.CylinderGeometry(0.048, 0.048, 0.045, 3), mat(0xe8b93a, { r: 0.6 }), 0.085, 0.0265, 0.06); // a wedge
    cheese.scale.set(1.35, 1, 0.8);
    cheese.rotation.y = 2.2;
    for (const [x, y, z] of [[0.085, 0.049, 0.06], [0.1, 0.049, 0.075], [0.07, 0.049, 0.05]]) put(g, new THREE.SphereGeometry(0.007, 8, 6), mat(0xb98a1e, { r: 0.7 }), x, y, z).scale.y = 0.5; // holes
    return g;
  };
  B['clove of garlic'] = () => { // a whole bulb, with one clove broken off beside it
    const THREE = T(), g = grp(1.6);
    const skin = mat(0xf1ebdc, { r: 0.7 });
    const bulb = lathe([[0.0, 0.0], [0.012, 0.001], [0.034, 0.018], [0.036, 0.034], [0.022, 0.054], [0.008, 0.066], [0.005, 0.086], [0.0, 0.088]], 12);
    const bp = bulb.attributes.position;
    for (let i = 0; i < bp.count; i++) { const a = Math.atan2(bp.getZ(i), bp.getX(i)), k = 1 + 0.09 * Math.cos(a * 6); bp.setX(i, bp.getX(i) * k); bp.setZ(i, bp.getZ(i) * k); } // the cloves show through
    bulb.computeVertexNormals();
    put(g, bulb, skin);
    put(g, new THREE.CylinderGeometry(0.013, 0.009, 0.004, 8), mat(0x9a8a6a, { r: 0.9 }), 0, 0.001, 0); // the root end
    const clove = put(g, new THREE.SphereGeometry(0.014, 10, 8), mat(0xe9dcc0, { r: 0.6 }), 0.055, 0.011, 0.02);
    clove.scale.set(0.7, 0.8, 1.6);
    clove.rotation.y = 0.7;
    return g;
  };

  POV.treasures = B;
  // These replace the earlier stand-ins for the same objects.
  if (POV.items && POV.items.builders) Object.assign(POV.items.builders, B);
})(globalThis);
