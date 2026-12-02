// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Sachin Shankar. Part of POVork; see LICENSE and NOTICE.
// Characters: hand-built, jointed low-poly figures with idle animation.
// Every figure is an original design assembled from primitives at runtime (no external assets).
//
// Each builder returns a THREE.Group whose userData.update(t, ctx) is called every frame:
//   t:   seconds since start
//   ctx: { camera: THREE.Camera, state: { ... } }   state flags come from the game (e.g. troll.disarmed)
(function (G) {
  'use strict';
  const POV = (G.POV = G.POV || {});
  const T = () => G.THREE;

  // ---- shared helpers -------------------------------------------------------------
  // Physically based material. Options: r roughness, m metalness, e/ei emissive, op opacity,
  // double, flat (faceted), skin (soft sheen), wet (clearcoat, for eyes and teeth),
  // detail: CC0 texture key whose normal map adds surface grain (pores, weave, grain),
  // detailMap: also use that texture's color, tinted by `color` (cloth, leather, burlap).
  function mat(color, o = {}) {
    const THREE = T();
    const physical = o.skin || o.wet;
    const M = physical ? THREE.MeshPhysicalMaterial : THREE.MeshStandardMaterial;
    const m = new M({
      color,
      flatShading: o.flat === true,
      roughness: o.r ?? (o.wet ? 0.25 : 0.72),
      metalness: o.m ?? 0,
      emissive: o.e ?? 0x000000,
      emissiveIntensity: o.ei ?? 1,
      transparent: o.op !== undefined,
      opacity: o.op ?? 1,
      side: o.double ? THREE.DoubleSide : THREE.FrontSide,
      depthWrite: o.op === undefined || o.op > 0.6,
    });
    if (o.skin) {
      m.sheen = 0.15;
      m.sheenRoughness = 0.7;
      m.sheenColor = new THREE.Color(color);
    }
    if (o.wet) {
      m.clearcoat = 1;
      m.clearcoatRoughness = 0.08;
    }
    if (o.detail && POV.assets) {
      const rep = o.repeat ?? 3;
      POV.assets.textures(o.detail, '1k').then((tx) => {
        const n = tx.normal.clone();
        n.repeat.set(rep, rep);
        n.needsUpdate = true;
        m.normalMap = n;
        m.normalScale = new THREE.Vector2(o.detailStrength ?? 0.6, o.detailStrength ?? 0.6);
        if (o.detailMap) {
          const c = tx.map.clone();
          c.repeat.set(rep, rep);
          c.needsUpdate = true;
          m.map = c;
        }
        m.needsUpdate = true;
      }).catch(() => {});
    }
    return m;
  }

  function mesh(geo, m, x = 0, y = 0, z = 0) {
    const THREE = T();
    const me = new THREE.Mesh(geo, m);
    me.position.set(x, y, z);
    me.castShadow = true;
    return me;
  }

  function group(x = 0, y = 0, z = 0) {
    const g = new (T().Group)();
    g.position.set(x, y, z);
    return g;
  }

  // A limb segment hanging down from its pivot: returns { pivot, end } where `end` is the joint at the far end.
  function segment(r1, r2, len, m, seg = 14) {
    const THREE = T();
    const pivot = group();
    const geo = new THREE.CylinderGeometry(r1, r2, len, seg, 10);
    const body = mesh(geo, m, 0, -len / 2, 0);
    pivot.add(body);
    // rounded joint caps
    pivot.add(mesh(new THREE.IcosahedronGeometry(r1 * 1.02, 1), m, 0, 0, 0));
    const end = group(0, -len, 0);
    end.add(mesh(new THREE.IcosahedronGeometry(r2 * 1.02, 1), m));
    pivot.add(end);
    return { pivot, end };
  }

  // Lathe from [radius, height] points, with optional per-vertex jitter for an organic, hand-carved look.
  function lathe(points, m, segs = 10, jitter = 0, seed = 1) {
    const THREE = T();
    const geo = new THREE.LatheGeometry(points.map(([r, h]) => new THREE.Vector2(r, h)), segs * 2);
    if (jitter) jitterGeo(geo, jitter, seed);
    return mesh(geo, m);
  }

  function rand(seed) {
    let s = seed >>> 0 || 1;
    return () => {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }

  // Displace vertices along their position from the axis, keeping shared vertices welded.
  function jitterGeo(geo, amt, seed) {
    const r = rand(seed);
    const pos = geo.attributes.position;
    const cache = new Map();
    for (let i = 0; i < pos.count; i++) {
      const key = `${pos.getX(i).toFixed(3)},${pos.getY(i).toFixed(3)},${pos.getZ(i).toFixed(3)}`;
      if (!cache.has(key)) cache.set(key, [(r() - 0.5) * amt, (r() - 0.5) * amt, (r() - 0.5) * amt]);
      const d = cache.get(key);
      pos.setXYZ(i, pos.getX(i) + d[0], pos.getY(i) + d[1], pos.getZ(i) + d[2]);
    }
    geo.computeVertexNormals();
  }

  // Turn a head (or eye) toward the camera, clamped, with smoothing.
  function track(obj, camera, maxYaw = 0.9, maxPitch = 0.35, ease = 0.08) {
    const THREE = T();
    if (!camera || !obj.parent) return;
    const wp = new THREE.Vector3();
    obj.getWorldPosition(wp);
    const cp = camera.getWorldPosition(new THREE.Vector3());
    const local = obj.parent.worldToLocal(cp.clone());
    const here = obj.position;
    const dx = local.x - here.x, dy = local.y - here.y, dz = local.z - here.z;
    const yaw = Math.max(-maxYaw, Math.min(maxYaw, Math.atan2(dx, dz)));
    const pitch = Math.max(-maxPitch, Math.min(maxPitch, -Math.atan2(dy, Math.hypot(dx, dz))));
    obj.rotation.y += (yaw - obj.rotation.y) * ease;
    obj.rotation.x += (pitch - obj.rotation.x) * ease;
  }

  // Smooth pseudo-random signal in [-1, 1] for natural-looking fidgets.
  function wobble(t, seed) {
    return Math.sin(t * 0.7 + seed) * 0.5 + Math.sin(t * 1.9 + seed * 2.3) * 0.3 + Math.sin(t * 3.7 + seed * 0.7) * 0.2;
  }

  // =====================================================================================
  // TROLL: hunched bridge-brute. Mossy hide, tusks, long knuckle-dragging arms, crescent axe.
  // =====================================================================================
  function axe(bloody = true) {
    const THREE = T();
    const g = group();
    const wood = mat(0x5a3b22);
    const steel = mat(0x9aa3a8, { m: 0.6, r: 0.4 });
    const blood = mat(0x7a1010, { r: 0.5, e: 0x200000 });
    const haft = mesh(new THREE.CylinderGeometry(0.035, 0.045, 1.35, 12), wood, 0, 0, 0);
    g.add(haft);
    // leather grip wraps
    for (let i = 0; i < 4; i++) g.add(mesh(new THREE.TorusGeometry(0.047, 0.012, 4, 8), mat(0x2e2016), 0, -0.45 + i * 0.07, 0).rotateX(Math.PI / 2));
    // crescent blade from a 2D shape
    const s = new THREE.Shape();
    s.moveTo(0, -0.05);
    s.quadraticCurveTo(0.22, -0.28, 0.42, -0.24);
    s.quadraticCurveTo(0.33, 0, 0.42, 0.24);
    s.quadraticCurveTo(0.22, 0.28, 0, 0.05);
    s.lineTo(0, -0.05);
    const blade = mesh(new THREE.ExtrudeGeometry(s, { depth: 0.03, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.01, bevelSegments: 1 }), steel, 0.03, 0.52, -0.015);
    g.add(blade);
    // back spike
    g.add(mesh(new THREE.ConeGeometry(0.035, 0.16, 10), steel, -0.1, 0.52, 0).rotateZ(Math.PI / 2));
    // poll cap
    g.add(mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.12, 12), steel, 0, 0.52, 0));
    if (bloody) {
      const smear = new THREE.Shape();
      smear.moveTo(0.3, -0.2);
      smear.quadraticCurveTo(0.26, 0, 0.32, 0.18);
      smear.lineTo(0.4, 0.2);
      smear.quadraticCurveTo(0.33, 0, 0.4, -0.2);
      const sm = mesh(new THREE.ShapeGeometry(smear), blood, 0.03, 0.52, 0.035);
      g.add(sm);
      const sm2 = sm.clone();
      sm2.position.z = -0.032;
      sm2.rotation.y = Math.PI;
      sm2.position.x = 0.03 + 0.72;
      g.add(sm2);
      // drips
      for (let i = 0; i < 3; i++) g.add(mesh(new THREE.ConeGeometry(0.012, 0.06, 10), blood, 0.33 + i * 0.03, 0.29 - i * 0.03, 0.02).rotateX(Math.PI));
    }
    g.userData.kind = 'axe';
    return g;
  }

  function troll() {
    const THREE = T();
    const skin = mat(0x475236, { skin: true, detail: 'leather', detailStrength: 0.9, repeat: 4 });
    const skinDark = mat(0x363f28, { skin: true, detail: 'leather', detailStrength: 1.0, repeat: 4 });
    const hide = mat(0x8a6a50, { detail: 'leather', detailMap: true, repeat: 2 });
    const nail = mat(0xc9bd8f, { r: 0.6 });
    const ivory = mat(0xe8dcb5, { r: 0.4, wet: true });
    const eyeM = mat(0xffb030, { e: 0xff8a00, ei: 1.6, wet: true });
    const hair = mat(0x2a2a22);

    const root = group();
    root.userData.kind = 'troll';
    const body = group(0, 1.05, 0); // hips
    root.add(body);

    // ---- legs (bowed, short, heavy)
    const legs = [];
    for (const side of [-1, 1]) {
      const hip = group(0.24 * side, 0, 0);
      const thigh = segment(0.2, 0.17, 0.5, skin);
      thigh.pivot.rotation.z = 0.12 * side;
      thigh.pivot.rotation.x = -0.15;
      const shin = segment(0.17, 0.13, 0.5, skin);
      shin.pivot.rotation.z = -0.18 * side;
      shin.pivot.rotation.x = 0.22;
      thigh.end.add(shin.pivot);
      // foot with three splayed toes and claws
      const foot = group(0, 0, 0);
      foot.rotation.x = -0.07;
      foot.add(mesh(new THREE.BoxGeometry(0.26, 0.11, 0.38), skinDark, 0, -0.02, 0.1));
      for (let k = -1; k <= 1; k++) {
        const toe = mesh(new THREE.CapsuleGeometry(0.045, 0.06, 2, 6), skinDark, k * 0.08, -0.04, 0.32);
        toe.rotation.x = Math.PI / 2;
        foot.add(toe);
        foot.add(mesh(new THREE.ConeGeometry(0.025, 0.06, 10), nail, k * 0.08, -0.04, 0.39).rotateX(Math.PI / 2));
      }
      shin.end.add(foot);
      hip.add(thigh.pivot);
      body.add(hip);
      legs.push({ hip, thigh, shin });
    }

    // ---- loincloth and belt
    const cloth = lathe([[0.36, 0.12], [0.42, 0.0], [0.47, -0.18], [0.5, -0.36]], hide, 9, 0.05, 11);
    cloth.position.y = 0.02;
    body.add(cloth);
    const belt = mesh(new THREE.TorusGeometry(0.39, 0.045, 5, 12), mat(0x3a2616), 0, 0.12, 0);
    belt.rotation.x = Math.PI / 2;
    body.add(belt);
    // a bone tied to the belt as a trophy
    const bone = group(0.35, 0.05, 0.22);
    bone.add(mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.2, 10), ivory).rotateZ(0.4));
    bone.add(mesh(new THREE.IcosahedronGeometry(0.035, 1), ivory, 0.04, 0.09, 0));
    bone.add(mesh(new THREE.IcosahedronGeometry(0.035, 1), ivory, -0.04, -0.09, 0));
    body.add(bone);

    // ---- torso: barrel chest, hunched forward
    const spine = group(0, 0.12, 0);
    spine.rotation.x = 0.38;
    body.add(spine);
    const chest = lathe(
      [[0.0, 0.0], [0.38, 0.02], [0.44, 0.25], [0.56, 0.6], [0.58, 0.82], [0.46, 1.0], [0.2, 1.08], [0, 1.1]],
      skin, 12, 0.05, 3
    );
    chest.scale.set(1.05, 1, 0.8);
    spine.add(chest);
    const belly = mesh(new THREE.IcosahedronGeometry(0.36, 2), skin, 0, 0.3, 0.17);
    belly.scale.set(1, 0.9, 0.85);
    spine.add(belly);
    // shoulder hump
    const hump = mesh(new THREE.IcosahedronGeometry(0.42, 2), skinDark, 0, 0.92, -0.2);
    hump.scale.set(1.25, 0.7, 0.9);
    spine.add(hump);
    // warts
    const wr = rand(7);
    for (let i = 0; i < 14; i++) {
      const a = wr() * Math.PI * 2, h = 0.2 + wr() * 0.8;
      spine.add(mesh(new THREE.IcosahedronGeometry(0.02 + wr() * 0.025, 0), skinDark, Math.cos(a) * 0.5, h, Math.sin(a) * 0.4));
    }
    // ridge of coarse hair along the spine
    for (let i = 0; i < 6; i++) {
      const tuft = mesh(new THREE.ConeGeometry(0.05, 0.16, 10), hair, (i % 2 ? 0.04 : -0.04), 0.55 + i * 0.09, -0.4 + i * 0.01);
      tuft.rotation.x = -0.9;
      spine.add(tuft);
    }

    // ---- head: low-slung, jutting jaw, tusks
    const neck = group(0, 1.07, 0.26);
    spine.add(neck);
    neck.add(mesh(new THREE.CylinderGeometry(0.17, 0.24, 0.2, 14), skin, 0, -0.02, -0.06).rotateX(-0.5));
    const head = group(0, 0.05, 0.12);
    head.rotation.x = -0.38; // counter the hunch so he looks forward
    neck.add(head);
    // Cranium: low, broad and sloping back from a shelf of a brow.
    const skullGeo = new THREE.IcosahedronGeometry(0.26, 2);
    jitterGeo(skullGeo, 0.03, 77);
    const skull = mesh(skullGeo, skin, 0, 0.17, -0.04);
    skull.scale.set(1.08, 0.78, 1.02);
    head.add(skull);
    const brow = mesh(new THREE.CapsuleGeometry(0.065, 0.3, 2, 6), skinDark, 0, 0.21, 0.17);
    brow.rotation.z = Math.PI / 2;
    brow.scale.set(1, 1, 0.8);
    head.add(brow);
    // Cheeks and a bulbous, hooked nose.
    for (const side of [-1, 1]) {
      const cheek = mesh(new THREE.IcosahedronGeometry(0.1, 1), skin, 0.13 * side, 0.06, 0.15);
      cheek.scale.set(1, 0.8, 0.9);
      head.add(cheek);
    }
    const nose = mesh(new THREE.IcosahedronGeometry(0.075, 2), skinDark, 0, 0.09, 0.26);
    nose.scale.set(1.05, 1.25, 1.1);
    head.add(nose);
    const noseTip = mesh(new THREE.IcosahedronGeometry(0.05, 1), skinDark, 0, 0.02, 0.3);
    head.add(noseTip);
    for (const side of [-1, 1]) head.add(mesh(new THREE.IcosahedronGeometry(0.018, 1), mat(0x1c1c14), 0.035 * side, 0.0, 0.31));
    // Small, deep-set eyes glowing from under the brow.
    const eyes = [];
    for (const side of [-1, 1]) {
      head.add(mesh(new THREE.CircleGeometry(0.05, 7), mat(0x1d2016, { double: true }), 0.1 * side, 0.15, 0.205));
      const eye = mesh(new THREE.IcosahedronGeometry(0.026, 2), eyeM, 0.1 * side, 0.15, 0.21);
      head.add(eye);
      eyes.push(eye);
      // ragged, notched ears
      const ear = mesh(new THREE.ConeGeometry(0.07, 0.26, 10), skin, 0.27 * side, 0.15, -0.04);
      ear.rotation.z = -1.25 * side;
      ear.rotation.y = 0.35 * side;
      head.add(ear);
      head.add(mesh(new THREE.ConeGeometry(0.02, 0.05, 10), mat(0x2a2a22), 0.35 * side, 0.19, -0.04).rotateZ(-0.5 * side));
    }
    // Lower jaw: wide, heavy, and jutting well past the upper lip (classic underbite).
    const jaw = group(0, 0.03, -0.04);
    head.add(jaw);
    const jawGeo = new THREE.IcosahedronGeometry(0.21, 2);
    jitterGeo(jawGeo, 0.02, 78);
    const jawMesh = mesh(jawGeo, skin, 0, -0.07, 0.16);
    jawMesh.scale.set(1.3, 0.58, 0.95);
    jaw.add(jawMesh);
    const chinM = mesh(new THREE.IcosahedronGeometry(0.08, 1), skinDark, 0, -0.12, 0.3);
    chinM.scale.set(1.5, 0.7, 0.8);
    jaw.add(chinM);
    // Gappy lower teeth and two big tusks curling up past the nose.
    for (let k = -2; k <= 2; k++) {
      if (k === 1) continue;
      jaw.add(mesh(new THREE.ConeGeometry(0.017, 0.045, 10), ivory, k * 0.045, 0.0, 0.31 - Math.abs(k) * 0.015));
    }
    for (const side of [-1, 1]) {
      const tusk = group(0.12 * side, -0.02, 0.27);
      tusk.rotation.z = -0.32 * side;
      tusk.rotation.x = -0.25;
      tusk.add(mesh(new THREE.CylinderGeometry(0.022, 0.034, 0.1, 12), ivory, 0, 0.05, 0));
      tusk.add(mesh(new THREE.ConeGeometry(0.022, 0.1, 12), ivory, 0, 0.15, 0.01).rotateX(-0.25));
      jaw.add(tusk);
    }
    // scraggly top-knot
    for (let i = 0; i < 5; i++) {
      const s = mesh(new THREE.ConeGeometry(0.04, 0.18, 10), hair, (i - 2) * 0.05, 0.36, -0.05 - Math.abs(i - 2) * 0.03);
      s.rotation.x = -0.5;
      s.rotation.z = (i - 2) * 0.2;
      head.add(s);
    }

    // ---- arms: long, knuckles near the knees
    const arms = [];
    for (const side of [-1, 1]) {
      const shoulder = group(0.6 * side, 0.82, 0.02);
      spine.add(shoulder);
      shoulder.add(mesh(new THREE.IcosahedronGeometry(0.2, 2), skin));
      const upper = segment(0.17, 0.14, 0.68, skin);
      upper.pivot.rotation.z = 0.25 * side;
      upper.pivot.rotation.x = -0.38;
      const fore = segment(0.15, 0.12, 0.66, skin);
      fore.pivot.rotation.x = -0.35;
      upper.end.add(fore.pivot);
      // hand: fist with knuckles and claws
      const hand = group(0, -0.05, 0);
      hand.add(mesh(new THREE.IcosahedronGeometry(0.15, 2), skinDark, 0, -0.06, 0));
      for (let k = 0; k < 4; k++) {
        const f = mesh(new THREE.CapsuleGeometry(0.035, 0.08, 2, 5), skinDark, (k - 1.5) * 0.06, -0.17, 0.06);
        f.rotation.x = 0.9;
        hand.add(f);
        hand.add(mesh(new THREE.ConeGeometry(0.02, 0.05, 10), nail, (k - 1.5) * 0.06, -0.23, 0.12).rotateX(2.4));
      }
      fore.end.add(hand);
      shoulder.add(upper.pivot);
      arms.push({ shoulder, upper, fore, hand, side });
    }

    // The axe: gripped low on the haft, head raised forward and up, ready to come down.
    // Held upright at his side, haft running up past the forearm, head bristling above the shoulder.
    const grip = group(0, -0.14, 0.16);
    grip.rotation.set(0.3, 0, 0.08);
    const weapon = axe(true);
    weapon.position.y = 0.42;
    weapon.rotation.y = -Math.PI / 2 + 0.4; // blade edge angled forward and out
    grip.add(weapon);
    arms[1].hand.add(grip);

    // Smoothly blend a joint toward a target angle.
    const ease = (o, k, v, s = 0.06) => (o[k] += (v - o[k]) * s);

    root.userData.parts = { body, spine, neck, head, jaw, arms, legs, weapon, eyes };
    root.userData.height = 2.6;
    root.userData.update = function (t, ctx) {
      const st = (ctx && ctx.state) || {};
      weapon.visible = !st.disarmed;
      if (st.unconscious) {
        // Slumped on the floor: sitting, legs splayed out, head lolling, arms limp at his sides.
        ease(body.position, 'y', 0.38);
        ease(spine.rotation, 'x', -0.35);
        ease(spine.rotation, 'z', 0.12);
        legs.forEach((l, i) => {
          ease(l.thigh.pivot.rotation, 'x', -1.45);
          ease(l.thigh.pivot.rotation, 'z', (i ? 0.35 : -0.35));
          ease(l.shin.pivot.rotation, 'x', 0.25);
        });
        arms.forEach((a) => {
          ease(a.upper.pivot.rotation, 'x', 0.35);
          ease(a.upper.pivot.rotation, 'z', 0.45 * a.side);
          ease(a.fore.pivot.rotation, 'x', -0.2);
        });
        ease(neck.rotation, 'x', 0.6);
        ease(neck.rotation, 'y', 0);
        ease(neck.rotation, 'z', 0.5);
        ease(jaw.rotation, 'x', 0.25);
        eyes.forEach((e) => (e.scale.y = 0.15));
        // Slow, rattling breaths.
        const br = Math.sin(t * 0.9);
        spine.scale.set(1 + br * 0.02, 1, 1 + br * 0.03);
        return;
      }
      eyes.forEach((e) => (e.scale.y = Math.sin(t * 1.7) > 0.985 ? 0.15 : 1));
      ease(body.position, 'y', 1.05, 0.1);
      ease(spine.rotation, 'z', 0, 0.1);
      ease(neck.rotation, 'z', 0, 0.1);
      legs.forEach((l, i) => {
        ease(l.thigh.pivot.rotation, 'z', 0.12 * (i ? 1 : -1), 0.1);
        ease(l.shin.pivot.rotation, 'x', 0.22, 0.1);
      });
      arms.forEach((a) => ease(a.upper.pivot.rotation, 'z', 0.25 * a.side, 0.1));
      // Heavy breathing, weight shifting from foot to foot.
      const br = Math.sin(t * 1.6);
      spine.scale.set(1 + br * 0.015, 1 + br * 0.02, 1 + br * 0.02);
      spine.rotation.x = 0.38 + br * 0.025;
      const sway = Math.sin(t * 0.8);
      body.position.x = sway * 0.05;
      body.rotation.z = -sway * 0.04;
      legs[0].thigh.pivot.rotation.x = -0.15 + Math.max(0, sway) * 0.08;
      legs[1].thigh.pivot.rotation.x = -0.15 + Math.max(0, -sway) * 0.08;
      // Jaw chews on nothing in particular.
      jaw.rotation.x = Math.max(0, Math.sin(t * 2.3)) * 0.08 + (st.angry ? 0.2 : 0);
      // Axe arm: menacing slow swing, faster when angry.
      const fury = st.angry ? 2.4 : 1;
      arms[1].upper.pivot.rotation.x = -0.3 + Math.sin(t * 1.1 * fury) * (st.angry ? 0.5 : 0.1);
      arms[1].fore.pivot.rotation.x = -0.3 + Math.sin(t * 1.1 * fury + 0.6) * (st.angry ? 0.4 : 0.08);
      arms[0].upper.pivot.rotation.x = -0.35 + Math.sin(t * 0.9 + 2) * 0.1;
      arms[0].hand.rotation.z = wobble(t, 5) * 0.2;
      track(neck, ctx && ctx.camera, 0.8, 0.3, 0.05);
    };
    return root;
  }

  // =====================================================================================
  // THIEF: gaunt, hooded, silent. Lumpy loot sack, stiletto, darting eyes.
  // =====================================================================================
  // A real stiletto: a long needle of a blade with a diamond cross-section, a short crossguard
  // with ball ends, and a turned steel grip ending in a ball pommel. Blade along +y, grip below.
  function stiletto() {
    const THREE = T();
    const g = group();
    const steel = mat(0xd3dbe2, { m: 0.6, r: 0.24, flat: true }); // not fully metallic: caves have little to reflect
    const hilt = mat(0x9aa3ab, { m: 0.55, r: 0.38 });
    // blade: four flat faces tapering to a point, a little wider than it is thick
    const bladeGeo = new THREE.CylinderGeometry(0.0006, 0.0105, 0.3, 4, 1);
    bladeGeo.rotateY(Math.PI / 4);
    bladeGeo.translate(0, 0.15, 0);
    const blade = mesh(bladeGeo, steel, 0, 0.012, 0);
    blade.scale.z = 0.62;
    blade.userData.blade = true;
    g.add(blade);
    // ricasso: the short square shoulder where the blade leaves the guard
    const ric = mesh(new THREE.BoxGeometry(0.017, 0.016, 0.011), steel, 0, 0.012, 0);
    ric.userData.blade = true;
    g.add(ric);
    // crossguard: a flattened bar with a collar and a ball at each end
    const bar = mesh(new THREE.CylinderGeometry(0.0062, 0.0062, 0.07, 14), hilt, 0, 0, 0);
    bar.rotation.z = Math.PI / 2;
    bar.scale.z = 1.5;
    g.add(bar);
    const block = mesh(new THREE.SphereGeometry(0.012, 16, 10), hilt, 0, 0, 0);
    block.scale.set(1.25, 0.62, 1.0);
    g.add(block);
    for (const s of [-1, 1]) {
      const collar = mesh(new THREE.TorusGeometry(0.0062, 0.0022, 8, 16), hilt, 0.036 * s, 0, 0);
      collar.rotation.y = Math.PI / 2;
      g.add(collar);
      g.add(mesh(new THREE.SphereGeometry(0.0085, 14, 10), hilt, 0.045 * s, 0, 0));
    }
    // grip: turned on a lathe, swelling and narrowing, then a ball pommel with a button
    const profile = [
      [0.0, 0.0], [0.0118, -0.004], [0.0112, -0.012], [0.0078, -0.02], // flare under the guard
      [0.0072, -0.03], [0.0092, -0.034], [0.0092, -0.037], [0.0076, -0.04], // first ring
      [0.0074, -0.052], [0.0096, -0.056], [0.0096, -0.059], [0.0078, -0.062], // second ring
      [0.0076, -0.072], [0.0098, -0.076], [0.0092, -0.08], [0.0058, -0.084], // third ring, then the neck
      [0.0056, -0.087], [0.0098, -0.091], [0.0118, -0.097], [0.0112, -0.104], [0.0072, -0.109], // pommel
      [0.0062, -0.111], [0.0062, -0.114], [0.0, -0.1155], // button
    ].map(([r, y]) => new THREE.Vector2(r, y)).reverse(); // bottom to top, so the faces point outward
    g.add(mesh(new THREE.LatheGeometry(profile, 20), hilt, 0, 0, 0));
    g.userData.kind = 'stiletto';
    return g;
  }

  function lootSack() {
    const THREE = T();
    const g = group();
    const burlap = mat(0xc8a878, { detail: 'burlap', detailMap: true, repeat: 2 });
    const sack = mesh(new THREE.IcosahedronGeometry(0.3, 2), burlap);
    sack.scale.set(1, 1.15, 0.85);
    jitterGeo(sack.geometry, 0.07, 21);
    g.add(sack);
    const neck = mesh(new THREE.CylinderGeometry(0.06, 0.12, 0.14, 12), burlap, 0, 0.36, 0);
    g.add(neck);
    g.add(mesh(new THREE.TorusGeometry(0.07, 0.02, 4, 8), mat(0x3b2d1a), 0, 0.33, 0).rotateX(Math.PI / 2));
    g.add(mesh(new THREE.ConeGeometry(0.12, 0.14, 12), burlap, 0, 0.48, 0).rotateX(Math.PI));
    // a glint of gold poking out of a tear
    g.add(mesh(new THREE.IcosahedronGeometry(0.05, 1), mat(0xe0b440, { m: 0.9, r: 0.3, e: 0x302000 }), 0.17, 0.05, 0.2));
    g.add(mesh(new THREE.CircleGeometry(0.08, 6), mat(0x2a2116, { double: true }), 0.18, 0.04, 0.215));
    g.userData.kind = 'sack';
    return g;
  }

  function thief() {
    const THREE = T();
    const cloakM = mat(0x3a3a44, { double: true, detail: 'burlap', detailMap: true, detailStrength: 0.8, repeat: 3 });
    const cloakIn = mat(0x15141a, { double: true });
    const leather = mat(0x6a5040, { detail: 'leather', detailMap: true, repeat: 2 });
    const skin = mat(0x9b8a78, { skin: true });
    const eyeM = mat(0xdfe8ff, { e: 0x9fb4ff, ei: 1.3, wet: true });

    const root = group();
    root.userData.kind = 'thief';
    const body = group(0, 0.95, 0);
    root.add(body);

    // ---- boots and legs (visible beneath the cloak)
    const legs = [];
    for (const side of [-1, 1]) {
      const hip = group(0.11 * side, 0, 0);
      const thigh = segment(0.075, 0.06, 0.46, mat(0x24232a));
      const shin = segment(0.06, 0.055, 0.44, leather);
      thigh.end.add(shin.pivot);
      const boot = mesh(new THREE.BoxGeometry(0.11, 0.08, 0.24), leather, 0, -0.03, 0.05);
      shin.end.add(boot);
      hip.add(thigh.pivot);
      body.add(hip);
      legs.push({ hip, thigh, shin });
    }

    // ---- cloak: long flared lathe with a ragged hem
    const torso = group(0, 0.05, 0);
    body.add(torso);
    // Underneath: a fitted leather jerkin over a dark tunic, visible through the cloak's open front.
    const tunic = lathe([[0.0, 0.74], [0.15, 0.72], [0.2, 0.55], [0.19, 0.3], [0.2, 0.05], [0.22, -0.22]], mat(0x26252b), 12, 0.01, 6);
    torso.add(tunic);
    const jerkin = lathe([[0.17, 0.66], [0.215, 0.5], [0.205, 0.3], [0.215, 0.12]], leather, 12, 0.008, 8);
    torso.add(jerkin);
    for (let i = 0; i < 4; i++) torso.add(mesh(new THREE.BoxGeometry(0.05, 0.012, 0.01), mat(0x8b7a3a, { m: 0.6, r: 0.4 }), 0, 0.58 - i * 0.12, 0.215));
    // Cloak: a lathe with the front left open, hanging from squared shoulders to mid-calf.
    const cloakPts = [[0.0, 0.8], [0.17, 0.78], [0.27, 0.66], [0.28, 0.4], [0.29, 0.1], [0.32, -0.25], [0.36, -0.52]];
    const cloakGeo = new THREE.LatheGeometry(cloakPts.map(([r, h]) => new THREE.Vector2(r, h)), 16, 0.42, Math.PI * 2 - 0.84);
    jitterGeo(cloakGeo, 0.03, 5);
    const cloak = mesh(cloakGeo, cloakM);
    torso.add(cloak);
    // Ragged hem, following the open cloak.
    const hemR = rand(13);
    for (let i = 0; i <= 14; i++) {
      const a = 0.42 + (i / 14) * (Math.PI * 2 - 0.84);
      const tip = mesh(new THREE.ConeGeometry(0.055, 0.08 + hemR() * 0.1, 3), cloakM, Math.sin(a) * 0.36, -0.57, Math.cos(a) * 0.36);
      tip.rotation.x = Math.PI;
      torso.add(tip);
    }
    // Shoulder mantle so the silhouette reads as a cloak, not a robe.
    const mantle = lathe([[0.0, 0.84], [0.2, 0.82], [0.33, 0.68], [0.36, 0.56]], cloakM, 12, 0.03, 12);
    torso.add(mantle);
    // belt with pouches
    torso.add(mesh(new THREE.TorusGeometry(0.265, 0.025, 4, 14), leather, 0, 0.18, 0).rotateX(Math.PI / 2));
    for (const a of [0.6, -0.9, 2.2]) {
      torso.add(mesh(new THREE.BoxGeometry(0.09, 0.1, 0.06), leather, Math.sin(a) * 0.29, 0.1, Math.cos(a) * 0.29).rotateY(a));
    }

    // ---- hood and face
    const neck = group(0, 0.78, 0);
    torso.add(neck);
    const head = group(0, 0.12, 0);
    neck.add(head);
    // Sphere phi = PI/2 faces +z, so start the arc just past it to leave the face open.
    const hood = mesh(new THREE.SphereGeometry(0.2, 14, 10, Math.PI * 0.5 + Math.PI * 0.2, Math.PI * 1.6, 0, Math.PI * 0.8), cloakM, 0, 0.04, -0.01);
    hood.scale.set(1, 1.15, 1.15);
    head.add(hood);
    // drape point at the back of the hood
    const point = mesh(new THREE.ConeGeometry(0.1, 0.32, 10), cloakM, 0, 0.12, -0.2);
    point.rotation.x = -2.2;
    head.add(point);
    // shadowed face inside the hood
    const face = mesh(new THREE.SphereGeometry(0.15, 10, 8), cloakIn, 0, 0.02, 0.03);
    face.scale.set(0.9, 1.05, 0.8);
    head.add(face);
    // just a sliver of gaunt chin catches the light
    const chin = mesh(new THREE.ConeGeometry(0.06, 0.1, 10), skin, 0, -0.1, 0.11);
    chin.rotation.x = Math.PI + 0.5;
    head.add(chin);
    const eyes = group(0, 0.03, 0.135);
    head.add(eyes);
    for (const side of [-1, 1]) {
      const e = mesh(new THREE.SphereGeometry(0.016, 6, 4), eyeM, 0.05 * side, 0, 0);
      e.scale.set(1.5, 0.6, 1);
      eyes.add(e);
    }

    // ---- arms in sleeves
    const arms = [];
    for (const side of [-1, 1]) {
      const shoulder = group(0.22 * side, 0.66, 0.0);
      torso.add(shoulder);
      const upper = segment(0.07, 0.065, 0.32, cloakM);
      upper.pivot.rotation.z = 0.12 * side;
      const fore = segment(0.065, 0.075, 0.3, cloakM);
      fore.pivot.rotation.x = -1.1;
      upper.end.add(fore.pivot);
      // sleeve cuff and gloved hand
      fore.end.add(mesh(new THREE.CylinderGeometry(0.09, 0.08, 0.05, 14), cloakIn));
      const hand = group(0, -0.07, 0);
      hand.add(mesh(new THREE.BoxGeometry(0.07, 0.1, 0.05), leather));
      hand.add(mesh(new THREE.CapsuleGeometry(0.014, 0.04, 2, 4), leather, 0.03 * side, 0.01, 0.03).rotateX(1.2));
      fore.end.add(hand);
      shoulder.add(upper.pivot);
      arms.push({ shoulder, upper, fore, hand });
    }
    const blade = stiletto();
    blade.position.set(0, -0.04, 0.02);
    blade.rotation.x = 1.4;
    arms[1].hand.add(blade);

    // ---- the sack slung on his back, its rope strap gripped at his chest by the left hand
    const sack = lootSack();
    sack.position.set(-0.12, 0.42, -0.38);
    sack.rotation.set(0.2, 0, 0.35);
    torso.add(sack);
    arms[0].upper.pivot.rotation.set(-0.35, 0, -0.25);
    arms[0].fore.pivot.rotation.set(-1.7, 0.6, 0);
    const rope = mat(0x6b5533);
    const strap = new THREE.Group();
    const rod = (a, b) => {
      const va = new THREE.Vector3(...a), vb = new THREE.Vector3(...b);
      const len = va.distanceTo(vb);
      const m = mesh(new THREE.CylinderGeometry(0.014, 0.014, len, 10), rope);
      m.position.copy(va).add(vb).multiplyScalar(0.5);
      m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), vb.clone().sub(va).normalize());
      strap.add(m);
    };
    // chest -> over the left shoulder -> down to the sack's neck
    rod([-0.06, 0.48, 0.24], [-0.2, 0.74, 0.12]);
    rod([-0.2, 0.74, 0.12], [-0.22, 0.8, -0.12]);
    rod([-0.22, 0.8, -0.12], [-0.2, 0.78, -0.34]);
    torso.add(strap);

    let glanceTarget = 0;
    let nextGlance = 0;
    root.userData.parts = { body, torso, neck, head, eyes, arms, legs, sack, blade };
    root.userData.height = 1.85;
    root.userData.update = function (t, ctx) {
      const st = (ctx && ctx.state) || {};
      sack.visible = st.hasSack !== false;
      blade.visible = st.hasStiletto !== false;
      if (st.unconscious) {
        root.rotation.z += (1.4 - root.rotation.z) * 0.05;
        root.position.y += (0.25 - root.position.y) * 0.05;
        return;
      }
      root.rotation.z += (0 - root.rotation.z) * 0.1;
      root.position.y += (0 - root.position.y) * 0.1;
      // Light on his feet: a crouched, springy idle.
      const bounce = Math.sin(t * 2.2);
      body.position.y = 0.95 + bounce * 0.015;
      body.rotation.y = wobble(t, 3) * 0.12;
      torso.rotation.x = 0.12 + bounce * 0.01;
      legs[0].thigh.pivot.rotation.x = -0.25;
      legs[0].shin.pivot.rotation.x = 0.4;
      legs[1].thigh.pivot.rotation.x = 0.1;
      legs[1].shin.pivot.rotation.x = 0.2;
      // Darting glances: snap to a new direction every second or two, then hold.
      if (t > nextGlance) {
        glanceTarget = (Math.sin(t * 12.9898) * 43758.5453) % 1;
        glanceTarget = glanceTarget * 1.6 - 0.8;
        nextGlance = t + 0.8 + Math.abs(Math.sin(t * 3.1)) * 1.6;
      }
      if (ctx && ctx.camera && Math.sin(t * 0.37) > 0.35) track(neck, ctx.camera, 0.9, 0.3, 0.2);
      else neck.rotation.y += (glanceTarget - neck.rotation.y) * 0.25;
      // Eyes glint now and then.
      eyes.scale.y = Math.sin(t * 1.3) > 0.97 ? 0.1 : 1;
      // Stiletto twirl in the right hand.
      arms[1].upper.pivot.rotation.x = -0.4 + Math.sin(t * 1.4) * 0.08;
      arms[1].hand.rotation.y = (t * 4) % (Math.PI * 2) * (Math.sin(t * 0.5) > 0.6 ? 1 : 0);
      sack.rotation.x = Math.sin(t * 2.2 + 1) * 0.04;
    };
    return root;
  }

  // =====================================================================================
  // CYCLOPS: four meters of hungry. One tracking eye, jagged grin, hide tunic.
  // =====================================================================================
  function cyclops() {
    const THREE = T();
    const skin = mat(0x7e5843, { skin: true, detail: 'leather', detailStrength: 0.7, repeat: 5 });
    const skinDark = mat(0x644634, { skin: true, detail: 'leather', detailStrength: 0.8, repeat: 5 });
    const hide = mat(0x9a7a5e, { detail: 'leather', detailMap: true, repeat: 2 });
    const fur = mat(0x8a6a48);
    const tooth = mat(0xe9dfc0, { r: 0.35, wet: true });
    const white = mat(0xf1eee6, { r: 0.2, wet: true });
    const iris = mat(0x3f7a52, { r: 0.2, wet: true });
    const pupil = mat(0x050505, { r: 0.1, wet: true });
    const mouthM = mat(0x2a0d0d);

    const root = group();
    root.userData.kind = 'cyclops';
    const body = group(0, 1.55, 0);
    root.add(body);

    // ---- legs: tree trunks
    const legs = [];
    for (const side of [-1, 1]) {
      const hip = group(0.38 * side, 0, 0);
      const thigh = segment(0.32, 0.28, 0.78, skin, 8);
      const shin = segment(0.27, 0.24, 0.72, skin, 8);
      thigh.end.add(shin.pivot);
      const foot = group();
      foot.add(mesh(new THREE.BoxGeometry(0.42, 0.16, 0.58), skinDark, 0, -0.02, 0.12));
      for (let k = 0; k < 4; k++) foot.add(mesh(new THREE.IcosahedronGeometry(0.06, 1), skinDark, (k - 1.5) * 0.09, -0.04, 0.43));
      // rope sandal straps
      foot.add(mesh(new THREE.TorusGeometry(0.22, 0.025, 4, 10), hide, 0, 0.04, 0.12).rotateX(Math.PI / 2));
      shin.end.add(foot);
      hip.add(thigh.pivot);
      body.add(hip);
      legs.push({ hip, thigh, shin });
    }

    // ---- pear-shaped trunk with a hide tunic
    const torso = group(0, 0.05, 0);
    body.add(torso);
    const trunk = lathe(
      [[0, -0.1], [0.55, -0.05], [0.74, 0.3], [0.78, 0.7], [0.72, 1.1], [0.62, 1.4], [0.35, 1.58], [0, 1.62]],
      skin, 14, 0.04, 9
    );
    trunk.scale.set(1, 1, 0.82);
    torso.add(trunk);
    // belly button, a nice touch nobody asked for
    torso.add(mesh(new THREE.TorusGeometry(0.03, 0.012, 4, 8), skinDark, 0, 0.55, 0.64));
    // tunic: one-shoulder hide with a zigzag hem
    const tunic = lathe([[0.62, 0.95], [0.78, 0.6], [0.82, 0.25], [0.84, -0.12], [0.86, -0.4]], hide, 14, 0.05, 17);
    tunic.scale.set(1.02, 1, 0.86);
    torso.add(tunic);
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const tip = mesh(new THREE.ConeGeometry(0.09, 0.2, 10), hide, Math.sin(a) * 0.86, -0.48, Math.cos(a) * 0.74);
      tip.rotation.x = Math.PI;
      torso.add(tip);
    }
    const strap = mesh(new THREE.BoxGeometry(0.22, 1.2, 0.08), hide, 0.22, 1.2, 0.48);
    strap.rotation.z = -0.55;
    torso.add(strap);
    // fur trim at the neckline of the strap
    for (let i = 0; i < 6; i++) torso.add(mesh(new THREE.IcosahedronGeometry(0.07, 1), fur, -0.1 + i * 0.1, 0.92 + i * 0.09, 0.55));

    // ---- head: massive, bald, one huge eye
    const neck = group(0, 1.58, 0.05);
    torso.add(neck);
    const head = group(0, 0.42, 0.05);
    neck.add(head);
    const skull = mesh(new THREE.IcosahedronGeometry(0.5, 3), skin, 0, 0, 0);
    skull.scale.set(1, 1.05, 0.95);
    head.add(skull);
    // heavy single brow
    const brow = mesh(new THREE.BoxGeometry(0.62, 0.13, 0.2), skinDark, 0, 0.2, 0.38);
    brow.rotation.x = 0.3;
    head.add(brow);
    // eye socket, eyeball, iris, pupil and a blinking lid
    head.add(mesh(new THREE.CircleGeometry(0.21, 14), mat(0x6e4a36, { double: true }), 0, 0.05, 0.455));
    const eyeball = group(0, 0.05, 0.37);
    head.add(eyeball);
    eyeball.add(mesh(new THREE.SphereGeometry(0.18, 18, 14), white));
    const irisG = group();
    eyeball.add(irisG);
    irisG.add(mesh(new THREE.CircleGeometry(0.085, 18), iris, 0, 0, 0.176));
    irisG.add(mesh(new THREE.CircleGeometry(0.045, 14), pupil, 0, 0, 0.178));
    irisG.add(mesh(new THREE.CircleGeometry(0.016, 8), mat(0xffffff, { e: 0xffffff, ei: 1 }), 0.03, 0.03, 0.18)); // catchlight
    // red veins on the sclera
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.3;
      const v = mesh(new THREE.BoxGeometry(0.004, 0.07, 0.004), mat(0xb03030), Math.cos(a) * 0.13, Math.sin(a) * 0.13, 0.12);
      v.rotation.z = a + Math.PI / 2;
      v.lookAt(0, 0, 0.5);
      eyeball.add(v);
    }
    const lidTop = mesh(new THREE.SphereGeometry(0.195, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), skin, 0, 0, 0);
    lidTop.rotation.x = -1.35;
    eyeball.add(lidTop);
    const lidBot = mesh(new THREE.SphereGeometry(0.193, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), skin, 0, 0, 0);
    lidBot.rotation.x = Math.PI + 1.4;
    eyeball.add(lidBot);
    // nose: wide, flat, flared
    const nose = mesh(new THREE.IcosahedronGeometry(0.12, 1), skinDark, 0, -0.15, 0.46);
    nose.scale.set(1.5, 0.8, 0.9);
    head.add(nose);
    for (const side of [-1, 1]) head.add(mesh(new THREE.IcosahedronGeometry(0.03, 1), mat(0x2a1a14), 0.07 * side, -0.19, 0.53));
    // mouth with a jagged, gappy set of teeth
    const mouth = group(0, -0.32, 0.38);
    head.add(mouth);
    const lips = mesh(new THREE.BoxGeometry(0.5, 0.14, 0.12), mouthM, 0, 0, 0);
    mouth.add(lips);
    const tr = rand(31);
    for (let k = 0; k < 7; k++) {
      if (k === 2) continue; // missing tooth
      const h = 0.05 + tr() * 0.05;
      const tt = mesh(new THREE.ConeGeometry(0.025, h, 10), tooth, -0.2 + k * 0.066, 0.06 - h / 2, 0.065);
      tt.rotation.x = Math.PI;
      tt.rotation.z = (tr() - 0.5) * 0.4;
      mouth.add(tt);
    }
    for (let k = 0; k < 5; k++) mouth.add(mesh(new THREE.ConeGeometry(0.022, 0.05, 10), tooth, -0.14 + k * 0.07, -0.05, 0.065));
    const jaw = mesh(new THREE.BoxGeometry(0.62, 0.22, 0.4), skin, 0, -0.43, 0.2);
    head.add(jaw);
    // ears
    for (const side of [-1, 1]) {
      const ear = mesh(new THREE.IcosahedronGeometry(0.12, 1), skin, 0.5 * side, 0, 0);
      ear.scale.set(0.4, 1.1, 0.8);
      head.add(ear);
    }
    // a few lonely hairs
    for (let i = 0; i < 3; i++) {
      const h = mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.18, 10), mat(0x2b2116), -0.05 + i * 0.05, 0.56, 0);
      h.rotation.z = (i - 1) * 0.5;
      head.add(h);
    }

    // ---- arms: heavy, hanging, massive hands
    const arms = [];
    for (const side of [-1, 1]) {
      const shoulder = group(0.78 * side, 1.35, 0);
      torso.add(shoulder);
      shoulder.add(mesh(new THREE.IcosahedronGeometry(0.3, 2), skin));
      const upper = segment(0.25, 0.21, 0.8, skin, 8);
      upper.pivot.rotation.z = 0.18 * side;
      const fore = segment(0.21, 0.19, 0.75, skin, 8);
      fore.pivot.rotation.x = -0.25;
      upper.end.add(fore.pivot);
      const hand = group(0, -0.08, 0);
      hand.add(mesh(new THREE.BoxGeometry(0.32, 0.34, 0.2), skinDark, 0, -0.12, 0));
      for (let k = 0; k < 4; k++) {
        const f = mesh(new THREE.CapsuleGeometry(0.05, 0.14, 2, 5), skinDark, (k - 1.5) * 0.08, -0.36, 0.03);
        hand.add(f);
      }
      const thumb = mesh(new THREE.CapsuleGeometry(0.055, 0.12, 2, 5), skinDark, -0.18 * side, -0.16, 0.08);
      thumb.rotation.z = 0.6 * side;
      hand.add(thumb);
      fore.end.add(hand);
      shoulder.add(upper.pivot);
      arms.push({ shoulder, upper, fore, hand, side });
    }

    let blinkUntil = 0;
    let nextBlink = 2;
    root.userData.parts = { body, torso, neck, head, eyeball, irisG, lidTop, lidBot, mouth, arms, legs };
    root.userData.height = 4.2;
    root.userData.update = function (t, ctx) {
      const st = (ctx && ctx.state) || {};
      const asleep = !!st.asleep;
      // Breathing: slow and deep, louder when asleep.
      const br = Math.sin(t * (asleep ? 0.8 : 1.2));
      torso.scale.set(1 + br * 0.02, 1 + br * 0.012, 1 + br * 0.03);
      // Belly rumble.
      trunk.scale.x = 1 + Math.max(0, Math.sin(t * 7)) * (Math.sin(t * 0.4) > 0.8 ? 0.02 : 0);
      if (asleep) {
        // Slumped against the wall, eye shut, mouth open.
        body.position.y += (0.9 - body.position.y) * 0.05;
        torso.rotation.x += (-0.25 - torso.rotation.x) * 0.05;
        neck.rotation.x += (0.35 - neck.rotation.x) * 0.05;
        neck.rotation.y += (0.25 - neck.rotation.y) * 0.05;
        lidTop.rotation.x = -0.02;
        lidBot.rotation.x = Math.PI + 0.02;
        mouth.position.y = -0.34 - Math.max(0, br) * 0.03;
        legs.forEach((l, i) => {
          l.thigh.pivot.rotation.x += (-1.4 - l.thigh.pivot.rotation.x) * 0.05;
          l.shin.pivot.rotation.x += (1.3 - l.shin.pivot.rotation.x) * 0.05;
        });
        return;
      }
      body.position.y += (1.55 - body.position.y) * 0.1;
      torso.rotation.x += (0 - torso.rotation.x) * 0.1;
      legs.forEach((l) => {
        l.thigh.pivot.rotation.x += (0 - l.thigh.pivot.rotation.x) * 0.1;
        l.shin.pivot.rotation.x += (0 - l.shin.pivot.rotation.x) * 0.1;
      });
      body.rotation.z = Math.sin(t * 0.5) * 0.03;
      // Big lumbering arm sway.
      arms.forEach((a, i) => {
        a.upper.pivot.rotation.x = Math.sin(t * 0.7 + i * Math.PI) * 0.12;
        a.hand.rotation.x = Math.sin(t * 0.7 + i) * 0.1;
      });
      // Head and eye follow the visitor (appetisingly).
      track(neck, ctx && ctx.camera, 0.7, 0.4, 0.04);
      track(irisG, ctx && ctx.camera, 0.5, 0.4, 0.15);
      // Blink: lids snap shut briefly.
      if (t > nextBlink) {
        blinkUntil = t + 0.14;
        nextBlink = t + 2.5 + Math.abs(Math.sin(t * 7.1)) * 3;
      }
      const closed = t < blinkUntil;
      lidTop.rotation.x += ((closed ? -0.02 : -1.35) - lidTop.rotation.x) * 0.6;
      lidBot.rotation.x += ((closed ? Math.PI + 0.02 : Math.PI + 1.4) - lidBot.rotation.x) * 0.6;
      // Licks his lips every so often.
      mouth.scale.y = 1 + Math.max(0, Math.sin(t * 0.9)) * 0.25;
    };
    return root;
  }

  // =====================================================================================
  // BAT: scalloped membrane wings, circling and fluttering.
  // =====================================================================================
  function bat() {
    const THREE = T();
    const furM = mat(0x2d2420);
    const memb = mat(0x4a3530, { double: true, r: 0.7 });
    const root = group(0, 2.2, 0);
    root.userData.kind = 'bat';
    const flyer = group();
    root.add(flyer);
    const body = mesh(new THREE.IcosahedronGeometry(0.12, 2), furM);
    body.scale.set(0.9, 0.85, 1.4);
    flyer.add(body);
    const head = group(0, 0.05, 0.16);
    flyer.add(head);
    head.add(mesh(new THREE.IcosahedronGeometry(0.075, 2), furM));
    for (const side of [-1, 1]) {
      head.add(mesh(new THREE.ConeGeometry(0.035, 0.11, 10), furM, 0.045 * side, 0.08, -0.01).rotateZ(-0.3 * side));
      head.add(mesh(new THREE.IcosahedronGeometry(0.014, 1), mat(0xff3a3a, { e: 0xff2020, ei: 1.5 }), 0.03 * side, 0.02, 0.06));
      head.add(mesh(new THREE.ConeGeometry(0.006, 0.03, 10), mat(0xffffff), 0.012 * side, -0.035, 0.065).rotateX(Math.PI));
    }
    const wings = [];
    for (const side of [-1, 1]) {
      const shoulder = group(0.08 * side, 0.03, 0.02);
      flyer.add(shoulder);
      const s = new THREE.Shape();
      // finger-bone silhouette with scalloped trailing edge
      s.moveTo(0, 0.04);
      s.lineTo(0.22, 0.12);
      s.lineTo(0.48, 0.06);
      s.quadraticCurveTo(0.4, -0.04, 0.42, -0.16);
      s.quadraticCurveTo(0.3, -0.08, 0.26, -0.2);
      s.quadraticCurveTo(0.18, -0.08, 0.1, -0.16);
      s.quadraticCurveTo(0.06, -0.05, 0, -0.06);
      s.lineTo(0, 0.04);
      const w = mesh(new THREE.ShapeGeometry(s), memb);
      w.rotation.x = -Math.PI / 2;
      if (side < 0) w.scale.x = -1;
      shoulder.add(w);
      // wing bones
      for (const [x, z] of [[0.22, -0.12], [0.48, -0.06], [0.42, 0.16], [0.26, 0.2]]) {
        const len = Math.hypot(x, z);
        const bone = mesh(new THREE.CylinderGeometry(0.006, 0.004, len, 10), furM, (x * side) / 2, 0.002, z / 2);
        bone.rotation.z = Math.PI / 2;
        bone.rotation.y = -Math.atan2(z, x * side);
        shoulder.add(bone);
      }
      wings.push({ shoulder, side });
    }
    root.userData.parts = { flyer, wings, head };
    root.userData.height = 2.4;
    root.userData.update = function (t) {
      const r = 1.4;
      const a = t * 1.3;
      flyer.position.set(Math.cos(a) * r, Math.sin(t * 2.7) * 0.25, Math.sin(a) * r);
      flyer.rotation.y = -a;
      flyer.rotation.z = Math.sin(t * 2.7) * 0.2;
      const flap = Math.sin(t * 16);
      wings.forEach((w) => (w.shoulder.rotation.z = flap * 0.75 * w.side));
    };
    return root;
  }

  // =====================================================================================
  // SPIRITS at the gate of Hades: translucent wisps with hollow faces.
  // =====================================================================================
  function spirits(n = 6) {
    // Smoky wisps: only their edges catch the light, they waver like heat haze and fade at the hem.
    const THREE = T();
    const root = group();
    root.userData.kind = 'spirits';
    const wisps = [];
    const vert = `uniform float uTime; uniform float uSeed; varying vec3 vN; varying vec3 vV; varying float vY;
      void main(){ vec3 p = position; float loose = 1.0 - smoothstep(-0.5, 0.8, p.y);
        p.x += sin(uTime * 1.3 + uSeed + p.y * 4.0) * 0.14 * loose; p.z += cos(uTime * 1.1 + uSeed * 2.0 + p.y * 3.0) * 0.14 * loose;
        vY = position.y; vec4 mv = modelViewMatrix * vec4(p, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv; }`;
    const frag = `uniform vec3 uColor; uniform float uTime; uniform float uSeed; uniform float uGain; varying vec3 vN; varying vec3 vV; varying float vY;
      void main(){ float f = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 2.2);
        float fade = smoothstep(-0.5, 0.15, vY) * smoothstep(1.02, 0.7, vY);
        float flick = 0.7 + 0.3 * sin(uTime * 2.3 + uSeed * 5.0 + vY * 9.0);
        gl_FragColor = vec4(uColor * (0.05 + f * 0.85) * fade * flick * uGain, 1.0); }`;
    for (let i = 0; i < n; i++) {
      const g = group();
      const uniforms = { uTime: { value: 0 }, uSeed: { value: i * 1.7 }, uGain: { value: 1 }, uColor: { value: new THREE.Color(0x9fc0ff) } };
      const m = new THREE.ShaderMaterial({ uniforms, vertexShader: vert, fragmentShader: frag, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
      const pts = [[0, 1.02], [0.1, 0.98], [0.15, 0.88], [0.13, 0.74], [0.2, 0.58], [0.24, 0.3], [0.2, 0.0], [0.12, -0.25], [0.04, -0.45], [0, -0.5]];
      const body = new THREE.Mesh(new THREE.LatheGeometry(pts.map(([r, h]) => new THREE.Vector2(r, h)), 24), m);
      body.userData.noShadowCast = true;
      g.add(body);
      // two cold pin-points where eyes would be
      for (const side of [-1, 1]) {
        const e = new THREE.Mesh(new THREE.SphereGeometry(0.012, 6, 4), new THREE.MeshBasicMaterial({ color: 0xe8f4ff, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false }));
        e.position.set(0.045 * side, 0.9, 0.12);
        g.add(e);
      }
      g.scale.setScalar(1.25 + (i % 3) * 0.2);
      root.add(g);
      wisps.push({ g, uniforms, phase: (i / n) * Math.PI * 2, r: 2.2 + (i % 3) * 0.7, h: 1.0 + (i % 2) * 0.4 });
    }
    root.userData.height = 2;
    root.userData.update = function (t) {
      for (const w of wisps) {
        const a = t * 0.12 + w.phase;
        w.g.position.set(Math.cos(a) * w.r, w.h + Math.sin(t * 0.45 + w.phase) * 0.12, Math.sin(a) * w.r - 1);
        w.g.rotation.y = -a + Math.PI / 2;
        w.uniforms.uTime.value = t;
        w.uniforms.uGain.value = 0.75 + Math.sin(t * 0.5 + w.phase) * 0.25;
      }
    };
    return root;
  }

  // =====================================================================================
  // SONGBIRD: small, bright, restless.
  // =====================================================================================
  function songbird() {
    const THREE = T();
    const root = group(0, 2.6, 0);
    root.userData.kind = 'songbird';
    const bird = group();
    root.add(bird);
    const plume = mat(0x3e7fc2);
    const breast = mat(0xe8a33a);
    const body = mesh(new THREE.IcosahedronGeometry(0.07, 2), plume);
    body.scale.set(0.9, 0.9, 1.3);
    bird.add(body);
    const chest = mesh(new THREE.IcosahedronGeometry(0.055, 2), breast, 0, -0.02, 0.04);
    bird.add(chest);
    const head = group(0, 0.07, 0.07);
    bird.add(head);
    head.add(mesh(new THREE.IcosahedronGeometry(0.045, 2), plume));
    head.add(mesh(new THREE.ConeGeometry(0.014, 0.05, 10), mat(0xe0c040), 0, -0.005, 0.06).rotateX(Math.PI / 2));
    for (const side of [-1, 1]) head.add(mesh(new THREE.IcosahedronGeometry(0.009, 1), mat(0x050505), 0.03 * side, 0.012, 0.03));
    // Fanned tail: three tapering feathers.
    const feather = (len, wid) => {
      const s = new THREE.Shape();
      s.moveTo(0, 0);
      s.quadraticCurveTo(wid, len * 0.4, wid * 0.6, len);
      s.lineTo(-wid * 0.6, len);
      s.quadraticCurveTo(-wid, len * 0.4, 0, 0);
      return new THREE.ShapeGeometry(s);
    };
    const darkPlume = mat(0x2c5d92, { double: true });
    const tail = group(0, 0.02, -0.08);
    tail.rotation.x = -Math.PI / 2 + 0.35; // fanned flat, pointing back and a little up
    for (let k = -1; k <= 1; k++) {
      const f = mesh(feather(0.12, 0.025), darkPlume);
      f.rotation.z = k * 0.25;
      tail.add(f);
    }
    bird.add(tail);
    // Folded wings: layered teardrop feathers along each flank.
    const wings = [];
    for (const side of [-1, 1]) {
      const w = group(0.055 * side, 0.03, 0.03);
      for (let k = 0; k < 3; k++) {
        // Build each feather in the bird's side plane: lying flat against the flank, tip sweeping back and down.
        const geo = feather(0.13 - k * 0.02, 0.03);
        geo.rotateY(Math.PI / 2);
        geo.rotateX(-(Math.PI / 2 + 0.3 + k * 0.08));
        const f = mesh(geo, k ? darkPlume : mat(0x3e7fc2, { double: true }));
        f.position.set(0.006 * k * side, 0.012 - 0.012 * k, -0.005 * k);
        w.add(f);
      }
      bird.add(w);
      wings.push({ w, side });
    }
    for (const side of [-1, 1]) bird.add(mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.06, 10), mat(0x8a6a3a), 0.025 * side, -0.08, 0));
    // the branch it sits on
    const branch = mesh(new THREE.CylinderGeometry(0.025, 0.035, 1.2, 10), mat(0x4e3624), 0, -0.11, 0);
    branch.rotation.z = Math.PI / 2;
    root.add(branch);
    let hopAt = 1;
    root.userData.height = 3;
    root.userData.update = function (t) {
      // Pecks, head-tilts, hops along the branch, occasional wing flick.
      head.rotation.x = Math.sin(t * 9) > 0.92 ? 0.5 : 0;
      head.rotation.y = Math.sin(t * 1.7) * 0.6;
      if (t > hopAt) hopAt = t + 1.5 + Math.abs(Math.sin(t * 5.3)) * 2;
      const hopPhase = Math.max(0, 1 - (hopAt - t) * 4);
      bird.position.y = Math.sin(hopPhase * Math.PI) * 0.06;
      bird.position.x = Math.sin(Math.floor(t / 2) * 1.7) * 0.35;
      const flick = Math.sin(t * 30) * (hopPhase > 0 ? 0.8 : 0);
      wings.forEach((w) => (w.w.rotation.z = flick * w.side));
    };
    return root;
  }

  // =====================================================================================
  // GRUE: never seen. Only two eyes, drifting in the dark, waiting.
  // =====================================================================================
  // In the dark you only ever see the eyes. When it strikes, it rushes the camera, the jaws
  // unhinge to show rings of needle teeth, and the view floods red (the UI then cuts to black).
  function grueEyes() {
    const THREE = T();
    const root = group();
    root.userData.kind = 'grue';
    const beast = group(); // everything that moves together: eyes + head
    root.add(beast);
    const eyeM = mat(0x9dff6a, { e: 0x6aff3a, ei: 2.4, op: 1 });
    const eyes = group(0, 0.16, 0.05);
    beast.add(eyes);
    for (const side of [-1, 1]) {
      const e = mesh(new THREE.SphereGeometry(0.035, 10, 8), eyeM, 0.1 * side, 0, 0);
      e.scale.set(1.7, 0.75, 1);
      e.rotation.z = -0.25 * side; // angled, hungry
      eyes.add(e);
      eyes.add(mesh(new THREE.BoxGeometry(0.008, 0.055, 0.01), mat(0x000000), 0.1 * side, 0, 0.034));
    }

    // The head, hidden until the strike: a black mass with a maw that splits open.
    const head = group(0, 0, 0);
    head.visible = false;
    beast.add(head);
    const hide = mat(0x07060a, { r: 1 });
    const gum = mat(0x3a0710, { e: 0x2a0005, ei: 0.6 });
    const throat = mat(0x8a0a12, { e: 0xff1020, ei: 1.4 });
    const tooth = mat(0xe8e0c8, { r: 0.4, e: 0x2a2018, ei: 0.4 });
    const skull = mesh(new THREE.IcosahedronGeometry(0.5, 2), hide, 0, 0.12, -0.35);
    skull.scale.set(1.25, 0.8, 1.1);
    head.add(skull);
    // glowing throat deep inside
    const maw = mesh(new THREE.SphereGeometry(0.28, 12, 10), throat, 0, 0, -0.15);
    maw.scale.set(1.2, 0.7, 0.6);
    head.add(maw);
    const jaws = [];
    for (const dir of [1, -1]) {
      // dir 1 = upper jaw, -1 = lower jaw; each hinged at the back of the head
      const hinge = group(0, 0.0, -0.3);
      head.add(hinge);
      const shellGeo = new THREE.SphereGeometry(0.45, 14, 8, 0, Math.PI * 2, dir > 0 ? 0 : Math.PI / 2, Math.PI / 2);
      const shell = mesh(shellGeo, hide, 0, 0, 0.3);
      shell.scale.set(1.1, 0.55, 1.1);
      hinge.add(shell);
      const gums = mesh(new THREE.TorusGeometry(0.36, 0.045, 5, 24), gum, 0, -0.01 * dir, 0.3);
      gums.rotation.x = Math.PI / 2;
      gums.scale.set(1.1, 1.1, 1);
      hinge.add(gums);
      // two rings of needle teeth, inner ring shorter, pointing across the gap
      for (const [ring, n, len] of [[0.37, 22, 0.17], [0.28, 16, 0.11]]) {
        for (let i = 0; i < n; i++) {
          const a = (i / n) * Math.PI * 2;
          const tt = mesh(new THREE.ConeGeometry(0.018, len * (0.75 + ((i * 7) % 5) * 0.08), 4), tooth, Math.cos(a) * ring * 1.1, -dir * len * 0.45, 0.3 + Math.sin(a) * ring * 1.1);
          tt.rotation.x = dir > 0 ? Math.PI : 0;
          tt.rotation.z = Math.cos(a) * 0.25 * dir;
          hinge.add(tt);
        }
      }
      jaws.push({ hinge, dir });
    }

    // The dark room is drawn with dense black fog; the grue must cut through it.
    root.traverse((c) => { if (c.material) c.material.fog = false; });

    let attackStart = -1;
    let clock = 0;
    let placed = false;
    root.userData.attack = function () { attackStart = clock; };
    root.userData.attackDuration = 1.3;
    root.userData.update = function (t, ctx) {
      clock = t;
      const cam = ctx && ctx.camera;
      if (attackStart < 0) {
        // Watching: hanging in the black a few meters off, drifting, blinking.
        const a = t * 0.12;
        if (cam) {
          const p = cam.getWorldPosition(new THREE.Vector3());
          const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(cam.getWorldQuaternion(new THREE.Quaternion()));
          fwd.y = 0;
          fwd.normalize();
          const side = new THREE.Vector3(-fwd.z, 0, fwd.x);
          // Always somewhere you can see it: just ahead of wherever you look, sliding lazily side to side.
          const spot = p.clone().add(fwd.multiplyScalar(3.2)).add(side.multiplyScalar(Math.sin(a) * 0.9));
          spot.y = p.y - 0.1 + Math.sin(t * 0.6) * 0.06;
          if (!placed) {
            beast.position.copy(spot);
            placed = true;
          } else beast.position.lerp(spot, 0.04);
          beast.lookAt(p);
        }
        eyes.scale.y = Math.sin(t * 2.1) > 0.97 ? 0.08 : 1;
        head.visible = false;
        return;
      }
      // The strike.
      const k = Math.min(1, (t - attackStart) / root.userData.attackDuration);
      head.visible = k > 0.25;
      eyes.scale.y = 1;
      if (cam) {
        const p = cam.getWorldPosition(new THREE.Vector3());
        const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(cam.getWorldQuaternion(new THREE.Quaternion()));
        const from = p.clone().add(fwd.clone().multiplyScalar(3.4));
        const to = p.clone().add(fwd.clone().multiplyScalar(0.55));
        const ease = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
        beast.position.lerpVectors(from, to, ease);
        beast.position.y = p.y - 0.15 * ease;
        beast.lookAt(p);
      }
      const open = Math.max(0, Math.min(1, (k - 0.3) / 0.45));
      for (const j of jaws) j.hinge.rotation.x = -j.dir * open * 0.85;
      maw.material.emissiveIntensity = 1.4 + open * 2.5;
      head.scale.setScalar(0.7 + open * 0.5);
    };
    return root;
  }

  // The thief: no face, no detail, just a tall black shape with two pale eyes and the glint
  // of a blade. Built from the hooded figure, stretched gaunt and painted out to a silhouette.
  function thiefShadow() {
    const THREE = T();
    const root = thief();
    const black = new THREE.MeshBasicMaterial({ color: 0x020203 });
    const glint = new THREE.MeshStandardMaterial({ color: 0xcfd8e0, metalness: 1, roughness: 0.15 });
    root.traverse((o) => {
      if (!o.isMesh) return;
      const m = o.material;
      const glows = m && m.emissive && (m.emissive.r + m.emissive.g + m.emissive.b) > 0.5;
      let p = o, isBlade = false;
      while (p) { if (p.userData && p.userData.kind === 'stiletto') isBlade = true; p = p.parent; }
      if (glows) return; // the eyes stay lit
      o.material = isBlade ? glint : black;
    });
    root.scale.set(0.95, 1.18, 0.95);
    root.userData.height = 2.2;
    return root;
  }

  POV.characters = {
    troll,
    thief: thiefShadow,
    thiefFigure: thief,
    cyclops,
    bat,
    spirits,
    songbird,
    grueEyes,
    axe,
    stiletto,
    lootSack,
  };
  POV.charHelpers = { mat, mesh, group, segment, lathe, jitterGeo, rand, track, wobble };
})(globalThis);
