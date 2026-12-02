// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Sachin Shankar. Part of POVork; see LICENSE and NOTICE.
// Scenery props and object meshes. Original low-poly designs built from primitives at runtime.
//   POV.props[type](spec, look, ctx) -> THREE.Object3D    (room dressing named in js/data/rooms3d.js)
//   POV.items.build(object)           -> THREE.Object3D   (game objects, by the name the game prints)
(function (G) {
  'use strict';
  const POV = (G.POV = G.POV || {});
  const T = () => G.THREE;
  const H = () => POV.charHelpers;

  function mat(c, o) { return H().mat(c, o); }
  function mesh(g, m, x, y, z) { return H().mesh(g, m, x, y, z); }
  function group(x, y, z) { return H().group(x, y, z); }

  // Side name -> unit vector on the floor plane (north is -z).
  const SIDE = {
    n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0],
    ne: [0.707, -0.707], nw: [-0.707, -0.707], se: [0.707, 0.707], sw: [-0.707, 0.707],
  };
  POV.SIDE = SIDE;
  // Facing angle (rotation.y) so an object's +z faces into the room from that side.
  function faceIn(side) {
    const [x, z] = SIDE[side] || SIDE.n;
    return Math.atan2(-x, -z);
  }
  POV.faceIn = faceIn;

  // Scatter positions in a ring or toward one side, avoiding the center where the player stands.
  function scatter(n, seed, opts = {}) {
    const r = H().rand(seed);
    const out = [];
    const inner = opts.inner ?? 5;
    const outer = opts.outer ?? 16;
    for (let i = 0; i < n; i++) {
      let a = r() * Math.PI * 2;
      if (opts.side && SIDE[opts.side]) {
        const [sx, sz] = SIDE[opts.side];
        a = Math.atan2(sz, sx) + (r() - 0.5) * 1.6;
      }
      const d = inner + r() * (outer - inner);
      out.push([Math.cos(a) * d, Math.sin(a) * d, r()]);
    }
    return out;
  }

  // =====================================================================================
  // Room dressing
  // =====================================================================================
  const P = {};

  P.trees = (s, look, ctx) => {
    // Real trees: bark-textured trunks and branches, leaf canopies that sway in the wind.
    const view = ctx.view;
    const avoid = view && view.avoid;
    return POV.nature.forest(ctx, Math.round((s.n || 20) * (0.55 + 0.45 * (ctx.foliage ?? 1))), {
      side: s.side, inner: s.inner ?? 6.5, outer: s.outer ?? 26, seed: (s.n || 20) * 7 + (s.side || '').length, avoid,
    });
  };

  P.bigtree = (s) => {
    const THREE = T();
    const g = group(...(s.at ? [s.at[0], 0, s.at[1]] : [3, 0, -2]));
    const bark = mat(0x55402c);
    g.add(mesh(new THREE.CylinderGeometry(0.35, 0.6, 7, 8), bark, 0, 3.5, 0));
    for (let i = 0; i < 5; i++) {
      const b = mesh(new THREE.CylinderGeometry(0.08, 0.16, 2.2, 5), bark, 0, 2.4 + i * 0.7, 0);
      b.rotation.z = 1.0;
      b.rotation.y = i * 1.3;
      b.position.x = Math.cos(i * 1.3) * 0.8;
      b.position.z = -Math.sin(i * 1.3) * 0.8;
      g.add(b);
    }
    g.add(mesh(new THREE.IcosahedronGeometry(2.6, 1), mat(0x2f5a2a), 0, 7.5, 0));
    return g;
  };

  P.branches = () => {
    const THREE = T();
    const g = group();
    const bark = mat(0x55402c);
    // You are up in the tree: a trunk beside you and limbs below.
    g.add(mesh(new THREE.CylinderGeometry(0.35, 0.45, 14, 8), bark, 1.2, -1, -0.6));
    for (let i = 0; i < 6; i++) {
      const b = mesh(new THREE.CylinderGeometry(0.07, 0.14, 3, 5), bark, 0, -0.5 - i * 0.6, 0);
      b.rotation.z = 1.2;
      b.rotation.y = i * 1.1;
      g.add(b);
    }
    g.add(mesh(new THREE.BoxGeometry(2.4, 0.15, 1.4), bark, 0, -0.05, 0)); // a broad limb to stand on
    const leaves = mat(0x3d6e33);
    for (let i = 0; i < 10; i++) g.add(mesh(new THREE.IcosahedronGeometry(1 + (i % 3) * 0.4, 0), leaves, Math.cos(i) * 3, 1.5 + (i % 4) * 0.6, Math.sin(i * 1.7) * 3));
    return g;
  };

  P.house = (s, look) => {
    const THREE = T();
    const side = s.side || 'e';
    const g = group();
    const [sx, sz] = SIDE[side];
    const d = 7;
    g.position.set(sx * (d + 4), 0, sz * (d + 4));
    g.rotation.y = faceIn(side);
    const white = mat(0xeeeae0);
    const trim = mat(0x8a8478);
    const roof = mat(0x5a4a44);
    // Walls: 14 wide, 4.2 tall, 8 deep; front face at local z=+4 (toward the player).
    g.add(mesh(new THREE.BoxGeometry(14, 4.2, 8), white, 0, 2.1, 0));
    const roofGeo = new THREE.CylinderGeometry(0.01, 6, 3, 4, 1);
    const r = mesh(roofGeo, roof, 0, 5.7, 0);
    r.rotation.y = Math.PI / 4;
    r.scale.set(1.75, 1, 1);
    g.add(r);
    g.add(mesh(new THREE.BoxGeometry(0.8, 2.2, 0.8), mat(0x8a5040), 3.5, 6.5, -1)); // chimney
    // Boarded windows across the front.
    const board = mat(0x7a5b3a);
    for (const x of [-4.5, 4.5]) {
      g.add(mesh(new THREE.BoxGeometry(1.6, 1.4, 0.1), mat(0x30302c), x, 2.4, 4.02));
      for (const k of [-0.35, 0.05, 0.4]) g.add(mesh(new THREE.BoxGeometry(1.9, 0.22, 0.08), board, x, 2.4 + k, 4.1).rotateZ(k * 0.3));
    }
    if (s.door === 'boarded') {
      g.add(mesh(new THREE.BoxGeometry(1.5, 2.6, 0.1), mat(0x5a3a22), 0, 1.3, 4.03));
      for (const k of [-0.6, 0.1, 0.8]) g.add(mesh(new THREE.BoxGeometry(2.0, 0.24, 0.08), board, 0, 1.3 + k, 4.1).rotateZ(-k * 0.2));
    }
    if (s.window) {
      // A small window that can stand open: the 'in' exit marker sits here.
      const win = group(0, 1.6, 4.02);
      win.add(mesh(new THREE.BoxGeometry(1.3, 1.1, 0.06), mat(0x1a1a18)));
      const sash = mesh(new THREE.BoxGeometry(1.2, 0.5, 0.05), mat(0xa8c8d8, { op: 0.5 }), 0, 0, 0.04);
      sash.name = 'sash';
      win.add(sash);
      win.add(mesh(new THREE.BoxGeometry(1.45, 0.08, 0.12), trim, 0, -0.58, 0.04));
      win.userData.windowFor = s.window;
      win.userData.sash = sash;
      g.add(win);
      g.userData.window = win;
    }
    return g;
  };

  P.barrow = (s) => {
    const THREE = T();
    const g = group();
    const [sx, sz] = SIDE[s.side || 'w'];
    g.position.set(sx * 9, 0, sz * 9);
    g.rotation.y = faceIn(s.side || 'w');
    const stone = mat(0x7a7a74);
    g.add(mesh(new THREE.SphereGeometry(5, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), mat(0x5f6b45), 0, 0, -2));
    g.add(mesh(new THREE.BoxGeometry(0.7, 3.2, 0.7), stone, -1.4, 1.6, 2.6));
    g.add(mesh(new THREE.BoxGeometry(0.7, 3.2, 0.7), stone, 1.4, 1.6, 2.6));
    g.add(mesh(new THREE.BoxGeometry(3.6, 0.6, 0.9), stone, 0, 3.4, 2.6));
    g.add(mesh(new THREE.BoxGeometry(2.1, 2.9, 0.3), mat(0x2a2a28), 0, 1.45, 2.5)); // the stone door
    return g;
  };

  P.leaves = () => {
    const THREE = T();
    const g = group();
    const cols = [0x8a5a2a, 0xa8742e, 0x6e4a24];
    for (const [x, z, k] of scatter(40, 99, { inner: 0.5, outer: 4 })) {
      const l = mesh(new THREE.CircleGeometry(0.12, 5), mat(cols[Math.floor(k * 3)], { double: true }), x * 0.4, 0.02, z * 0.4);
      l.rotation.x = -Math.PI / 2;
      l.rotation.z = k * 6;
      g.add(l);
    }
    return g;
  };

  P.path = () => {
    const THREE = T();
    const p = mesh(new THREE.PlaneGeometry(2.2, 40), mat(0x8a7656), 0, 0.01, 0);
    p.rotation.x = -Math.PI / 2;
    return p;
  };

  P.cliffs = (s, look) => {
    const THREE = T();
    const g = group();
    const rock = mat(look.wall || 0xb5794f);
    const rock2 = mat(look.accent || 0x6f4a33);
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2;
      const h = (s.high ? 30 : 14) + (i % 4) * 4;
      const c = mesh(new THREE.CylinderGeometry(3, 5, h, 5), i % 2 ? rock : rock2, Math.cos(a) * 26, h / 2 - 2, Math.sin(a) * 26);
      c.rotation.y = i;
      g.add(c);
    }
    return g;
  };

  P.water = (s, look) => {
    const THREE = T();
    const m = mat(0x2b5d78, { r: 0.25, m: 0.1, op: 0.92 });
    const w = mesh(new THREE.PlaneGeometry(80, 80, 20, 20), m, 0, -0.4, 0);
    w.rotation.x = -Math.PI / 2;
    if (s.side) {
      const [sx, sz] = SIDE[s.side];
      w.position.set(sx * 47, -0.4, sz * 47);
    }
    w.userData.water = true;
    return w;
  };

  P.lake = (s, look, ctx) => {
    // The reservoir: full of water until the dam drains it, then a muddy bed.
    const THREE = T();
    const g = group();
    const drained = ctx && ctx.flags && ctx.flags.reservoirDrained;
    const m = drained ? mat(0x4e4234) : mat(0x2b5d78, { r: 0.25, m: 0.1, op: 0.92 });
    const w = mesh(new THREE.PlaneGeometry(40, 40, 12, 12), m, 0, drained ? -0.6 : -0.3, 0);
    w.rotation.x = -Math.PI / 2;
    if (s.side) {
      const [sx, sz] = SIDE[s.side];
      w.position.set(sx * 23, w.position.y, sz * 23);
    }
    w.userData.water = !drained;
    g.add(w);
    return g;
  };

  P.stream = (s) => P.water({ side: s.side }, {});

  P.cliffwalls = (s, look) => {
    const THREE = T();
    const g = group();
    const rock = mat(look.wall || 0x4d4438);
    for (const side of [-1, 1]) {
      for (let i = 0; i < 8; i++) {
        const c = mesh(new THREE.BoxGeometry(4, 18 + (i % 3) * 5, 6), rock, side * (9 + (i % 2)), 8, -24 + i * 7);
        c.rotation.y = i * 0.4;
        g.add(c);
      }
    }
    return g;
  };

  P.whitecliffs = (s) => {
    const THREE = T();
    const g = group();
    const [sx, sz] = SIDE[s.side || 'w'];
    for (let i = 0; i < 6; i++) {
      const c = mesh(new THREE.BoxGeometry(5, 22, 5), mat(0xe8e4d8), sx * 12 + (i - 3) * sz * 5, 9, sz * 12 + (i - 3) * sx * 5);
      c.rotation.y = i;
      g.add(c);
    }
    return g;
  };

  P.falls = (s) => {
    const THREE = T();
    const g = group();
    const [sx, sz] = SIDE[s.side || 'e'];
    g.position.set(sx * 16, 0, sz * 16);
    g.rotation.y = faceIn(s.side || 'e');
    const water = mat(0xbfe3f0, { op: 0.75, e: 0x335566, ei: 0.4, double: true });
    const sheet = mesh(new THREE.PlaneGeometry(10, 26, 6, 12), water, 0, 9, 0);
    sheet.userData.falls = true;
    g.add(sheet);
    g.add(mesh(new THREE.SphereGeometry(5, 10, 6), mat(0xffffff, { op: 0.35 }), 0, -2, 1));
    return g;
  };

  P.rainbow = (s) => {
    const THREE = T();
    const g = group();
    const [sx, sz] = SIDE[s.side || 'w'];
    g.position.set(sx * 10, -2, sz * 10);
    g.rotation.y = faceIn(s.side || 'w') + Math.PI / 2;
    const cols = [0xe94a3f, 0xf29a3a, 0xf2d64b, 0x5fbf5a, 0x4a8ad9, 0x7a5ad0];
    cols.forEach((c, i) => {
      const arc = mesh(new THREE.TorusGeometry(18 - i * 0.5, 0.25, 4, 40, Math.PI), mat(c, { op: 0.75, e: c, ei: 0.35 }), 0, 0, 0);
      g.add(arc);
    });
    return g;
  };

  P.rainbowdeck = () => {
    const THREE = T();
    const g = group();
    const cols = [0xe94a3f, 0xf29a3a, 0xf2d64b, 0x5fbf5a, 0x4a8ad9, 0x7a5ad0];
    cols.forEach((c, i) => g.add(mesh(new THREE.BoxGeometry(40, 0.1, 0.5), mat(c, { op: 0.85, e: c, ei: 0.35 }), 0, -0.05, -1.25 + i * 0.5)));
    return g;
  };

  P.damwall = (s) => {
    const THREE = T();
    const g = group();
    g.add(mesh(new THREE.BoxGeometry(40, 1, 5), mat(0x9ea1a3), 0, -0.5, 0));
    for (const side of [-1, 1]) g.add(mesh(new THREE.BoxGeometry(40, 1, 0.2), mat(0x6e7173), 0, 0.5, side * 2.4));
    // the sluice gates below
    for (let i = -3; i <= 3; i++) g.add(mesh(new THREE.BoxGeometry(2, 4, 0.3), mat(0x5a5d60), i * 3.5, -3, 2.6));
    return g;
  };

  P.damface = (s) => {
    const THREE = T();
    const g = group();
    const [sx, sz] = SIDE[s.side || 'n'];
    const wall = mesh(new THREE.BoxGeometry(40, 24, 4), mat(0x9ea1a3), sx * 12, 11, sz * 12);
    wall.rotation.y = faceIn(s.side || 'n');
    g.add(wall);
    return g;
  };

  P.controlpanel = (s) => {
    const THREE = T();
    const g = group(s.at[0], 0, s.at[1]);
    g.add(mesh(new THREE.BoxGeometry(1.6, 1.2, 0.6), mat(0x4a5a6a), 0, 0.6, 0));
    g.add(mesh(new THREE.BoxGeometry(1.4, 0.5, 0.05), mat(0x2a3a2a, { e: 0x1a3a1a, ei: 0.6 }), 0, 1.0, 0.31));
    // the big bolt
    const bolt = mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.3, 6), mat(0x8a8f92, { m: 0.7, r: 0.4 }), 0.5, 0.75, 0.4);
    bolt.rotation.x = Math.PI / 2;
    g.add(bolt);
    g.add(mesh(new THREE.IcosahedronGeometry(0.08, 0), mat(0x3aff6a, { e: 0x20ff40, ei: 1.5 }), -0.5, 1.0, 0.33)); // the green bubble
    return g;
  };

  P.desk = (s) => {
    const THREE = T();
    const g = group(s.at[0], 0, s.at[1]);
    g.add(mesh(new THREE.BoxGeometry(3, 1.1, 0.9), mat(0x6a5a48), 0, 0.55, 0));
    return g;
  };

  P.buttons = (s) => {
    const THREE = T();
    const g = group();
    const [sx, sz] = SIDE[s.side || 'n'];
    g.position.set(sx * 3.9, 0, sz * 3.9);
    g.rotation.y = faceIn(s.side || 'n');
    g.add(mesh(new THREE.BoxGeometry(3, 1.6, 0.2), mat(0x5a6068), 0, 1.5, 0));
    const cols = [0xd8c23a, 0x8a5a2a, 0xc83a3a, 0x3a6ad8];
    cols.forEach((c, i) => g.add(mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.1, 10), mat(c, { e: c, ei: 0.25 }), -1.05 + i * 0.7, 1.5, 0.15).rotateX(Math.PI / 2)));
    return g;
  };

  P.toolchests = (s) => {
    const THREE = T();
    const g = group();
    const [sx, sz] = SIDE[s.side || 'e'];
    g.position.set(sx * 3.6, 0, sz * 3.6);
    g.rotation.y = faceIn(s.side || 'e');
    for (let i = -1; i <= 1; i++) g.add(mesh(new THREE.BoxGeometry(1.1, 1.2, 0.6), mat(0x8a2a2a, { m: 0.4, r: 0.5 }), i * 1.3, 0.6, 0));
    return g;
  };

  P.pipe = (s) => {
    const THREE = T();
    const [sx, sz] = SIDE[s.side || 'w'];
    const p = mesh(new THREE.CylinderGeometry(0.25, 0.25, 8, 8), mat(0x6a7a7a, { m: 0.5, r: 0.5 }), sx * 4.2, 2.6, sz * 4.2);
    p.rotation.x = Math.PI / 2;
    p.rotation.y = faceIn(s.side || 'w');
    return p;
  };

  P.table = (s) => {
    const THREE = T();
    const g = group(s.at[0], 0, s.at[1]);
    const wood = mat(0x8a6440);
    g.add(mesh(new THREE.BoxGeometry(2.4, 0.1, 1.2), wood, 0, 0.9, 0));
    for (const x of [-1.05, 1.05]) for (const z of [-0.5, 0.5]) g.add(mesh(new THREE.BoxGeometry(0.1, 0.9, 0.1), wood, x, 0.45, z));
    g.userData.surfaceY = 0.95;
    return g;
  };

  P.chimney = (s, look) => {
    const THREE = T();
    const [sx, sz] = SIDE[s.side || 'n'];
    const g = group(sx * (look.size[0] / 2 - 0.6), 0, sz * (look.size[2] / 2 - 0.6));
    g.add(mesh(new THREE.BoxGeometry(1.4, look.size[1], 1), mat(0x7a5040), 0, look.size[1] / 2, 0));
    g.add(mesh(new THREE.BoxGeometry(0.9, 0.9, 0.2), mat(0x111111), 0, 0.5, 0.45));
    return g;
  };

  P.fireplace = (s, look) => P.chimney(s, look);

  P.stairs = (s, look) => {
    const THREE = T();
    const g = group();
    const [sx, sz] = SIDE[s.side || 'n'];
    const wood = mat(0x6b4e33);
    const steps = 8;
    for (let i = 0; i < steps; i++) {
      const st = mesh(new THREE.BoxGeometry(1.2, 0.18, 0.4), wood, s.x || 0, i * (look.size[1] / steps), sz * (look.size[2] / 2 - 2.2 + i * 0.25) + 0);
      if (sx) st.position.set(sx * (look.size[0] / 2 - 2.2 + i * 0.25), i * (look.size[1] / steps), s.x || 0);
      g.add(st);
    }
    return g;
  };

  P.rug = (s, ctx) => {
    // The carpet is drawn by the 'carpet' object mesh; this is just a placeholder anchor.
    return group();
  };

  P.woodendoor = (s, look) => {
    const THREE = T();
    const [sx, sz] = SIDE[s.side || 'w'];
    const g = group(sx * (look.size[0] / 2 - 0.06), 0, sz * (look.size[2] / 2 - 0.06));
    g.rotation.y = faceIn(s.side || 'w');
    g.add(mesh(new THREE.BoxGeometry(1.3, 2.3, 0.08), mat(0x5a3a22), 0, 1.15, 0));
    // gothic lettering panel, nailed shut
    g.add(mesh(new THREE.BoxGeometry(0.9, 0.3, 0.02), mat(0xc9a13c), 0, 1.8, 0.05));
    for (const y of [0.4, 1.15, 1.9]) g.add(mesh(new THREE.BoxGeometry(1.4, 0.1, 0.05), mat(0x3a2616), 0, y, 0.06));
    for (const y of [0.4, 1.15, 1.9]) for (const x of [-0.6, 0.6]) g.add(mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.04, 5), mat(0x777777, { m: 0.7 }), x, y, 0.09).rotateX(Math.PI / 2));
    return g;
  };

  P.sofa = (s, look) => {
    const THREE = T();
    const [sx, sz] = SIDE[s.side || 's'];
    const g = group(sx * (look.size[0] / 2 - 1), 0, sz * (look.size[2] / 2 - 1));
    g.rotation.y = faceIn(s.side || 's');
    const cloth = mat(0x7a3a3a);
    g.add(mesh(new THREE.BoxGeometry(2.4, 0.45, 0.9), cloth, 0, 0.35, 0));
    g.add(mesh(new THREE.BoxGeometry(2.4, 0.7, 0.25), cloth, 0, 0.75, -0.35));
    return g;
  };

  P.rafters = (s, look) => {
    const THREE = T();
    const g = group();
    for (let i = -2; i <= 2; i++) g.add(mesh(new THREE.BoxGeometry(look.size[0], 0.15, 0.15), mat(0x4e3a28), 0, look.size[1] - 0.1, i * 1.1));
    return g;
  };

  P.ramp = (s, look) => {
    const THREE = T();
    const [sx, sz] = SIDE[s.side || 'w'];
    const r = mesh(new THREE.BoxGeometry(2, 0.2, 4), mat(0x5a544a), sx * (look.size[0] / 2 - 1), 1.2, sz * (look.size[2] / 2 - 1));
    r.rotation.z = 0.55 * -sx;
    return r;
  };

  P.chasm = (s, look) => {
    const THREE = T();
    const [sx, sz] = SIDE[s.side || 'n'];
    const hole = mesh(new THREE.PlaneGeometry(look.size[0], 2), mat(0x050505), sx * (look.size[0] / 2 - 1.2), 0.01, sz * (look.size[2] / 2 - 1.2));
    hole.rotation.x = -Math.PI / 2;
    if (sx) hole.rotation.z = Math.PI / 2;
    return hole;
  };

  P.frames = (s, look) => {
    const THREE = T();
    const g = group();
    const cols = [0x8a3a3a, 0x3a6a8a, 0xc9a13c, 0x5a7a3a, 0x7a5a9a, 0xd8a070];
    for (let i = 0; i < (s.n || 6); i++) {
      const side = ['n', 's', 'e', 'w'][i % 4];
      const [sx, sz] = SIDE[side];
      const f = group(sx * (look.size[0] / 2 - 0.05), 1.8, sz * (look.size[2] / 2 - 0.05));
      f.rotation.y = faceIn(side);
      f.position.x += sz ? (i - 2) * 1.3 : 0;
      f.position.z += sx ? (i - 2) * 1.0 : 0;
      f.add(mesh(new THREE.BoxGeometry(1.1, 0.8, 0.06), mat(0x6a4a20)));
      f.add(mesh(new THREE.PlaneGeometry(0.9, 0.6), mat(cols[i % cols.length]), 0, 0, 0.035));
      g.add(f);
    }
    return g;
  };

  P.paintspots = (s) => {
    const THREE = T();
    const g = group();
    const cols = [0xd83a3a, 0x3a8ad8, 0xe8c83a, 0x5ac85a];
    for (const [x, z, k] of scatter(s.n || 12, 55, { inner: 0.5, outer: 2.5 })) {
      const spot = mesh(new THREE.CircleGeometry(0.12 + k * 0.2, 7), mat(cols[Math.floor(k * 4)]), x, 0.015, z);
      spot.rotation.x = -Math.PI / 2;
      g.add(spot);
    }
    return g;
  };

  P.scratches = (s, look) => {
    const THREE = T();
    const g = group();
    for (let i = 0; i < 12; i++) {
      const side = ['n', 'e', 'w'][i % 3];
      const [sx, sz] = SIDE[side];
      const sc = mesh(new THREE.BoxGeometry(0.04, 0.9, 0.01), mat(0x2a1a14), sx * (look.size[0] / 2 - 0.02) + (sz ? (i - 6) * 0.3 : 0), 1.3 + (i % 3) * 0.2, sz * (look.size[2] / 2 - 0.02) + (sx ? (i - 6) * 0.3 : 0));
      sc.rotation.y = faceIn(side);
      sc.rotation.z = 0.4;
      g.add(sc);
    }
    return g;
  };

  P.bones = (s) => {
    const THREE = T();
    const g = group();
    const bone = mat(0xdcd2b8);
    for (const [x, z, k] of scatter(s.n || 6, 17 + (s.n || 6), { inner: 1.8, outer: 3.4 })) {
      const b = mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.4, 5), bone, x, 0.04, z);
      b.rotation.z = Math.PI / 2;
      b.rotation.y = k * 6;
      g.add(b);
      g.add(mesh(new THREE.IcosahedronGeometry(0.05, 0), bone, x + 0.18, 0.05, z));
    }
    return g;
  };

  P.skulls = (s) => {
    const THREE = T();
    const g = group();
    const bone = mat(0xdcd2b8);
    for (const [x, z] of scatter(s.n || 6, 91, { inner: 2.5, outer: 5.5 })) {
      g.add(mesh(new THREE.IcosahedronGeometry(0.14, 1), bone, x, 0.12, z));
      g.add(mesh(new THREE.BoxGeometry(0.03, 0.03, 0.02), mat(0x111111), x + 0.04, 0.14, z + 0.12));
      g.add(mesh(new THREE.BoxGeometry(0.03, 0.03, 0.02), mat(0x111111), x - 0.04, 0.14, z + 0.12));
    }
    return g;
  };

  P.rubble = (s, look) => {
    const THREE = T();
    const g = group();
    const rock = mat(look.accent || 0x8a7d6a);
    const half = (look.size ? look.size[0] / 2 : 3) - 0.6;
    for (const [x, z, k] of scatter(s.n || 4, 31 + (s.n || 4), { inner: half * 0.6, outer: half })) {
      const r = mesh(new THREE.DodecahedronGeometry(0.15 + k * 0.25, 0), rock, x, 0.1, z);
      r.rotation.set(k * 3, k * 5, 0);
      g.add(r);
    }
    return g;
  };

  P.beams = (s, look) => {
    const THREE = T();
    const g = group();
    const wood = mat(0x5a4028);
    const [w, h, d] = look.size || [6, 3, 6];
    for (const z of [-d / 2 + 0.6, d / 2 - 0.6]) {
      for (const x of [-w / 2 + 0.3, w / 2 - 0.3]) g.add(mesh(new THREE.BoxGeometry(0.25, h, 0.25), wood, x, h / 2, z));
      g.add(mesh(new THREE.BoxGeometry(w, 0.25, 0.25), wood, 0, h - 0.15, z));
    }
    return g;
  };

  P.timbers = (s, look) => {
    const THREE = T();
    const g = P.beams(s, look);
    const broken = mesh(new THREE.BoxGeometry(0.25, 2.2, 0.25), mat(0x5a4028), 0.8, 0.4, 0.5);
    broken.rotation.z = 1.2;
    g.add(broken);
    return g;
  };

  P.shaft = (s) => {
    const THREE = T();
    const g = group(s.at[0], 0, s.at[1]);
    const hole = mesh(new THREE.CircleGeometry(0.9, 12), mat(0x050505), 0, 0.01, 0);
    hole.rotation.x = -Math.PI / 2;
    g.add(hole);
    g.add(mesh(new THREE.TorusGeometry(0.95, 0.08, 4, 16), mat(0x5a4028), 0, 0.05, 0).rotateX(Math.PI / 2));
    // a beam over the shaft for the chain
    g.add(mesh(new THREE.BoxGeometry(2.4, 0.2, 0.2), mat(0x5a4028), 0, 2.6, 0));
    return g;
  };

  P.ladder = (s, look) => {
    const THREE = T();
    const g = group(0, 0, -(look.size[2] / 2) + 0.4);
    const wood = mat(0x7a5a38);
    const h = look.size[1] + 4;
    g.add(mesh(new THREE.BoxGeometry(0.08, h, 0.08), wood, -0.3, h / 2 - 2, 0));
    g.add(mesh(new THREE.BoxGeometry(0.08, h, 0.08), wood, 0.3, h / 2 - 2, 0));
    for (let y = -2; y < h - 2; y += 0.35) g.add(mesh(new THREE.BoxGeometry(0.6, 0.05, 0.05), wood, 0, y, 0));
    return g;
  };

  P.gas = () => {
    const THREE = T();
    const g = group();
    for (let i = 0; i < 8; i++) g.add(mesh(new THREE.SphereGeometry(1 + (i % 3) * 0.5, 8, 6), mat(0xa8b84a, { op: 0.12 }), Math.cos(i) * 2, 1 + (i % 2), Math.sin(i * 1.3) * 2));
    return g;
  };

  P.pillars = (s, look) => {
    const THREE = T();
    const g = group();
    const stone = mat(look.wall || 0xb8ae98);
    const [w, h, d] = look.size || [9, 6, 9];
    const n = s.n || 4;
    for (let i = 0; i < n; i++) {
      const side = i % 2 ? 1 : -1;
      const z = -d / 2 + 1.5 + Math.floor(i / 2) * ((d - 3) / Math.max(1, Math.ceil(n / 2) - 1));
      const x = side * (w / 2 - 1.3);
      g.add(mesh(new THREE.CylinderGeometry(0.35, 0.4, h, 8), stone, x, h / 2, z));
      g.add(mesh(new THREE.BoxGeometry(1, 0.3, 1), stone, x, h - 0.15, z));
      g.add(mesh(new THREE.BoxGeometry(1, 0.3, 1), stone, x, 0.15, z));
    }
    return g;
  };

  P.inscription = (s, look) => {
    const THREE = T();
    const [sx, sz] = SIDE[s.side || 'n'];
    const p = mesh(new THREE.BoxGeometry(3, 1, 0.05), mat(0xc9a13c, { e: 0x3a2a00, ei: 0.5 }), sx * (look.size[0] / 2 - 0.05), 3, sz * (look.size[2] / 2 - 0.05));
    p.rotation.y = faceIn(s.side || 'n');
    return p;
  };

  P.altar = (s) => {
    const THREE = T();
    const g = group(s.at[0], 0, s.at[1]);
    g.add(mesh(new THREE.BoxGeometry(2.6, 1.1, 1.2), mat(0xd8d0bc), 0, 0.55, 0));
    g.add(mesh(new THREE.BoxGeometry(2.8, 0.12, 1.4), mat(0xc9a13c, { m: 0.5 }), 0, 1.16, 0));
    g.userData.surfaceY = 1.22;
    return g;
  };

  P.pedestal = (s) => {
    const THREE = T();
    const g = group(s.at[0], 0, s.at[1]);
    g.add(mesh(new THREE.CylinderGeometry(0.45, 0.55, 1.1, 8), mat(0xe8e4dc), 0, 0.55, 0));
    g.userData.surfaceY = 1.12;
    return g;
  };

  P.railing = (s, look) => {
    const THREE = T();
    const g = group();
    const r = (look.size[0] / 2) * 0.55;
    g.add(mesh(new THREE.TorusGeometry(r, 0.05, 4, 32), mat(0x7a5a38), 0, 1.0, 0).rotateX(Math.PI / 2));
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      g.add(mesh(new THREE.CylinderGeometry(0.04, 0.04, 1, 4), mat(0x7a5a38), Math.cos(a) * r, 0.5, Math.sin(a) * r));
    }
    return g;
  };

  P.pit = (s, look) => {
    const THREE = T();
    const r = (look.size[0] / 2) * 0.5;
    const hole = mesh(new THREE.CircleGeometry(r, 24), mat(0x020202), 0, 0.01, 0);
    hole.rotation.x = -Math.PI / 2;
    return hole;
  };

  P.hieroglyphs = (s, look) => {
    const THREE = T();
    const g = group();
    const ink = mat(0x7a5a2a);
    for (let i = 0; i < 30; i++) {
      const side = ['n', 'e', 'w', 's'][i % 4];
      const [sx, sz] = SIDE[side];
      const k = mesh(new THREE.BoxGeometry(0.18, 0.18, 0.01), ink, sx * (look.size[0] / 2 - 0.02) + (sz ? ((i * 0.37) % 1 - 0.5) * 6 : 0), 0.8 + ((i * 0.61) % 1) * 2.4, sz * (look.size[2] / 2 - 0.02) + (sx ? ((i * 0.53) % 1 - 0.5) * 6 : 0));
      k.rotation.y = faceIn(side);
      g.add(k);
    }
    return g;
  };

  P.engravings = (s, look) => P.hieroglyphs(s, look);

  P.gate = (s, look) => {
    const THREE = T();
    const [sx, sz] = SIDE[s.side || 's'];
    const g = group(sx * (look.size[0] / 2 - 0.1), 0, sz * (look.size[2] / 2 - 0.1));
    g.rotation.y = faceIn(s.side || 's');
    const iron = mat(0x2a2a2a, { m: 0.6, r: 0.5 });
    for (let i = -6; i <= 6; i++) g.add(mesh(new THREE.CylinderGeometry(0.05, 0.05, 4.5, 5), iron, i * 0.3, 2.25, 0));
    g.add(mesh(new THREE.BoxGeometry(4.2, 0.15, 0.15), iron, 0, 4.4, 0));
    g.add(mesh(new THREE.BoxGeometry(4.2, 0.15, 0.15), iron, 0, 0.6, 0));
    return g;
  };

  P.ghosts = () => group(); // drawn by the 'number of ghosts' object (characters.spirits)

  P.treasurepile = () => {
    const THREE = T();
    const g = group(0, 0, -2.5);
    const gold = mat(0xd8b040, { m: 0.8, r: 0.3 });
    for (let i = 0; i < 30; i++) g.add(mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.03, 8), gold, Math.cos(i * 2.4) * (i % 5) * 0.15, 0.02 + (i % 4) * 0.03, Math.sin(i * 2.4) * (i % 5) * 0.15));
    return g;
  };

  P.skylight = (s, look) => {
    const THREE = T();
    // a shaft of daylight; `at` moves it off the middle so the camera is not standing inside it
    const [x, z] = s.at || [0, 0];
    const r = s.r || 1;
    const light = mesh(new THREE.CylinderGeometry(0.8 * r, 1.6 * r, look.size[1], 8, 1, true), mat(0xfff2c0, { op: 0.12, e: 0xfff2c0, ei: 0.5, double: true }), x, look.size[1] / 2, z);
    return light;
  };

  P.bigmirror = (s, look) => {
    const THREE = T();
    const [sx, sz] = SIDE[s.side || 's'];
    const g = group(sx * (look.size[0] / 2 - 0.08), 0, sz * (look.size[2] / 2 - 0.08));
    g.rotation.y = faceIn(s.side || 's');
    g.add(mesh(new THREE.BoxGeometry(4.6, 3.2, 0.12), mat(0x6a5a3a), 0, 1.8, 0));
    const glass = mesh(new THREE.PlaneGeometry(4.2, 2.8), mat(0xcfe6f2, { m: 1, r: 0.05, e: 0x203038, ei: 0.4 }), 0, 1.8, 0.07);
    glass.userData.mirror = true;
    g.add(glass);
    return g;
  };

  P.puddles = () => {
    const THREE = T();
    const g = group();
    for (const [x, z, k] of scatter(6, 61, { inner: 1, outer: 4 })) {
      const p = mesh(new THREE.CircleGeometry(0.4 + k * 0.6, 10), mat(0x2b5d78, { r: 0.1, m: 0.3 }), x, 0.01, z);
      p.rotation.x = -Math.PI / 2;
      g.add(p);
    }
    return g;
  };

  P.drips = () => P.puddles();
  P.ripples = () => P.puddles();
  P.sand = () => group();

  P.kelp = () => group();

  // =====================================================================================
  // Textured versions: real CC0 materials via ctx.tex(key, widthMetres, heightMetres, opts).
  // These replace the flat-color builders above whenever the view supplies ctx.tex.
  // =====================================================================================
  const TX = (ctx, key, w, h, fallback, o = {}) =>
    ctx && ctx.tex ? ctx.tex(key, w, h, Object.assign({ placeholder: fallback }, o)) : mat(fallback, { flat: false });
  const box = (w, h, d, m, x = 0, y = 0, z = 0) => mesh(new (T().BoxGeometry)(w, h, d), m, x, y, z);
  const flatP = Object.assign({}, P);
  const wrapTex = (name, fn) => {
    const old = flatP[name];
    P[name] = (s, look, ctx) => (ctx && ctx.tex ? fn(s, look, ctx) : old(s, look, ctx));
  };

  wrapTex('house', (s, look, ctx) => {
    const THREE = T();
    const side = s.side || 'e';
    const g = group();
    const [sx, sz] = SIDE[side];
    g.position.set(sx * 11, 0, sz * 11);
    g.rotation.y = faceIn(side);
    const plaster = TX(ctx, 'plaster', 14, 4.2, 0xeeeae0, { tint: 0xf4f0e6 });
    const plasterSide = TX(ctx, 'plaster', 8, 4.2, 0xeeeae0, { tint: 0xf4f0e6 });
    const timber = (w, h) => TX(ctx, 'rough_wood', w, h, 0x5a4632, { tint: 0x8a7a68 });
    const roofM = TX(ctx, 'planks', 9, 15, 0x4a3e38, { tint: 0x5e5048, rotate: Math.PI / 2 });
    const stone = TX(ctx, 'stone_wall', 15, 0.6, 0x7a766e);
    g.add(box(14, 4.2, 0.3, plaster, 0, 2.1, 3.85));
    g.add(box(14, 4.2, 0.3, plaster, 0, 2.1, -3.85));
    g.add(box(0.3, 4.2, 8, plasterSide, -6.85, 2.1, 0));
    g.add(box(0.3, 4.2, 8, plasterSide, 6.85, 2.1, 0));
    g.add(box(14.4, 0.5, 8.4, stone, 0, 0.25, 0));
    for (const x of [-7, 7]) for (const z of [-4, 4]) g.add(box(0.28, 4.3, 0.28, timber(0.3, 4.3), x, 2.15, z));
    g.add(box(14.4, 0.22, 0.2, timber(14, 0.2), 0, 4.25, 4.05));
    for (const k of [-1, 1]) {
      const slab = box(15.2, 0.18, 5.4, roofM, 0, 5.55, k * 2.3);
      slab.rotation.x = k * -0.58;
      g.add(slab);
    }
    g.add(box(15.4, 0.25, 0.3, timber(15, 0.3), 0, 6.95, 0));
    const gable = new THREE.Shape();
    gable.moveTo(-4.2, 0);
    gable.lineTo(4.2, 0);
    gable.lineTo(0, 2.75);
    gable.lineTo(-4.2, 0);
    for (const x of [-6.86, 6.86]) {
      const gm = mesh(new THREE.ShapeGeometry(gable), TX(ctx, 'plaster', 8.4, 2.8, 0xeeeae0, { tint: 0xf4f0e6, side: 'double' }), x, 4.2, 0);
      gm.rotation.y = Math.PI / 2;
      g.add(gm);
    }
    g.add(box(1.0, 3.4, 1.0, TX(ctx, 'brick', 1, 3.4, 0x8a5040), 3.5, 6.2, -1.2));
    const boards = (x, y, w, h, n, back = true, z0 = 4.07) => {
      if (back) g.add(box(w, h, 0.06, mat(0x0e0d0c, { flat: false }), x, y, 4.02));
      for (let i = 0; i < n; i++) {
        const b = box(w + 0.35, 0.2, 0.06, timber(w + 0.35, 0.2), x, y - h / 2 + ((i + 0.5) / n) * h, z0 + i * 0.01);
        b.rotation.z = (i % 2 ? 1 : -1) * (0.08 + i * 0.03);
        g.add(b);
      }
    };
    for (const x of [-4.5, 4.5]) boards(x, 2.4, 1.6, 1.4, 3);
    if (s.door === 'boarded') {
      // the front door itself, lion knocker and all, nailed shut behind the boards
      const door = POV.fixtures && POV.fixtures.frontDoor();
      if (door) { door.position.set(0, 0, 4.0); g.add(door); }
      boards(0, 1.3, 1.5, 2.6, 4, !door, 4.15);
    }
    if (s.window) {
      const win = group(0, 1.6, 4.04);
      win.add(box(1.4, 1.2, 0.08, timber(1.4, 1.2)));
      win.add(box(1.2, 1.0, 0.04, mat(0x0a0a0a, { flat: false }), 0, 0, 0.03));
      const sash = mesh(new THREE.BoxGeometry(1.15, 0.48, 0.04), new THREE.MeshPhysicalMaterial({ color: 0xaac4cc, roughness: 0.05, transparent: true, opacity: 0.55, metalness: 0 }), 0, 0, 0.06);
      sash.name = 'sash';
      win.add(sash);
      win.add(box(1.6, 0.08, 0.2, timber(1.6, 0.1), 0, -0.62, 0.1));
      win.userData.windowFor = s.window;
      win.userData.sash = sash;
      g.add(win);
      g.userData.window = win;
    }
    return g;
  });

  wrapTex('barrow', (s, look, ctx) => {
    const THREE = T();
    const g = group();
    const [sx, sz] = SIDE[s.side || 'w'];
    g.position.set(sx * 9, 0, sz * 9);
    g.rotation.y = faceIn(s.side || 'w');
    g.add(mesh(new THREE.SphereGeometry(5, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), TX(ctx, 'grass', 16, 8, 0x5f6b45, { tint: 0x9aa08a }), 0, -0.2, -2));
    const stone = (w, h) => TX(ctx, 'stone_wall', w, h, 0x7a7a74, { tint: 0xb8b4aa });
    g.add(box(0.8, 3.3, 0.8, stone(0.8, 3.3), -1.45, 1.6, 2.6));
    g.add(box(0.8, 3.3, 0.8, stone(0.8, 3.3), 1.45, 1.6, 2.6));
    g.add(box(4, 0.7, 1.0, stone(4, 0.7), 0, 3.45, 2.6));
    g.add(box(2.1, 2.9, 0.3, TX(ctx, 'dark_rock', 2.1, 2.9, 0x2a2a28), 0, 1.45, 2.45));
    return g;
  });

  wrapTex('cliffs', (s, look, ctx) => {
    const THREE = T();
    const g = group();
    const m = TX(ctx, 'cliff', 12, s.high ? 34 : 18, look.wall || 0xb5794f);
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const h = (s.high ? 30 : 14) + (i % 4) * 4;
      const geo = new THREE.CylinderGeometry(4, 6.5, h, 9, 8);
      const pos = geo.attributes.position;
      for (let k = 0; k < pos.count; k++) {
        const n = POV.noise2 ? POV.noise2(pos.getX(k) * 0.4 + i * 3, pos.getY(k) * 0.25) : 0;
        pos.setX(k, pos.getX(k) * (1 + n * 0.5));
        pos.setZ(k, pos.getZ(k) * (1 + n * 0.5));
      }
      geo.computeVertexNormals();
      const c = mesh(geo, m, Math.cos(a) * 27, h / 2 - 2, Math.sin(a) * 27);
      c.rotation.y = i * 1.7;
      g.add(c);
    }
    return g;
  });

  wrapTex('whitecliffs', (s, look, ctx) => {
    const g = group();
    const [sx, sz] = SIDE[s.side || 'w'];
    for (let i = 0; i < 6; i++) {
      const c = box(5, 22, 5, TX(ctx, 'cliff', 5, 22, 0xe8e4d8, { tint: 0xfff8ea }), sx * 12 + (i - 3) * sz * 5, 9, sz * 12 + (i - 3) * sx * 5);
      c.rotation.y = i;
      g.add(c);
    }
    return g;
  });

  wrapTex('damwall', (s, look, ctx) => {
    const g = group();
    const conc = (w, h) => TX(ctx, 'concrete', w, h, 0x9ea1a3);
    g.add(box(40, 1, 5, conc(40, 5), 0, -0.5, 0));
    for (const k of [-1, 1]) g.add(box(40, 1.1, 0.25, conc(40, 1.1), 0, 0.55, k * 2.4));
    for (let i = -3; i <= 3; i++) g.add(box(2, 4, 0.3, TX(ctx, 'rust', 2, 4, 0x5a5d60), i * 3.5, -3, 2.65));
    return g;
  });

  wrapTex('damface', (s, look, ctx) => {
    const [sx, sz] = SIDE[s.side || 'n'];
    const w = box(40, 26, 4, TX(ctx, 'concrete', 40, 26, 0x9ea1a3), sx * 12, 12, sz * 12);
    w.rotation.y = faceIn(s.side || 'n');
    return w;
  });

  wrapTex('controlpanel', (s, look, ctx) => {
    const THREE = T();
    const g = group(s.at[0], 0, s.at[1]);
    g.add(box(1.6, 1.2, 0.6, TX(ctx, 'rust', 1.6, 1.2, 0x4a5a6a, { tint: 0x9aa4ac }), 0, 0.6, 0));
    g.add(box(1.4, 0.5, 0.05, new THREE.MeshStandardMaterial({ color: 0x0a120a, emissive: 0x1a3a1a, emissiveIntensity: 0.8, roughness: 0.3 }), 0, 1.0, 0.31));
    const bolt = mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.3, 12), new THREE.MeshStandardMaterial({ color: 0x8a8f92, metalness: 0.9, roughness: 0.35 }), 0.5, 0.75, 0.4);
    bolt.rotation.x = Math.PI / 2;
    g.add(bolt);
    g.add(mesh(new THREE.SphereGeometry(0.07, 16, 12), new THREE.MeshStandardMaterial({ color: 0x3aff6a, emissive: 0x20ff40, emissiveIntensity: 2.5 }), -0.5, 1.0, 0.33));
    return g;
  });

  wrapTex('desk', (s, look, ctx) => {
    const g = group(s.at[0], 0, s.at[1]);
    g.add(box(3, 1.1, 0.9, TX(ctx, 'rough_wood', 3, 1.1, 0x6a5a48), 0, 0.55, 0));
    g.add(box(3.1, 0.06, 1.0, TX(ctx, 'planks', 3.1, 1, 0x6a5a48), 0, 1.13, 0));
    return g;
  });

  wrapTex('toolchests', (s, look, ctx) => {
    const g = group();
    const [sx, sz] = SIDE[s.side || 'e'];
    g.position.set(sx * 3.6, 0, sz * 3.6);
    g.rotation.y = faceIn(s.side || 'e');
    for (let i = -1; i <= 1; i++) g.add(box(1.1, 1.2, 0.6, TX(ctx, 'rust', 1.1, 1.2, 0x8a2a2a, { tint: 0xd07060 }), i * 1.3, 0.6, 0));
    return g;
  });

  wrapTex('table', (s, look, ctx) => {
    const g = group(s.at[0], 0, s.at[1]);
    const wood = (w, h) => TX(ctx, 'planks', w, h, 0x8a6440);
    g.add(box(2.4, 0.09, 1.2, wood(2.4, 1.2), 0, 0.9, 0));
    for (const x of [-1.05, 1.05]) for (const z of [-0.5, 0.5]) g.add(box(0.1, 0.86, 0.1, TX(ctx, 'rough_wood', 0.1, 0.9, 0x6a4a30), x, 0.43, z));
    g.userData.surfaceY = 0.95;
    return g;
  });

  wrapTex('chimney', (s, look, ctx) => {
    const THREE = T();
    const [sx, sz] = SIDE[s.side || 'n'];
    const g = group(sx * (look.size[0] / 2 - 0.6), 0, sz * (look.size[2] / 2 - 0.6));
    g.rotation.y = faceIn(s.side || 'n');
    g.add(box(1.6, look.size[1], 0.9, TX(ctx, 'brick', 1.6, look.size[1], 0x7a5040), 0, look.size[1] / 2, -0.1));
    g.add(box(1.0, 0.9, 0.3, mat(0x050404, { flat: false }), 0, 0.5, 0.25));
    g.add(box(1.9, 0.12, 0.5, TX(ctx, 'rough_wood', 1.9, 0.12, 0x5a4030), 0, 1.15, 0.3));
    const ember = new THREE.PointLight(0xff6a20, 0.6, 2.2, 2);
    ember.position.set(0, 0.25, 0.3);
    g.add(ember);
    return g;
  });
  P.fireplace = (s, look, ctx) => P.chimney(s, look, ctx);

  // Canyon walls and river banks built from scanned cliff and rock-face models.
  const rockRing = (ctx, look, count, radius, h, keys, seed) => {
    const view = ctx.view;
    const r = H().rand(seed);
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + r() * 0.2;
      const rr = radius * (0.9 + r() * 0.25);
      view.spawnModel(keys[i % keys.length], { at: [Math.cos(a) * rr, Math.sin(a) * rr], rot: r() * 360, h: h * (0.7 + r() * 0.6), sink: 0.1 }, look, view.token);
    }
  };
  wrapTex('cliffs', (s, look, ctx) => {
    if (!ctx.view) return group();
    rockRing(ctx, look, 14, 26, s.high ? 28 : 16, ['cliff_rock', 'rock_face_a', 'cliff_rock', 'rock_face_b'], s.high ? 91 : 37);
    return group();
  });
  wrapTex('cliffwalls', (s, look, ctx) => {
    if (!ctx.view) return group();
    const view = ctx.view;
    const r = H().rand(57);
    for (const side of [-1, 1]) {
      for (let i = 0; i < 9; i++) {
        view.spawnModel(i % 2 ? 'cliff_rock' : 'rock_face_a', { at: [side * (12 + r() * 3), -40 + i * 10], rot: side * 90 + r() * 30, h: 14 + r() * 10, sink: 0.1 }, look, view.token);
      }
    }
    return group();
  });

  wrapTex('stairs', (s, look, ctx) => {
    // a proper staircase: treads, risers and two sloping stringers, running up toward the wall
    const THREE = T();
    const g = group();
    const [sx, sz] = SIDE[s.side || 'n'];
    const steps = 11, Hh = look.size[1], run = 0.27, rise = Hh / steps;
    const flight = group();
    const tread = TX(ctx, 'planks', 1.1, 0.3, 0x6b4e33);
    const riser = TX(ctx, 'rough_wood', 1.1, rise, 0x5a4028);
    for (let i = 0; i < steps; i++) {
      flight.add(box(1.1, 0.05, run + 0.03, tread, 0, (i + 1) * rise, -i * run));
      flight.add(box(1.1, rise, 0.03, riser, 0, (i + 0.5) * rise, -i * run + run / 2));
    }
    const len = Math.hypot(steps * run, Hh);
    for (const x of [-0.6, 0.6]) {
      const str = box(0.07, 0.28, len, TX(ctx, 'rough_wood', 0.28, len, 0x4e3624), x, Hh / 2, -(steps * run) / 2 + run / 2);
      str.rotation.x = Math.atan2(Hh, steps * run);
      flight.add(str);
    }
    // place the flight so its top lands against the wall
    const edge = (sz ? look.size[2] : look.size[0]) / 2 - 0.1;
    if (sz) {
      flight.position.set(s.x || 0, 0, sz * (edge - steps * run));
      flight.rotation.y = sz < 0 ? 0 : Math.PI;
      if (sz > 0) flight.position.z = edge - steps * run + steps * run;
    } else {
      flight.position.set(sx * (edge - steps * run), 0, s.x || 0);
      flight.rotation.y = sx > 0 ? -Math.PI / 2 : Math.PI / 2;
    }
    g.add(flight);
    return g;
  });

  wrapTex('woodendoor', (s, look, ctx) => {
    const THREE = T();
    const [sx, sz] = SIDE[s.side || 'w'];
    const g = group(sx * (look.size[0] / 2 - 0.08), 0, sz * (look.size[2] / 2 - 0.08));
    g.rotation.y = faceIn(s.side || 'w');
    g.add(box(1.5, 2.45, 0.12, TX(ctx, 'rough_wood', 1.5, 2.45, 0x4a3020, { tint: 0x8a6a50 }), 0, 1.22, 0));
    g.add(box(1.7, 0.12, 0.16, TX(ctx, 'rough_wood', 1.7, 0.12, 0x3a2616), 0, 2.5, 0));
    g.add(box(1.0, 0.32, 0.03, new THREE.MeshStandardMaterial({ color: 0xb08a30, metalness: 0.9, roughness: 0.35 }), 0, 1.85, 0.08));
    for (let i = 0; i < 9; i++) g.add(box(0.03, 0.2, 0.02, mat(0x2a1a0a, { flat: false }), -0.4 + i * 0.1, 1.85, 0.1).rotateZ((i % 3) * 0.3 - 0.3));
    for (const y of [0.45, 1.2, 1.55]) {
      const pl = box(1.75, 0.16, 0.06, TX(ctx, 'rough_wood', 1.75, 0.16, 0x6a5038), 0, y, 0.12);
      pl.rotation.z = ((y * 7) % 0.3) - 0.15;
      g.add(pl);
      for (const x of [-0.75, 0.75]) g.add(mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.05, 6), new THREE.MeshStandardMaterial({ color: 0x555555, metalness: 0.8, roughness: 0.5 }), x, y, 0.16).rotateX(Math.PI / 2));
    }
    return g;
  });

  wrapTex('sofa', (s, look, ctx) => {
    const [sx, sz] = SIDE[s.side || 's'];
    const g = group(sx * (look.size[0] / 2 - 1), 0, sz * (look.size[2] / 2 - 1));
    g.rotation.y = faceIn(s.side || 's');
    const leather = (w, h) => TX(ctx, 'leather', w, h, 0x6a3a2a);
    const R = T().RoundedBoxGeometry;
    const rb = (w, h, d, m, x, y, z) => mesh(new R(w, h, d, 3, 0.08), m, x, y, z);
    g.add(rb(2.4, 0.45, 0.9, leather(2.4, 0.9), 0, 0.36, 0));
    g.add(rb(2.4, 0.75, 0.25, leather(2.4, 0.75), 0, 0.78, -0.35));
    g.add(rb(0.25, 0.6, 0.9, leather(0.9, 0.6), -1.2, 0.55, 0));
    g.add(rb(0.25, 0.6, 0.9, leather(0.9, 0.6), 1.2, 0.55, 0));
    return g;
  });

  wrapTex('rafters', (s, look, ctx) => {
    const g = group();
    for (let i = -2; i <= 2; i++) g.add(box(look.size[0], 0.18, 0.18, TX(ctx, 'rough_wood', look.size[0], 0.18, 0x4e3a28), 0, look.size[1] - 0.12, i * 1.1));
    return g;
  });

  wrapTex('ramp', (s, look, ctx) => {
    const [sx, sz] = SIDE[s.side || 'w'];
    // a steep sheet-metal ramp rising from the floor to the wall
    const g = group(sx * (look.size[0] / 2 - 1.9), 1.05, sz * (look.size[2] / 2 - 1.9));
    if (sz) g.rotation.y = Math.PI / 2;
    const r = box(4.2, 0.1, 1.8, TX(ctx, 'rust', 4.2, 1.8, 0x5a544a, { tint: 0xb8b0a8 }));
    r.rotation.z = (sx || sz) * 0.55;
    g.add(r);
    return g;
  });

  wrapTex('rubble', (s, look, ctx) => {
    const THREE = T();
    const g = group();
    const m = TX(ctx, look.mats && look.mats.wall ? look.mats.wall : 'rock', 0.6, 0.6, look.accent || 0x8a7d6a);
    const half = (look.size ? look.size[0] / 2 : 3) - 0.6;
    for (const [x, z, k] of scatter(s.n || 4, 31 + (s.n || 4), { inner: half * 0.55, outer: half })) {
      const geo = new THREE.DodecahedronGeometry(0.15 + k * 0.3, 1);
      const pos = geo.attributes.position;
      for (let i = 0; i < pos.count; i++) pos.setXYZ(i, pos.getX(i) * (0.8 + Math.sin(i * 1.7 + k) * 0.25), pos.getY(i) * 0.7, pos.getZ(i) * (0.8 + Math.cos(i * 2.3) * 0.25));
      geo.computeVertexNormals();
      const r = mesh(geo, m, x, 0.08, z);
      r.rotation.set(k * 3, k * 5, 0);
      g.add(r);
    }
    return g;
  });

  wrapTex('beams', (s, look, ctx) => {
    const g = group();
    const [w, h, d] = look.size || [6, 3, 6];
    const wood = (a, b) => TX(ctx, 'rough_wood', a, b, 0x5a4028, { tint: 0x9a8670 });
    for (const z of [-d / 2 + 0.6, d / 2 - 0.6]) {
      for (const x of [-w / 2 + 0.3, w / 2 - 0.3]) g.add(box(0.26, h, 0.26, wood(0.26, h), x, h / 2, z));
      g.add(box(w, 0.28, 0.28, wood(w, 0.28), 0, h - 0.16, z));
    }
    return g;
  });

  wrapTex('timbers', (s, look, ctx) => {
    const g = P.beams(s, look, ctx);
    const broken = box(0.26, 2.2, 0.26, TX(ctx, 'rough_wood', 0.26, 2.2, 0x5a4028), 0.8, 0.4, 0.5);
    broken.rotation.z = 1.2;
    g.add(broken);
    return g;
  });

  wrapTex('ladder', (s, look, ctx) => {
    const g = group(0, 0, -(look.size[2] / 2) + 0.4);
    const h = look.size[1] + 4;
    const wood = (a, b) => TX(ctx, 'rough_wood', a, b, 0x7a5a38);
    g.add(box(0.08, h, 0.08, wood(0.08, h), -0.3, h / 2 - 2, 0));
    g.add(box(0.08, h, 0.08, wood(0.08, h), 0.3, h / 2 - 2, 0));
    for (let y = -2; y < h - 2; y += 0.35) g.add(box(0.6, 0.05, 0.05, wood(0.6, 0.05), 0, y, 0));
    return g;
  });

  wrapTex('pillars', (s, look, ctx) => {
    const THREE = T();
    const g = group();
    const key = look.mats && look.mats.wall === 'marble' ? 'marble' : 'stone_wall';
    const [w, h, d] = look.size || [9, 6, 9];
    const n = s.n || 4;
    for (let i = 0; i < n; i++) {
      const side = i % 2 ? 1 : -1;
      const z = -d / 2 + 1.5 + Math.floor(i / 2) * ((d - 3) / Math.max(1, Math.ceil(n / 2) - 1));
      const x = side * (w / 2 - 1.3);
      const geo = new THREE.CylinderGeometry(0.34, 0.4, h - 0.6, 24, 6);
      const pos = geo.attributes.position;
      for (let k = 0; k < pos.count; k++) {
        const a = Math.atan2(pos.getZ(k), pos.getX(k));
        const f = 1 - Math.max(0, Math.cos(a * 12)) * 0.05;
        pos.setX(k, pos.getX(k) * f);
        pos.setZ(k, pos.getZ(k) * f);
      }
      geo.computeVertexNormals();
      g.add(mesh(geo, TX(ctx, key, 2.4, h, look.wall || 0xb8ae98), x, h / 2, z));
      g.add(box(1.0, 0.3, 1.0, TX(ctx, key, 1, 0.3, look.wall || 0xb8ae98), x, h - 0.15, z));
      g.add(box(1.05, 0.3, 1.05, TX(ctx, key, 1, 0.3, look.wall || 0xb8ae98), x, 0.15, z));
    }
    return g;
  });

  wrapTex('altar', (s, look, ctx) => {
    const THREE = T();
    const g = group(s.at[0], 0, s.at[1]);
    g.add(box(2.6, 1.1, 1.2, TX(ctx, 'marble', 2.6, 1.1, 0xd8d0bc), 0, 0.55, 0));
    g.add(box(2.8, 0.12, 1.4, new THREE.MeshStandardMaterial({ color: 0xc9a13c, metalness: 1, roughness: 0.3 }), 0, 1.16, 0));
    g.userData.surfaceY = 1.22;
    return g;
  });

  wrapTex('pedestal', (s, look, ctx) => {
    const THREE = T();
    const g = group(s.at[0], 0, s.at[1]);
    g.add(mesh(new THREE.CylinderGeometry(0.45, 0.55, 1.1, 24), TX(ctx, 'marble', 3, 1.1, 0xe8e4dc), 0, 0.55, 0));
    g.userData.surfaceY = 1.12;
    return g;
  });

  wrapTex('gate', (s, look, ctx) => {
    const THREE = T();
    const [sx, sz] = SIDE[s.side || 's'];
    const g = group(sx * (look.size[0] / 2 - 0.1), 0, sz * (look.size[2] / 2 - 0.1));
    g.rotation.y = faceIn(s.side || 's');
    const iron = TX(ctx, 'rust', 0.2, 4.5, 0x2a2a2a, { tint: 0x6a5a50 });
    for (let i = -6; i <= 6; i++) {
      g.add(mesh(new THREE.CylinderGeometry(0.045, 0.045, 4.5, 8), iron, i * 0.3, 2.25, 0));
      g.add(mesh(new THREE.ConeGeometry(0.08, 0.3, 6), iron, i * 0.3, 4.65, 0));
    }
    g.add(box(4.2, 0.15, 0.15, iron, 0, 4.4, 0));
    g.add(box(4.2, 0.15, 0.15, iron, 0, 0.6, 0));
    return g;
  });

  // ---- atmosphere props -------------------------------------------------------------------
  P.sunbeam = (s, look) => {
    const THREE = T();
    const [sx, sz] = SIDE[s.side || 'e'];
    const from = new THREE.Vector3((sx * look.size[0]) / 2, look.size[1] * 0.75, (sz * look.size[2]) / 2);
    const to = new THREE.Vector3(-sx * 0.6, 0, -sz * 0.6 + 0.4);
    return POV.nature.shaft(from, to, 0.9, 0xffc888, 0.2);
  };

  P.cobwebs = (s, look) => {
    const THREE = T();
    const g = group();
    const web = new THREE.MeshBasicMaterial({ color: 0xd8d8d0, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false });
    const [w, h, d] = look.size;
    for (const [cx, cz] of [[-1, -1], [1, -1], [-1, 1]]) {
      const geo = new THREE.BufferGeometry();
      const pts = [];
      const R = 0.9;
      for (let i = 0; i < 7; i++) {
        const a0 = (i / 7) * (Math.PI / 2), a1 = ((i + 1) / 7) * (Math.PI / 2);
        pts.push(0, 0, 0, Math.cos(a0) * R, -Math.sin(a0) * R, 0, Math.cos(a1) * R, -Math.sin(a1) * R, 0);
      }
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
      const m = new THREE.Mesh(geo, web);
      m.position.set((cx * w) / 2 - cx * 0.02, h - 0.02, (cz * d) / 2 - cz * 0.02);
      m.rotation.y = Math.atan2(-cx, -cz) + Math.PI / 4;
      m.userData.noShadowCast = true;
      g.add(m);
    }
    return g;
  };

  P.bloodstains = (s, look) => {
    const THREE = T();
    const g = group();
    const r = H().rand(66);
    for (let i = 0; i < 9; i++) {
      const stain = new THREE.Mesh(new THREE.CircleGeometry(0.15 + r() * 0.45, 12), new THREE.MeshStandardMaterial({ color: 0x2a0404, roughness: 0.35, transparent: true, opacity: 0.85 }));
      stain.rotation.x = -Math.PI / 2;
      stain.position.set((r() - 0.5) * look.size[0] * 0.8, 0.012 + i * 0.001, (r() - 0.5) * look.size[2] * 0.8);
      stain.scale.set(1, 0.5 + r(), 1);
      stain.userData.noShadowCast = true;
      g.add(stain);
    }
    return g;
  };

  P.candlesmoke = (s, look) => POV.nature.particles('incense', 40, [look.size[0] * 0.5, look.size[1], look.size[2] * 0.5]);

  P.guano = (s, look) => {
    const THREE = T();
    const g = group();
    const r = H().rand(13);
    for (let i = 0; i < 30; i++) {
      const d = new THREE.Mesh(new THREE.CircleGeometry(0.05 + r() * 0.12, 7), new THREE.MeshStandardMaterial({ color: 0xc8c0a8, roughness: 0.9 }));
      d.rotation.x = -Math.PI / 2;
      d.position.set((r() - 0.5) * look.size[0] * 0.9, 0.01, (r() - 0.5) * look.size[2] * 0.9);
      g.add(d);
    }
    return g;
  };

  POV.props = P;

  // =====================================================================================
  // Object meshes, matched on the name the game prints.
  // =====================================================================================
  const I = {};

  I['brass lantern'] = (o) => {
    const THREE = T();
    const g = group();
    const brass = mat(0xc9a13c, { m: 0.75, r: 0.35 });
    const dark = mat(0x3a2e1a, { m: 0.5, r: 0.5 });
    g.add(mesh(new THREE.CylinderGeometry(0.13, 0.15, 0.06, 10), brass, 0, 0.03, 0)); // base
    // glass chimney with four corner posts
    const glass = mat(o.on ? 0xfff0b0 : 0xb8c8c8, { op: o.on ? 0.7 : 0.35, e: o.on ? 0xffb050 : 0x000000, ei: o.on ? 0.9 : 0 });
    g.add(mesh(new THREE.CylinderGeometry(0.1, 0.11, 0.22, 10), glass, 0, 0.17, 0));
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      g.add(mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.24, 4), brass, Math.cos(a) * 0.115, 0.17, Math.sin(a) * 0.115));
    }
    if (o.on) g.add(mesh(new THREE.ConeGeometry(0.025, 0.07, 6), mat(0xffe08a, { e: 0xffb030, ei: 1.6 }), 0, 0.15, 0)); // flame
    g.add(mesh(new THREE.ConeGeometry(0.14, 0.09, 10), brass, 0, 0.33, 0)); // cap
    g.add(mesh(new THREE.TorusGeometry(0.07, 0.012, 4, 12, Math.PI), dark, 0, 0.38, 0)); // handle
    g.userData.glow = o.on ? 0xffc070 : 0;
    return g;
  };
  I['burned-out lantern'] = (o) => I['brass lantern'](Object.assign({}, o, { on: false }));
  I['broken lantern'] = (o) => {
    const g = I['brass lantern'](Object.assign({}, o, { on: false }));
    g.rotation.z = Math.PI / 2.2;
    g.position.y = 0.12;
    return g;
  };

  I.sword = (o) => {
    const THREE = T();
    const g = group();
    const steel = mat(0xd5dde3, { m: 0.85, r: 0.2, e: o.glow ? 0x3a7aff : 0x000000, ei: o.glow === 2 ? 1.6 : o.glow ? 0.7 : 0 });
    const gold = mat(0xc9a13c, { m: 0.7, r: 0.35 });
    // Elvish leaf blade, laid flat on the floor.
    const s = new THREE.Shape();
    s.moveTo(-0.03, 0);
    s.quadraticCurveTo(-0.05, 0.45, -0.035, 0.75);
    s.lineTo(0, 0.88);
    s.lineTo(0.035, 0.75);
    s.quadraticCurveTo(0.05, 0.45, 0.03, 0);
    s.lineTo(-0.03, 0);
    const blade = mesh(new THREE.ExtrudeGeometry(s, { depth: 0.008, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 1 }), steel, 0, 0, -0.004);
    g.add(blade);
    // fuller
    g.add(mesh(new THREE.BoxGeometry(0.008, 0.6, 0.012), mat(0x9aa8b2, { m: 0.8, r: 0.3 }), 0, 0.38, 0));
    // curved crossguard with leaf tips
    const guard = mesh(new THREE.TorusGeometry(0.11, 0.014, 4, 12, Math.PI), gold, 0, -0.005, 0);
    guard.rotation.z = Math.PI;
    g.add(guard);
    g.add(mesh(new THREE.CylinderGeometry(0.016, 0.018, 0.15, 6), mat(0x2e4a2e), 0, -0.08, 0)); // wrapped grip
    g.add(mesh(new THREE.IcosahedronGeometry(0.028, 0), gold, 0, -0.17, 0)); // pommel
    const holder = group();
    holder.add(g);
    g.rotation.x = -Math.PI / 2;
    g.position.y = 0.03;
    g.position.z = 0.4;
    holder.rotation.y = 0.6;
    return holder;
  };

  I['trophy case'] = (o) => {
    const THREE = T();
    const g = group();
    const wood = mat(0x5a3418, { r: 0.6 });
    const glass = mat(0xcfe6f2, { op: 0.22, r: 0.05, m: 0.2 });
    const brass = mat(0xc9a13c, { m: 0.7, r: 0.35 });
    g.add(mesh(new THREE.BoxGeometry(2.2, 0.6, 0.7), wood, 0, 0.3, 0)); // plinth
    g.add(mesh(new THREE.BoxGeometry(2.2, 0.08, 0.7), wood, 0, 2.1, 0)); // top
    for (const x of [-1.06, 1.06]) for (const z of [-0.31, 0.31]) g.add(mesh(new THREE.BoxGeometry(0.08, 1.5, 0.08), wood, x, 1.35, z));
    g.add(mesh(new THREE.BoxGeometry(2.1, 1.45, 0.62), glass, 0, 1.35, 0));
    g.add(mesh(new THREE.BoxGeometry(2.1, 0.03, 0.6), mat(0x7a4a28), 0, 1.3, 0)); // shelf
    // brass nameplate and hinges
    g.add(mesh(new THREE.BoxGeometry(0.5, 0.1, 0.02), brass, 0, 0.45, 0.36));
    if (o.open) {
      const door = mesh(new THREE.BoxGeometry(1.0, 1.4, 0.03), glass, 0.5, 1.35, 0.85);
      door.rotation.y = 1.2;
      g.add(door);
    }
    g.userData.shelves = [0.62, 1.33];
    g.userData.width = 2;
    return g;
  };

  I['small mailbox'] = (o) => {
    const THREE = T();
    const g = group();
    g.add(mesh(new THREE.CylinderGeometry(0.05, 0.06, 1.1, 6), mat(0x5a4028), 0, 0.55, 0)); // post
    const box = group(0, 1.15, 0);
    const paint = mat(0x2f4f7a, { m: 0.3, r: 0.6 });
    box.add(mesh(new THREE.BoxGeometry(0.3, 0.22, 0.48), paint));
    const top = mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.48, 10, 1, false, 0, Math.PI), paint, 0, 0.11, 0);
    top.rotation.x = Math.PI / 2;
    top.rotation.y = Math.PI / 2;
    box.add(top);
    // front door, hinged at the bottom
    const door = group(0, -0.11, 0.245);
    door.add(mesh(new THREE.BoxGeometry(0.3, 0.33, 0.02), mat(0x264066), 0, 0.165, 0));
    door.rotation.x = o.open ? 1.3 : 0;
    box.add(door);
    // the red flag
    const flag = group(0.16, 0.05, -0.05);
    flag.add(mesh(new THREE.BoxGeometry(0.02, 0.24, 0.03), mat(0xc83a3a), 0, 0.1, 0));
    flag.add(mesh(new THREE.BoxGeometry(0.02, 0.07, 0.1), mat(0xc83a3a), 0, 0.2, 0.05));
    box.add(flag);
    g.add(box);
    g.userData.slot = [0, 1.15, 0];
    return g;
  };

  I.grating = (o) => {
    const THREE = T();
    const g = group();
    const iron = mat(0x3a3a3a, { m: 0.6, r: 0.5 });
    const frame = group();
    frame.add(mesh(new THREE.BoxGeometry(1.4, 0.06, 0.1), iron, 0, 0, -0.65));
    frame.add(mesh(new THREE.BoxGeometry(1.4, 0.06, 0.1), iron, 0, 0, 0.65));
    frame.add(mesh(new THREE.BoxGeometry(0.1, 0.06, 1.4), iron, -0.65, 0, 0));
    frame.add(mesh(new THREE.BoxGeometry(0.1, 0.06, 1.4), iron, 0.65, 0, 0));
    for (let i = -2; i <= 2; i++) {
      frame.add(mesh(new THREE.BoxGeometry(0.04, 0.05, 1.3), iron, i * 0.24, 0, 0));
      frame.add(mesh(new THREE.BoxGeometry(1.3, 0.05, 0.04), iron, 0, 0, i * 0.24));
    }
    // padlock hasp
    frame.add(mesh(new THREE.BoxGeometry(0.12, 0.1, 0.08), mat(0x8a7a3a, { m: 0.6 }), 0.6, 0.05, 0));
    const hinge = group(-0.7, 0.03, 0);
    frame.position.x = 0.7;
    hinge.add(frame);
    hinge.rotation.z = o.open ? 1.9 : 0;
    g.add(hinge);
    if (!o.open) g.add(mesh(new THREE.PlaneGeometry(1.3, 1.3), mat(0x050505), 0, 0.005, 0).rotateX(-Math.PI / 2));
    return g;
  };

  I['trap door'] = (o) => {
    const THREE = T();
    const g = group();
    const wood = mat(0x5a3a22);
    if (!o.open) {
      g.add(mesh(new THREE.BoxGeometry(1.3, 0.04, 1.3), wood, 0, 0.02, 0));
      g.add(mesh(new THREE.TorusGeometry(0.08, 0.015, 4, 10), mat(0x3a3a3a, { m: 0.6 }), 0.45, 0.05, 0).rotateX(Math.PI / 2));
    } else {
      g.add(mesh(new THREE.PlaneGeometry(1.3, 1.3), mat(0x030303), 0, 0.01, 0).rotateX(-Math.PI / 2));
      const door = mesh(new THREE.BoxGeometry(1.3, 1.3, 0.04), wood, 0, 0.65, -0.67);
      door.rotation.x = -0.15;
      g.add(door);
    }
    return g;
  };

  I.carpet = (o) => {
    const THREE = T();
    const g = group();
    const rug = mesh(new THREE.PlaneGeometry(2.8, 1.8), mat(0x8a2a2a, { double: true }), 0, 0.012, 0);
    rug.rotation.x = -Math.PI / 2;
    g.add(rug);
    const border = mesh(new THREE.RingGeometry(0.6, 0.75, 4, 1), mat(0xd8b040, { double: true }), 0, 0.014, 0);
    border.rotation.x = -Math.PI / 2;
    border.rotation.z = Math.PI / 4;
    border.scale.set(1.8, 1.1, 1);
    g.add(border);
    return g;
  };

  I['magic boat'] = (o) => {
    const THREE = T();
    const g = group();
    const yellow = mat(0xe8c83a, { r: 0.4 });
    // an inflated plastic raft: torus hull plus floor
    const hull = mesh(new THREE.TorusGeometry(0.75, 0.22, 8, 18), yellow, 0, 0.22, 0);
    hull.rotation.x = Math.PI / 2;
    hull.scale.set(1, 1.6, 1);
    g.add(hull);
    const floor = mesh(new THREE.CylinderGeometry(0.72, 0.72, 0.06, 18), mat(0xc8a82a), 0, 0.05, 0);
    floor.scale.set(1, 1, 1.6);
    g.add(floor);
    // the tan label
    g.add(mesh(new THREE.BoxGeometry(0.3, 0.14, 0.02), mat(0xc8b088), 0, 0.3, 1.38));
    g.userData.vehicle = true;
    return g;
  };
  I['pile of plastic'] = () => {
    const THREE = T();
    const g = group();
    const yellow = mat(0xe8c83a, { r: 0.6 });
    for (let i = 0; i < 6; i++) {
      const f = mesh(new THREE.BoxGeometry(0.6 - i * 0.05, 0.04, 0.5), yellow, Math.sin(i) * 0.05, 0.02 + i * 0.035, Math.cos(i) * 0.05);
      f.rotation.y = i * 0.4;
      g.add(f);
    }
    return g;
  };
  I['punctured boat'] = () => {
    const g = I['pile of plastic']();
    g.scale.set(1.3, 0.6, 1.3);
    return g;
  };

  I.basket = () => {
    const THREE = T();
    const g = group();
    const wick = mat(0x9a7a4a);
    g.add(mesh(new THREE.CylinderGeometry(0.45, 0.35, 0.55, 12, 1, true), mat(0x9a7a4a, { double: true }), 0, 0.3, 0));
    g.add(mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.03, 12), wick, 0, 0.03, 0));
    g.add(mesh(new THREE.TorusGeometry(0.45, 0.025, 4, 16), wick, 0, 0.58, 0).rotateX(Math.PI / 2));
    // chain up into the dark
    g.add(mesh(new THREE.CylinderGeometry(0.015, 0.015, 6, 4), mat(0x6a6a6a, { m: 0.6 }), 0, 3.5, 0));
    return g;
  };

  I.machine = (o) => {
    const THREE = T();
    const g = group();
    const steel = mat(0x7a7f84, { m: 0.6, r: 0.45 });
    g.add(mesh(new THREE.BoxGeometry(1.4, 1.6, 1.1), steel, 0, 0.8, 0));
    const lid = mesh(new THREE.BoxGeometry(0.8, 0.06, 0.6), mat(0x5a5f64, { m: 0.6 }), 0, 1.63, 0);
    if (o.open) {
      lid.position.set(0, 1.9, -0.3);
      lid.rotation.x = -1.2;
    }
    g.add(lid);
    g.add(mesh(new THREE.BoxGeometry(0.2, 0.2, 0.1), mat(0xc83a3a), 0.5, 1.1, 0.56)); // switch
    for (let i = 0; i < 3; i++) g.add(mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.6, 6), steel, -0.5 + i * 0.2, 1.9, 0.3));
    return g;
  };

  I.mirror = () => group(); // drawn as room dressing (bigmirror)

  I.altar = () => group();
  I.pedestal = () => group();
  I['kitchen table'] = () => group();

  I['gold coffin'] = () => {
    const THREE = T();
    const g = group();
    const gold = mat(0xd8b040, { m: 0.85, r: 0.3 });
    const geo = new THREE.CylinderGeometry(0.28, 0.2, 1.8, 6);
    const c = mesh(geo, gold, 0, 0.25, 0);
    c.rotation.x = Math.PI / 2;
    c.scale.set(1.3, 1, 0.6);
    g.add(c);
    g.add(mesh(new THREE.IcosahedronGeometry(0.08, 0), mat(0x2a6ad8, { m: 0.4, r: 0.2 }), 0, 0.42, -0.4));
    return g;
  };

  I.torch = (o) => {
    const THREE = T();
    const g = group();
    g.add(mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.5, 8), mat(0xe8e4dc, { r: 0.4 }), 0, 0.25, 0)); // ivory
    g.add(mesh(new THREE.ConeGeometry(0.06, 0.18, 6), mat(0xffa040, { e: 0xff7a20, ei: 2.5, op: 0.9 }), 0, 0.6, 0));
    g.userData.glow = 0xff9a40;
    return g;
  };

  I['pair of candles'] = (o) => {
    const THREE = T();
    const g = group();
    for (const x of [-0.08, 0.08]) {
      g.add(mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.3, 8), mat(0xf2ead2), x, 0.15, 0));
      if (o.on) g.add(mesh(new THREE.ConeGeometry(0.018, 0.06, 6), mat(0xffd070, { e: 0xffa030, ei: 2.5 }), x, 0.34, 0));
    }
    if (o.on) g.userData.glow = 0xffb060;
    return g;
  };

  I['brass bell'] = () => {
    const THREE = T();
    const g = group();
    const brass = mat(0xc9a13c, { m: 0.75, r: 0.3 });
    g.add(mesh(new THREE.CylinderGeometry(0.06, 0.16, 0.22, 12, 1, true), mat(0xc9a13c, { m: 0.75, r: 0.3, double: true }), 0, 0.11, 0));
    g.add(mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.1, 6), mat(0x3a2616), 0, 0.27, 0));
    return g;
  };
  I['red hot brass bell'] = () => {
    const g = I['brass bell']();
    g.traverse((m) => m.isMesh && m.material.emissive && m.material.emissive.setHex(0xff3010));
    g.userData.glow = 0xff4020;
    return g;
  };

  I['black book'] = () => {
    const THREE = T();
    const g = group();
    g.add(mesh(new THREE.BoxGeometry(0.32, 0.07, 0.42), mat(0x141414), 0, 0.035, 0));
    g.add(mesh(new THREE.BoxGeometry(0.3, 0.06, 0.4), mat(0xe8e0c8), 0.012, 0.035, 0));
    g.add(mesh(new THREE.BoxGeometry(0.06, 0.005, 0.18), mat(0xc9a13c, { m: 0.6 }), 0, 0.072, 0));
    return g;
  };

  I.leaflet = () => {
    const THREE = T();
    const p = mesh(new THREE.PlaneGeometry(0.21, 0.28), mat(0xf2ead2, { double: true }), 0, 0.01, 0);
    p.rotation.x = -Math.PI / 2;
    return p;
  };

  I['glass bottle'] = (o) => {
    const THREE = T();
    const g = group();
    g.add(mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.22, 10), mat(0x9ad8c8, { op: 0.45, r: 0.1 }), 0, 0.11, 0));
    g.add(mesh(new THREE.CylinderGeometry(0.02, 0.04, 0.08, 8), mat(0x9ad8c8, { op: 0.45, r: 0.1 }), 0, 0.26, 0));
    return g;
  };

  I['brown sack'] = () => {
    const THREE = T();
    const s = mesh(new THREE.IcosahedronGeometry(0.16, 1), mat(0x7a5a38), 0, 0.15, 0);
    s.scale.set(1, 1.2, 0.8);
    return s;
  };

  I.rope = () => {
    const THREE = T();
    const g = group();
    for (let i = 0; i < 4; i++) g.add(mesh(new THREE.TorusGeometry(0.16 - i * 0.015, 0.02, 4, 16), mat(0xa88a5a), 0, 0.02 + i * 0.04, 0).rotateX(Math.PI / 2));
    return g;
  };

  I['nasty knife'] = () => blade(0.28, 0x9aa3a8);
  I['rusty knife'] = () => blade(0.24, 0x8a5a3a);
  I.stiletto = () => {
    const s = POV.characters.stiletto();
    s.rotation.z = Math.PI / 2;
    s.position.y = 0.02;
    s.scale.setScalar(1.5); // oversize, like the other small things on the floor
    return s;
  };
  I['bloody axe'] = () => {
    const a = POV.characters.axe(true);
    a.rotation.z = Math.PI / 2;
    a.position.y = 0.05;
    return a;
  };
  I['large bag'] = () => POV.characters.lootSack();

  function blade(len, color) {
    const THREE = T();
    const g = group();
    g.add(mesh(new THREE.BoxGeometry(0.03, 0.006, len), mat(color, { m: 0.7, r: 0.4 }), 0, 0.01, len / 2));
    g.add(mesh(new THREE.BoxGeometry(0.035, 0.03, 0.11), mat(0x3a2616), 0, 0.015, -0.055));
    g.rotation.y = 0.8;
    return g;
  }

  // Treasures get a generic "valuable" look keyed by a palette, plus a few bespoke shapes.
  const GEM = (color, shape = 'ico', size = 0.09) => () => {
    const THREE = T();
    const geo = shape === 'oct' ? new THREE.OctahedronGeometry(size, 0) : shape === 'box' ? new THREE.BoxGeometry(size * 3, size, size * 1.5) : new THREE.IcosahedronGeometry(size, 0);
    const m = mesh(geo, mat(color, { m: 0.6, r: 0.2, e: color, ei: 0.15 }), 0, size, 0);
    return m;
  };
  Object.assign(I, {
    'jade figurine': GEM(0x3aa86a, 'ico', 0.1),
    'platinum bar': GEM(0xe0e4e8, 'box', 0.08),
    'huge diamond': GEM(0xe8f6ff, 'oct', 0.11),
    'large emerald': GEM(0x2ad86a, 'oct', 0.09),
    'sapphire-encrusted bracelet': () => mesh(new (T().TorusGeometry)(0.08, 0.02, 6, 16), mat(0x2a5ad8, { m: 0.7, r: 0.2 }), 0, 0.02, 0).rotateX(Math.PI / 2),
    'crystal skull': GEM(0xd8eef8, 'ico', 0.12),
    'pot of gold': () => {
      const THREE = T();
      const g = group();
      g.add(mesh(new THREE.SphereGeometry(0.2, 10, 8, 0, Math.PI * 2, Math.PI * 0.25, Math.PI * 0.75), mat(0x2a2a2a, { m: 0.5, double: true }), 0, 0.2, 0));
      g.add(mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.04, 10), mat(0xd8b040, { m: 0.85, r: 0.25 }), 0, 0.33, 0));
      return g;
    },
    'trunk of jewels': () => {
      const THREE = T();
      const g = group();
      g.add(mesh(new THREE.BoxGeometry(0.7, 0.4, 0.45), mat(0x5a3418), 0, 0.2, 0));
      g.add(mesh(new THREE.BoxGeometry(0.72, 0.04, 0.47), mat(0xc9a13c, { m: 0.7 }), 0, 0.3, 0));
      return g;
    },
    'crystal trident': GEM(0xbfe6f8, 'oct', 0.1),
    'jewel-encrusted egg': () => {
      const THREE = T();
      const e = mesh(new THREE.SphereGeometry(0.1, 12, 10), mat(0xd8b040, { m: 0.85, r: 0.25 }), 0, 0.13, 0);
      e.scale.set(1, 1.3, 1);
      return e;
    },
    'golden clockwork canary': GEM(0xe8c83a, 'ico', 0.07),
    'beautiful brass bauble': GEM(0xc9a13c, 'ico', 0.06),
    'beautiful jeweled scarab': GEM(0x2ab8a8, 'ico', 0.07),
    'leather bag of coins': () => {
      const s = mesh(new (T().IcosahedronGeometry)(0.13, 1), mat(0x6b4a2a), 0, 0.12, 0);
      s.scale.set(1, 0.9, 1);
      return s;
    },
    sceptre: () => {
      const THREE = T();
      const g = group();
      g.add(mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.6, 6), mat(0xd8b040, { m: 0.85, r: 0.3 }), 0, 0.02, 0).rotateZ(Math.PI / 2));
      g.add(mesh(new THREE.IcosahedronGeometry(0.05, 0), mat(0xc83a8a, { m: 0.5, r: 0.2 }), 0.32, 0.03, 0));
      return g;
    },
    chalice: () => {
      const THREE = T();
      const g = group();
      const silver = mat(0xd8dce0, { m: 0.85, r: 0.25 });
      g.add(mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.02, 10), silver, 0, 0.01, 0));
      g.add(mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.15, 6), silver, 0, 0.09, 0));
      g.add(mesh(new THREE.CylinderGeometry(0.1, 0.05, 0.12, 10), silver, 0, 0.22, 0));
      return g;
    },
    painting: () => {
      const THREE = T();
      const g = group();
      g.add(mesh(new THREE.BoxGeometry(0.7, 0.5, 0.04), mat(0x8a6a20, { m: 0.5 }), 0, 0.28, 0));
      g.add(mesh(new THREE.PlaneGeometry(0.6, 0.4), mat(0x3a6a8a), 0, 0.28, 0.025));
      g.rotation.x = -0.25;
      return g;
    },
    zorkmid: GEM(0xd8b040, 'ico', 0.04),
  });

  // ---- real CC0 models for objects ---------------------------------------------------------
  // Returns a group straight away and fills it in when the model has loaded.
  //   h: target size in meters (height, or the longest side with fit: 'max')
  //   lay: rest on its flattest side; stand: longest side upright; first: only the first mesh
  function modelItem(key, h, o = {}) {
    const THREE = T();
    const g = group();
    POV.assets.model(key).then((src) => {
      let m;
      if (o.first) {
        let found = null;
        src.traverse((c) => { if (!found && c.isMesh) found = c; });
        m = found.clone();
        m.position.set(0, 0, 0);
      } else m = src.clone(true);
      const holder = group();
      holder.add(m);
      let size = new THREE.Box3().setFromObject(holder).getSize(new THREE.Vector3());
      const dims = [['x', size.x], ['y', size.y], ['z', size.z]];
      if (o.lay) {
        const small = dims.slice().sort((a, b) => a[1] - b[1])[0][0];
        if (small === 'x') holder.rotation.z = Math.PI / 2;
        if (small === 'z') holder.rotation.x = Math.PI / 2;
      } else if (o.stand) {
        const big = dims.slice().sort((a, b) => b[1] - a[1])[0][0];
        if (big === 'x') holder.rotation.z = Math.PI / 2;
        if (big === 'z') holder.rotation.x = -Math.PI / 2;
      }
      const wrap = group();
      wrap.add(holder);
      const box = new THREE.Box3().setFromObject(wrap);
      size = box.getSize(new THREE.Vector3());
      const c = box.getCenter(new THREE.Vector3());
      holder.position.set(-c.x, -box.min.y, -c.z);
      const dim = o.fit === 'max' || o.lay ? Math.max(size.x, size.y, size.z) : size.y;
      wrap.scale.setScalar(h / Math.max(1e-4, dim));
      if (o.tint || o.emissive) {
        wrap.traverse((n) => {
          if (!n.isMesh) return;
          n.material = n.material.clone();
          if (o.tint) n.material.color.multiply(new THREE.Color(o.tint));
          if (o.emissive) {
            n.material.emissive = new THREE.Color(o.emissive);
            n.material.emissiveIntensity = o.emissiveIntensity ?? 0.6;
          }
        });
      }
      wrap.traverse((n) => { if (n.isMesh) { n.castShadow = !o.noShadow; n.receiveShadow = true; if (o.noShadow) n.userData.noShadowCast = true; } });
      g.add(wrap);
    }).catch(() => {});
    return g;
  }

  const lanternModel = (o, on) => {
    const THREE = T();
    const g = modelItem('lantern', 0.34, { noShadow: !!o.held });
    if (on) {
      // the flame: a small hot core that the bloom pass turns into a glow
      g.add(mesh(new THREE.SphereGeometry(0.018, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffd9a0 }), 0, 0.15, 0));
      g.add(mesh(new THREE.SphereGeometry(0.035, 10, 8), mat(0xffb050, { e: 0xff9a30, ei: 1.4, op: 0.35 }), 0, 0.15, 0));
      g.userData.glow = 0xffc070;
    }
    return g;
  };
  I['brass lantern'] = (o) => lanternModel(o, o.on);
  I['burned-out lantern'] = (o) => lanternModel(o, false);
  I['broken lantern'] = (o) => {
    const g = lanternModel(o, false);
    g.rotation.z = Math.PI / 2.2;
    g.position.y = 0.1;
    return g;
  };
  I.sword = (o) => modelItem('sword', 1.05, { lay: true, emissive: o.glow ? 0x3a7aff : 0, emissiveIntensity: o.glow === 2 ? 1.4 : 0.5 });
  I.wrench = () => modelItem('wrench', 0.3, { lay: true });
  I.screwdriver = () => modelItem('screwdriver', 0.24, { lay: true });
  I['bloody axe'] = () => modelItem('hatchet', 0.62, { lay: true, tint: 0xd8a8a0 });
  I['nasty knife'] = () => modelItem('knife', 0.3, { lay: true });
  I['rusty knife'] = () => modelItem('machete', 0.42, { lay: true, tint: 0xb08060 });
  I.chalice = () => modelItem('goblets', 0.2, { first: true, tint: 0xd8dde8 });
  I['clove of garlic'] = () => modelItem('onion', 0.06, { tint: 0xf4f0e0 });
  I.lunch = () => modelItem('croissant', 0.06);
  I['trunk of jewels'] = () => modelItem('chest', 0.5);
  I['brass bell'] = () => modelItem('vase', 0.2, { first: true });

  // Fallback: a labeled crate-ish primitive with a stable color derived from the name.
  function hashColor(name) {
    let h = 0;
    for (const c of name) h = (h * 31 + c.charCodeAt(0)) >>> 0;
    const hue = h % 360;
    return new (T().Color)().setHSL(hue / 360, 0.35, 0.5).getHex();
  }
  // another game's name for a thing Zork I already has a model of (js/data/games.js, items)
  const alias = (name) => (POV.GAME && POV.GAME.items && POV.GAME.items[name]) || name;
  POV.items = {
    builders: I,
    build(o) {
      const fn = I[alias(o.name)];
      if (fn) return fn(o);
      // No bespoke mesh: a small burlap-wrapped bundle for things you can carry, a stone for the rest.
      if (o.take) {
        const THREE = T();
        const geo = new THREE.IcosahedronGeometry(0.11, 2);
        H().jitterGeo(geo, 0.03, o.id || 1);
        const m = mesh(geo, mat(0xb09a78, { detail: 'burlap', detailMap: true, repeat: 2 }), 0, 0.09, 0);
        m.scale.set(1, 0.75, 1);
        m.userData.generic = true;
        return m;
      }
      const g = modelItem('rock_small', 0.3);
      g.userData.generic = true;
      return g;
    },
    has(name) { return !!I[alias(name)]; },
    model: modelItem,
  };
})(globalThis);

// Big climbable tree by the forest path uses the same procedural tree, just taller.
(function (G) {
  const POV = G.POV;
  const old = POV.props.bigtree;
  POV.props.bigtree = (s, look, ctx) => {
    if (!ctx || !ctx.tex) return old(s, look, ctx);
    const t = POV.nature.tree(ctx, 4242, 11);
    t.position.set(...(s.at ? [s.at[0], 0, s.at[1]] : [3, 0, -2]));
    t.scale.setScalar(1.3);
    return t;
  };
})(globalThis);
