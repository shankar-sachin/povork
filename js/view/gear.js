// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Sachin Shankar. Part of POVork; see LICENSE and NOTICE.
//
// Everyday gear, built by hand in code: the rope, the shovel, the brown sack, the glass bottle
// and its water, the leaflet, the black book and the pair of candles.
// (The brass lantern is a scanned model and lives in js/view/props.js.)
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
  const grp = (scale = 1) => { const g = new (T().Group)(); g.scale.setScalar(scale); return g; };
  const lathe = (pts, seg = 24) => new (T().LatheGeometry)(pts.map(([r, y]) => new (T().Vector2)(r, y)), seg);
  const painted = {};
  function paint(key, w, h, draw) {
    if (!painted[key]) {
      const THREE = T(), c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      draw(c.getContext('2d'), w, h, H().rand(key.length * 31337 + 5));
      painted[key] = new THREE.CanvasTexture(c);
      painted[key].colorSpace = THREE.SRGBColorSpace;
      painted[key].wrapS = painted[key].wrapT = THREE.RepeatWrapping;
    }
    return painted[key];
  }
  const B = {};

  // ---- rope: a coil of twisted hemp, bound once around, both ends loose ----------------------------
  B.rope = () => {
    const THREE = T(), g = grp(1.2);
    const twist = paint('hemp', 64, 64, (c, w, h) => {
      c.fillStyle = '#b8935a';
      c.fillRect(0, 0, w, h);
      c.strokeStyle = '#9c7842';
      c.lineWidth = 5;
      for (let x = -h; x < w + h; x += 21) { c.beginPath(); c.moveTo(x, h); c.lineTo(x + h, 0); c.stroke(); }
    });
    const hemp = mat(0xffffff, { r: 0.95 });
    hemp.map = twist.clone();
    hemp.map.repeat.set(60, 1);
    hemp.map.needsUpdate = true;
    const pts = [];
    for (let i = 0; i <= 150; i++) { // four loops lying on one another
      const a = (i / 150) * Math.PI * 8, r = 0.12 + 0.012 * Math.sin(a * 0.37) + (i / 150) * 0.012;
      pts.push(new THREE.Vector3(Math.cos(a) * r, 0.016 + (i / 150) * 0.03 + 0.004 * Math.sin(a * 1.3), Math.sin(a) * r * 0.78));
    }
    pts.push(new THREE.Vector3(0.2, 0.014, 0.05), new THREE.Vector3(0.25, 0.013, 0.01)); // one loose end
    put(g, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 320, 0.0125, 7, false), hemp);
    const bind = put(g, new THREE.TorusGeometry(0.036, 0.011, 7, 16), hemp, -0.124, 0.03, 0); // the wrap that holds the coil
    bind.rotation.y = Math.PI / 2;
    const tail = put(g, new THREE.CylinderGeometry(0.0125, 0.0125, 0.09, 7), hemp, -0.17, 0.014, 0.03); // the other end
    tail.rotation.set(Math.PI / 2, 0, 1.0);
    return g;
  };

  // ---- shovel -----------------------------------------------------------------------------------
  B.shovel = () => {
    const THREE = T(), g = grp(1.1), raw = new THREE.Group();
    const wood = mat(0x7a5230, { r: 0.8, detail: 'rough_wood' }), steel = mat(0x8a9097, { m: 0.5, r: 0.45 });
    put(raw, new THREE.CylinderGeometry(0.015, 0.017, 0.62, 10), wood, 0, 0.5, 0); // shaft
    // the D handle
    put(raw, new THREE.CylinderGeometry(0.013, 0.013, 0.11, 8), wood, 0, 0.9, 0).rotation.z = Math.PI / 2;
    for (const s of [-1, 1]) put(raw, new THREE.CylinderGeometry(0.008, 0.008, 0.11, 6), steel, 0.03 * s, 0.855, 0).rotation.z = 0.5 * s;
    put(raw, new THREE.CylinderGeometry(0.019, 0.019, 0.05, 10), steel, 0, 0.805, 0);
    // the blade: a pointed spade, dished, rusty toward the tip
    const rust = paint('spade', 128, 128, (c, w, h, r) => {
      c.fillStyle = '#8a9097';
      c.fillRect(0, 0, w, h);
      for (let i = 0; i < 120; i++) {
        const y = r() * r() * h, x = r() * w, rad = 4 + r() * 14;
        const grd = c.createRadialGradient(x, y, 0, x, y, rad);
        grd.addColorStop(0, '#7a3e1c'); grd.addColorStop(1, '#7a3e1c00');
        c.globalAlpha = 0.5;
        c.fillStyle = grd;
        c.fillRect(x - rad, y - rad, rad * 2, rad * 2);
      }
      c.globalAlpha = 1;
    });
    const bm = mat(0xd8dadc, { m: 0.45, r: 0.5, double: true });
    bm.map = rust.clone();
    bm.map.repeat.set(5.5, 4);
    bm.map.offset.set(0.5, 0);
    bm.map.needsUpdate = true;
    const bs = new THREE.Shape();
    bs.moveTo(-0.07, 0.2);
    bs.lineTo(0.07, 0.2);
    bs.quadraticCurveTo(0.082, 0.09, 0.04, 0.02);
    bs.quadraticCurveTo(0.0, -0.03, -0.04, 0.02);
    bs.quadraticCurveTo(-0.082, 0.09, -0.07, 0.2);
    const blade = new THREE.ExtrudeGeometry(bs, { depth: 0.004, bevelEnabled: false, curveSegments: 14 });
    const bp = blade.attributes.position;
    for (let i = 0; i < bp.count; i++) bp.setZ(i, bp.getZ(i) + 4 * Math.pow(bp.getX(i), 2)); // dish it
    blade.computeVertexNormals();
    put(raw, blade, bm, 0, 0, -0.004);
    put(raw, new THREE.CylinderGeometry(0.018, 0.024, 0.09, 10), steel, 0, 0.2, 0.004); // socket
    raw.rotation.x = -Math.PI / 2 + 0.03;
    raw.position.set(0, 0.03, 0.45);
    g.add(raw);
    g.rotation.y = 0.9;
    return g;
  };

  // ---- brown sack: burlap, tied at the neck ---------------------------------------------------------
  B['brown sack'] = (o = {}) => {
    const THREE = T(), g = grp(1.25);
    const burlap = mat(0xa9825a, { r: 0.95, detail: 'burlap', detailMap: true, repeat: 3, double: true });
    const open = !!o.open;
    const sack = lathe(open
      ? [[0.0, 0.0], [0.08, 0.004], [0.12, 0.05], [0.125, 0.12], [0.11, 0.19], [0.1, 0.24], [0.105, 0.27]]
      : [[0.0, 0.0], [0.08, 0.004], [0.12, 0.05], [0.125, 0.12], [0.1, 0.18], [0.05, 0.215], [0.036, 0.228], [0.05, 0.25], [0.075, 0.275], [0.07, 0.28]], 22);
    const sp = sack.attributes.position;
    for (let i = 0; i < sp.count; i++) { // slumped, creased cloth
      const a = Math.atan2(sp.getZ(i), sp.getX(i)), y = sp.getY(i), k = 1 + 0.07 * Math.sin(a * 6 + y * 26) + 0.05 * Math.sin(a * 2 + 1);
      sp.setX(i, sp.getX(i) * k);
      sp.setZ(i, sp.getZ(i) * k);
    }
    sack.computeVertexNormals();
    put(g, sack, burlap);
    if (!open) {
      const tie = mat(0x6b4f2a, { r: 0.95 });
      put(g, new THREE.TorusGeometry(0.039, 0.006, 6, 16), tie, 0, 0.226, 0).rotation.x = Math.PI / 2;
      for (const s of [-1, 1]) put(g, new THREE.CylinderGeometry(0.004, 0.004, 0.07, 5), tie, 0.045, 0.2, 0.012 * s).rotation.z = 0.5 + 0.2 * s; // the ends of the cord
    }
    g.userData.slot = [0, 0.28, 0];
    return g;
  };

  // ---- glass bottle and its water -----------------------------------------------------------------------
  B['glass bottle'] = () => {
    const THREE = T(), g = grp(1.3);
    const glass = mat(0xcfe8ee, { m: 0.1, r: 0.05, op: 0.32, double: true });
    put(g, lathe([[0.0, 0.0], [0.05, 0.002], [0.054, 0.012], [0.054, 0.13], [0.046, 0.158], [0.022, 0.185], [0.018, 0.2], [0.018, 0.235], [0.023, 0.24], [0.023, 0.25], [0.017, 0.252]], 26), glass).castShadow = false;
    put(g, lathe([[0.0, 0.006], [0.049, 0.008], [0.049, 0.105], [0.0, 0.105]], 22), mat(0x6fb6d8, { r: 0.08, op: 0.5 }), 0, 0, 0).castShadow = false; // the water in it
    put(g, new THREE.CylinderGeometry(0.0165, 0.0145, 0.03, 12), mat(0xb98a55, { r: 0.9 }), 0, 0.256, 0); // cork
    return g;
  };
  B['quantity of water'] = (o = {}) => { // inside the bottle it is drawn by the bottle; loose, it is a puddle
    const THREE = T(), g = grp(1);
    if (o.holder) return g;
    const pool = put(g, new THREE.CircleGeometry(0.2, 24), mat(0x6fb6d8, { r: 0.05, m: 0.2, op: 0.55 }), 0, 0.004, 0);
    pool.rotation.x = -Math.PI / 2;
    pool.scale.set(1, 0.75, 1);
    pool.castShadow = false;
    return g;
  };

  // ---- leaflet: a folded sheet with the game's greeting on it ------------------------------------------------
  B.leaflet = () => {
    const THREE = T(), g = grp(1.3);
    const page = paint('leaflet', 256, 320, (c, w, h, r) => {
      c.fillStyle = '#efe6cf';
      c.fillRect(0, 0, w, h);
      c.fillStyle = '#3a2f22';
      c.font = 'bold 22px Georgia, serif';
      c.textAlign = 'center';
      c.fillText('WELCOME TO ZORK!', w / 2, 44);
      c.strokeStyle = '#4a3d2e';
      c.lineWidth = 2;
      for (let y = 76; y < h - 30; y += 20) { // lines of small print
        c.beginPath();
        c.moveTo(22, y);
        for (let x = 22; x < w - 22 - r() * 60; x += 6) c.lineTo(x, y + (r() - 0.5) * 3);
        c.stroke();
      }
    });
    const pm = mat(0xffffff, { r: 0.95, double: true });
    pm.map = page;
    const sheet = new THREE.PlaneGeometry(0.19, 0.24, 6, 1);
    const sp = sheet.attributes.position;
    for (let i = 0; i < sp.count; i++) sp.setZ(i, 0.012 * Math.abs(Math.sin((sp.getX(i) / 0.19 + 0.5) * Math.PI * 1.5))); // the folds stand up a little
    sheet.computeVertexNormals();
    const m = put(g, sheet, pm, 0, 0.004, 0);
    m.rotation.x = -Math.PI / 2;
    g.rotation.y = 0.4;
    return g;
  };

  // ---- black book ----------------------------------------------------------------------------------------------
  B['black book'] = () => {
    const THREE = T(), g = grp(1.25);
    const leather = mat(0x15120f, { r: 0.6, detail: 'burlap' }), gilt = mat(0xcaa23c, { m: 0.6, r: 0.35 });
    put(g, new THREE.BoxGeometry(0.2, 0.012, 0.27), leather, 0, 0.006, 0);
    put(g, new THREE.BoxGeometry(0.185, 0.04, 0.255), mat(0xe6dcc2, { r: 0.9 }), 0.004, 0.032, 0); // the pages
    put(g, new THREE.BoxGeometry(0.2, 0.012, 0.27), leather, 0, 0.058, 0);
    put(g, new THREE.BoxGeometry(0.014, 0.064, 0.27), leather, -0.1, 0.032, 0); // spine
    for (const z of [-0.08, 0, 0.08]) put(g, new THREE.BoxGeometry(0.018, 0.066, 0.008), gilt, -0.1, 0.032, z); // bands on the spine
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) put(g, new THREE.BoxGeometry(0.03, 0.003, 0.03), gilt, 0.084 * sx, 0.0655, 0.119 * sz); // corner pieces
    put(g, new THREE.TorusGeometry(0.034, 0.004, 6, 24), gilt, 0, 0.065, 0).rotation.x = Math.PI / 2; // a sigil on the cover
    const star = put(g, new THREE.CylinderGeometry(0.026, 0.026, 0.003, 3), gilt, 0, 0.0655, 0);
    put(g, new THREE.CylinderGeometry(0.026, 0.026, 0.003, 3), gilt, 0, 0.0655, 0).rotation.y = Math.PI;
    star.rotation.y = 0;
    put(g, new THREE.BoxGeometry(0.012, 0.002, 0.06), mat(0x8a1420, { r: 0.7 }), 0.03, 0.03, 0.155); // a ribbon marking a page
    g.rotation.y = -0.5;
    return g;
  };

  // ---- pair of candles ---------------------------------------------------------------------------------------------
  B['pair of candles'] = (o = {}) => {
    const THREE = T(), g = grp(1.25);
    const wax = mat(0xefe6cc, { r: 0.55, e: o.on ? 0x4a2a0a : 0x000000, ei: 0.5 });
    [[-0.035, 0.2, 0.019], [0.035, 0.15, 0.021]].forEach(([x, h, r], k) => {
      put(g, new THREE.CylinderGeometry(r * 0.94, r, h, 14), wax, x, h / 2, 0);
      put(g, new THREE.CylinderGeometry(r * 1.3, r * 1.45, 0.012, 14), wax, x, 0.006, 0); // a pool of wax at the foot
      for (let i = 0; i < 5; i++) { // runs of wax down the side
        const a = i * 1.7 + k, len = 0.02 + ((i * 7 + k * 3) % 5) * 0.012;
        put(g, new THREE.SphereGeometry(0.0055, 8, 6), wax, x + Math.cos(a) * r * 0.96, h - len, Math.sin(a) * r * 0.96).scale.y = len / 0.011 + 1;
      }
      put(g, new THREE.CylinderGeometry(0.0015, 0.0015, 0.016, 5), mat(0x1a1612), x, h + 0.008, 0); // wick
      if (o.on) {
        put(g, new THREE.SphereGeometry(0.008, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffe9b8 }), x, h + 0.022, 0).scale.y = 1.9;
        const flame = put(g, new THREE.ConeGeometry(0.012, 0.045, 8), mat(0xffa030, { e: 0xff8a20, ei: 1.6, op: 0.5 }), x, h + 0.036, 0);
        flame.castShadow = false;
        flame.userData.noShadowCast = true;
      }
    });
    if (o.on) {
      const light = new THREE.PointLight(0xffc070, 5, 6, 2);
      light.position.set(0, 0.26, 0);
      g.add(light);
      g.userData.glow = 0xffc070;
    }
    return g;
  };

  POV.gear = B;
  // These replace the earlier stand-ins for the same objects.
  if (POV.items && POV.items.builders) Object.assign(POV.items.builders, B);
})(globalThis);
