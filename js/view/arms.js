// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Sachin Shankar. Part of POVork; see LICENSE and NOTICE.
//
// Blades and the jeweled egg, built by hand in code from reference photos of real objects:
// the elvish sword, the nasty knife, the rusty knife and the jewel-encrusted egg.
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

  // ---- jewel-encrusted egg --------------------------------------------------------------------
  // Pale green enamel under a trellis of diamonds, with a pink rose and green leaves in every
  // opening and one large stone on the crown. The upper part is a lid on a hinge.
  function egg(o = {}) {
    const THREE = T();
    const Hh = 0.21, R = 0.074, SPLIT = 0.22; // SPLIT: where the lid meets the body, on t in [-1, 1]
    const radius = (t) => R * Math.sqrt(Math.max(0, 1 - t * t)) * (1 - 0.17 * t);
    const at = (t, phi, lift = 0) => { // a point on the shell, and the outward direction there
      const r = radius(t), y = (Hh / 2) * (t + 1);
      const dr = (radius(t + 0.002) - radius(t - 0.002)) / 0.004, dy = Hh / 2;
      const n = new THREE.Vector3(Math.cos(phi) * dy, -dr, Math.sin(phi) * dy).normalize();
      return { p: new THREE.Vector3(Math.cos(phi) * r, y, Math.sin(phi) * r).addScaledVector(n, lift), n };
    };
    const enamel = mat(0xbccb9c, { m: 0.2, r: 0.3 });
    const gold = mat(0xd9b24a, { m: 0.65, r: 0.28 });
    const silver = mat(0x70757c, { m: 0.6, r: 0.35 });
    const diamond = mat(0xf2f7ff, { m: 0.35, r: 0.08, e: 0x8090a8, ei: 0.25, flat: true });
    const pink = mat(0xf2c4cf, { r: 0.35 }), heart = mat(0xd98a9d, { r: 0.4 }), leaf = mat(0x4f8f3a, { r: 0.4 });
    const N = 10, SWEEP = Math.PI * 0.62, T0 = -0.94, T1 = 0.94;
    const tOf = (s) => T0 + s * (T1 - T0);
    const dummy = new THREE.Object3D(), up = new THREE.Vector3(0, 1, 0);

    function part(lo, hi) {
      const g = new THREE.Group();
      const inside = (t) => t >= lo && t <= hi;
      // the enamel shell, gold inside
      const prof = [];
      for (let i = 0; i <= 26; i++) {
        const t = Math.max(-0.999, Math.min(0.999, lo + (i / 26) * (hi - lo)));
        prof.push(new THREE.Vector2(radius(t), (Hh / 2) * (t + 1)));
      }
      const shellGeo = new THREE.LatheGeometry(prof, 40);
      add(g, new THREE.Mesh(shellGeo, enamel));
      const lining = add(g, new THREE.Mesh(shellGeo, mat(0xc9a13c, { m: 0.6, r: 0.4 })));
      lining.material.side = THREE.BackSide;
      lining.scale.setScalar(0.985);
      lining.position.y = (Hh / 2) * 0.015;
      // the trellis: two sets of strands winding opposite ways, each set with a line of stones
      const stones = [];
      for (let fam = 0; fam < 2; fam++) for (let i = 0; i < N; i++) {
        const pts = [];
        for (let k = 0; k <= 40; k++) {
          const s = k / 40, t = tOf(s);
          if (!inside(t)) continue;
          const phi = (i / N) * Math.PI * 2 + (fam ? -1 : 1) * SWEEP * s;
          pts.push(at(t, phi, 0.0012).p);
          if (k % 1 === 0 && radius(t) > R * 0.2) stones.push(at(t, phi, 0.0028));
        }
        if (pts.length > 2) add(g, new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), pts.length * 2, 0.0024, 5, false), silver));
      }
      const st = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.0019, 0), diamond, stones.length);
      stones.forEach((q, i) => {
        dummy.position.copy(q.p);
        dummy.quaternion.setFromUnitVectors(up, q.n);
        dummy.scale.set(1, 0.7, 1);
        dummy.updateMatrix();
        st.setMatrixAt(i, dummy.matrix);
      });
      g.add(st);
      // a rose in every opening of the trellis, with leaves around it
      const roses = [], leaves = [];
      const ds = Math.PI / (N * SWEEP);
      for (let m = 1; m * ds < 1; m++) for (let i = 0; i < N; i++) {
        const t = tOf(m * ds), phi = ((2 * i + m + 1) * Math.PI) / N;
        if (!inside(t) || radius(t) < R * 0.42) continue;
        const k = Math.min(1, radius(t) / (R * 0.8));
        roses.push({ q: at(t, phi, 0.002), k });
        for (let j = 0; j < 4; j++) {
          const a = j * (Math.PI / 2) + 0.5 + m, d = 0.0105 * k;
          const tt = t + (Math.sin(a) * d) / (Hh / 2), pp = phi + (Math.cos(a) * d) / Math.max(0.01, radius(t));
          if (inside(tt)) leaves.push({ q: at(tt, pp, 0.0016), a, k });
        }
      }
      const petal = new THREE.InstancedMesh(new THREE.SphereGeometry(0.0072, 10, 7), pink, roses.length);
      const bud = new THREE.InstancedMesh(new THREE.SphereGeometry(0.0034, 8, 6), heart, roses.length);
      roses.forEach(({ q, k }, i) => {
        dummy.quaternion.setFromUnitVectors(up, q.n);
        dummy.position.copy(q.p);
        dummy.scale.set(k, 0.5 * k, k);
        dummy.updateMatrix();
        petal.setMatrixAt(i, dummy.matrix);
        dummy.position.addScaledVector(q.n, 0.003 * k);
        dummy.scale.set(k, 0.7 * k, k);
        dummy.updateMatrix();
        bud.setMatrixAt(i, dummy.matrix);
      });
      const lf = new THREE.InstancedMesh(new THREE.SphereGeometry(0.0046, 8, 5), leaf, leaves.length);
      leaves.forEach(({ q, a, k }, i) => {
        dummy.quaternion.setFromUnitVectors(up, q.n).multiply(new THREE.Quaternion().setFromAxisAngle(up, a));
        dummy.position.copy(q.p);
        dummy.scale.set(1.25 * k, 0.28 * k, 0.55 * k);
        dummy.updateMatrix();
        lf.setMatrixAt(i, dummy.matrix);
      });
      g.add(petal, bud, lf);
      for (const im of [st, petal, bud, lf]) { im.castShadow = true; im.frustumCulled = false; }
      return g;
    }

    const g = new THREE.Group();
    const body = part(-1, SPLIT), lid = part(SPLIT, 1);
    const ySplit = (Hh / 2) * (SPLIT + 1), rSplit = radius(SPLIT);
    const ring = (r, y, tube, parent) => { const m = add(parent, new THREE.Mesh(new THREE.TorusGeometry(r, tube, 8, 40), gold), 0, y, 0); m.rotation.x = Math.PI / 2; return m; };
    ring(rSplit + 0.0008, ySplit - 0.0012, 0.0016, body);
    ring(rSplit + 0.0008, ySplit + 0.0012, 0.0016, lid);
    ring(radius(-0.93) + 0.002, (Hh / 2) * 0.07, 0.0028, body); // the foot it stands on
    // the crown: a gold collar and one large stone
    ring(radius(0.955) + 0.001, (Hh / 2) * 1.955, 0.0022, lid);
    const crown = add(lid, new THREE.Mesh(new THREE.IcosahedronGeometry(0.0125, 0), diamond), 0, Hh - 0.001, 0);
    crown.scale.y = 0.6;
    // the clasp at the front, and the hinge the lid swings on at the back
    add(body, new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.012, 0.004), gold), 0, ySplit, rSplit + 0.002);
    const hinge = new THREE.Group();
    hinge.position.set(0, ySplit, -rSplit);
    lid.position.set(0, -ySplit, rSplit);
    hinge.add(lid);
    if (o.open) hinge.rotation.x = -1.75;
    g.add(body, hinge);
    g.position.y = 0.002;
    g.scale.setScalar(o.scale ?? 1.55); // oversize, so the trellis and roses survive the distance
    g.userData.slot = [0, ySplit * 0.6, 0]; // where something inside it sits
    return g;
  }

  POV.arms = { sword, nastyKnife, rustyKnife, egg };
  // These replace the earlier stand-ins for the same objects.
  if (POV.items && POV.items.builders) {
    const I = POV.items.builders;
    I.sword = (o) => sword(o);
    I['nasty knife'] = nastyKnife;
    I['rusty knife'] = rustyKnife;
    I['jewel-encrusted egg'] = (o) => egg(o);
    I['broken jewel-encrusted egg'] = (o) => { const e = egg({ open: true }); e.rotation.z = 0.5; e.position.y = 0.02; return e; };
  }
})(globalThis);
