// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Sachin Shankar. Part of POVork; see LICENSE and NOTICE.
//
// The three villains, as silhouettes. Each is built on the scanned, rigged body the adventurer
// uses (js/view/human.js), cloned and reshaped by scaling bones, painted out to black with a
// thin rim of light, and dressed with silhouette pieces: tusks, a great axe, a ribbon cloak,
// one searchlight eye. Shape and motion do the work; nothing is shown in detail.
//
// Visual only: states come from the game's own messages (see flags() in js/view/ui.js).
(function (G) {
  'use strict';
  const POV = (G.POV = G.POV || {});
  const T = () => G.THREE;
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const ease = (k) => k * k * (3 - 2 * k);

  const V = {
    thiefLegs: true, // the thief creeps on two legs (true) or floats legless (false)
    seen: {}, // villains already revealed in this room (so the entrance plays once)
    fx: { fightUntil: 0, staggerUntil: {}, smoke: null },
    lastPos: {},
    enterRoom() { V.seen = {}; },
  };

  // ---- shared kit --------------------------------------------------------------------------
  // A flat black body that ignores the room's lights (but still casts shadows), with a thin rim on
  // its upper edges so the outline reads against dark walls.
  function silhouette(rimColor, rimK) {
    const THREE = T();
    const m = new THREE.MeshStandardMaterial({ color: 0x030304, roughness: 1, metalness: 0, side: THREE.DoubleSide });
    const k = { value: rimK };
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uRim = { value: new THREE.Color(rimColor) };
      sh.uniforms.uRimK = k;
      sh.fragmentShader = 'uniform vec3 uRim; uniform float uRimK;\n' + sh.fragmentShader.replace(
        '#include <dithering_fragment>',
        `#include <dithering_fragment>
        vec3 rimN = normalize(vNormal) * (gl_FrontFacing ? 1.0 : -1.0);
        float rimF = pow(1.0 - clamp(abs(dot(rimN, normalize(vViewPosition))), 0.0, 1.0), 3.6);
        // lit from above and behind: only upward-facing edges catch it, so seams between shapes stay dark
        // unlit: the lantern must not pick the body out of the dark, only its edge
        gl_FragColor.rgb = vec3(0.004, 0.004, 0.005) + uRim * rimF * uRimK * smoothstep(-0.05, 0.55, rimN.y);`
      );
    };
    m.customProgramCacheKey = () => 'villain-silhouette';
    m.envMapIntensity = 0;
    m.userData.envBase = 0;
    m.userData.rimK = k;
    return m;
  }

  // Tattered cloth: strips that hang from their top edge and never stop moving.
  let ribbonMaterial = null;
  function ribbonMat() {
    if (ribbonMaterial) return ribbonMaterial;
    const THREE = T();
    const m = new THREE.MeshBasicMaterial({ color: 0x030304, side: THREE.DoubleSide });
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uTime = POV.wind;
      sh.vertexShader = 'uniform float uTime;\n' + sh.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        float hang = 1.0 - uv.y;
        float ph = modelMatrix[3][0] * 2.3 + modelMatrix[3][2] * 1.7 + modelMatrix[3][1] * 3.1 + position.x * 9.0;
        transformed.z += sin(uTime * 2.4 + ph + hang * 4.0) * 0.17 * hang * hang;
        transformed.x += cos(uTime * 1.7 + ph * 1.3 + hang * 3.0) * 0.07 * hang * hang;`
      );
    };
    m.customProgramCacheKey = () => 'villain-ribbon';
    ribbonMaterial = m;
    return m;
  }
  function ribbon(w, len, seed) {
    const THREE = T();
    const g = new THREE.PlaneGeometry(w, len, 2, 9);
    g.translate(0, -len / 2, 0);
    const r = POV.charHelpers.rand(seed);
    const pos = g.attributes.position;
    const cut = 0.75 + r() * 0.25; // ragged lengths
    for (let i = 0; i < pos.count; i++) {
      const t = -pos.getY(i) / len;
      pos.setX(i, pos.getX(i) * (1 - 0.6 * t) + Math.sin(t * 9 + seed) * 0.012);
      pos.setY(i, pos.getY(i) * cut);
    }
    const m = new THREE.Mesh(g, ribbonMat());
    m.userData.noShadowCast = true;
    return m;
  }
  // A fan of ribbons around an arc (angles in radians, 0 = forward, PI = behind).
  function ribbons(n, radius, from, to, w, len, seed) {
    const g = new (T().Group)();
    for (let i = 0; i < n; i++) {
      const a = from + ((i + 0.5) / n) * (to - from);
      const rb = ribbon(w, len * (0.85 + ((i * 7) % 5) * 0.06), seed + i * 3);
      rb.position.set(Math.sin(a) * radius, 0, Math.cos(a) * radius);
      rb.rotation.y = a;
      g.add(rb);
    }
    return g;
  }

  let glowTex = null;
  function glowTexture() {
    if (glowTex) return glowTex;
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d');
    const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    grd.addColorStop(0, 'rgba(255,255,255,1)');
    grd.addColorStop(0.25, 'rgba(255,255,255,0.5)');
    grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, 128, 128);
    glowTex = new (T().CanvasTexture)(c);
    return glowTex;
  }
  function glow(color, size, opacity) {
    const THREE = T();
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    s.scale.set(size, size, 1);
    return s;
  }
  function eye(color, r, squash = 0.6, halo = 9) {
    const THREE = T();
    const g = new THREE.Group();
    const core = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 8), new THREE.MeshBasicMaterial({ color, fog: false, toneMapped: false }));
    core.scale.set(1.5, squash, 0.6);
    g.add(core);
    if (halo > 0) g.add(glow(color, r * halo, 0.55)); // no halo: a hard slit that stays a slit in Ink
    g.userData.core = core;
    return g;
  }
  const flat = () => new (T().MeshBasicMaterial)({ color: 0x030304 });

  // Black smoke rising where a villain stood: the game's "cloud of sinister black fog".
  // Billboards, not points: browsers cap how large a point can be drawn.
  function smokeBurst(at, height) {
    const THREE = T();
    const g = new THREE.Group();
    const puffs = [];
    for (let i = 0; i < 46; i++) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: 0x050506, transparent: true, opacity: 0, depthWrite: false, fog: false }));
      const a = Math.random() * Math.PI * 2, r = Math.random() * 0.45;
      sp.position.set(at.x + Math.cos(a) * r, Math.random() * height, at.z + Math.sin(a) * r);
      puffs.push({ sp, vx: Math.cos(a) * (0.1 + Math.random() * 0.3), vy: 0.25 + Math.random() * 0.6, vz: Math.sin(a) * (0.1 + Math.random() * 0.3), size: 0.7 + Math.random() * 0.7, delay: Math.random() * 0.5 });
      g.add(sp);
    }
    let t0 = -1, last = 0;
    g.userData.update = (t) => {
      if (t0 < 0) { t0 = t; last = t; }
      const age = t - t0, dt = Math.min(0.1, t - last);
      last = t;
      for (const p of puffs) {
        const k = age - p.delay * 0.4;
        p.sp.position.x += p.vx * dt;
        p.sp.position.y += p.vy * dt;
        p.sp.position.z += p.vz * dt;
        const s = p.size * (1 + Math.max(0, k) * 0.7);
        p.sp.scale.set(s, s, 1);
        p.sp.material.opacity = 0.9 * clamp(k * 6 + 1) * clamp(1 - (age - 1.2) / 3.2);
      }
      g.visible = age < 4.6;
    };
    return g;
  }

  // Head turn toward the player, in the villain's own frame.
  function lookAtPlayer(rig, ctx, maxYaw, heightBias = 0) {
    if (!ctx || !ctx.camera) return { yaw: 0, pitch: 0 };
    const THREE = T();
    const cam = rig.root.worldToLocal(ctx.camera.getWorldPosition(new THREE.Vector3()));
    const head = rig.local('Head');
    const dx = cam.x - head.x, dy = cam.y - head.y + heightBias, dz = cam.z - head.z;
    return { yaw: clamp(Math.atan2(dx, dz), -maxYaw, maxYaw), pitch: clamp(-Math.atan2(dy, Math.hypot(dx, dz)), -0.5, 0.7) };
  }

  // Long props (axe, club). The prop's own origin is the grip and its far end lies along local -y.
  // plant: the far end rests on the floor at a spot beside the hand ([left, forward] in the villain's frame).
  function plant(obj, rig, boneName, reach, left, forward) {
    const THREE = T();
    const h = rig.local(boneName);
    const floor = new THREE.Vector3(h.x + left * rig.side, -rig.root.position.y + 0.1, h.z + forward);
    const dir = floor.clone().sub(h).normalize();
    obj.position.copy(floor).addScaledVector(dir, -reach);
    obj.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), dir);
  }
  // along: the far end continues the line of the forearm (raised to strike, or a blade in the fist).
  function along(obj, rig, key, axisY = -1, tilt = 0) {
    const THREE = T();
    const h = rig.local(key + '_Hand');
    const dir = h.clone().sub(rig.local(key + '_Forearm')).normalize();
    obj.position.copy(h);
    obj.quaternion.setFromUnitVectors(new THREE.Vector3(0, axisY, 0), dir);
    if (tilt) obj.rotateX(tilt);
  }
  // A cone of light in dusty air: narrow at the source, fading with distance. Runs along local +z.
  function beamCone(length, radius, color, strength) {
    const THREE = T();
    const geo = new THREE.CylinderGeometry(radius, 0.05, length, 24, 1, true);
    geo.rotateX(Math.PI / 2);
    geo.translate(0, 0, length / 2);
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
      uniforms: { uColor: { value: new THREE.Color(color) }, uStrength: { value: strength }, uTime: POV.wind },
      vertexShader: 'varying vec2 vUv; varying vec3 vN; varying vec3 vV; void main(){ vUv=uv; vec4 mv=modelViewMatrix*vec4(position,1.0); vN=normalize(normalMatrix*normal); vV=normalize(-mv.xyz); gl_Position=projectionMatrix*mv; }',
      fragmentShader: 'uniform vec3 uColor; uniform float uStrength; uniform float uTime; varying vec2 vUv; varying vec3 vN; varying vec3 vV; void main(){ float edge=pow(abs(dot(vN,vV)),1.4); float fade=smoothstep(0.0,0.08,vUv.y)*pow(1.0-vUv.y,1.6); float shimmer=0.86+0.14*sin(uTime*0.9+vUv.x*18.0+vUv.y*7.0); gl_FragColor=vec4(uColor*uStrength*edge*fade*shimmer,1.0); }',
    });
    const m = new THREE.Mesh(geo, mat);
    m.userData.noShadowCast = true;
    m.userData.noAO = true;
    m.frustumCulled = false;
    return m;
  }

  // ---- building blocks: every shape is black, so shapes can overlap freely and read as one body ----
  // Sizes are for an ordinary person; rig.follow scales them with the bone they ride on.
  function blob(mat, rx, ry, rz, seed = 1, lump = 0.09) {
    const THREE = T();
    const g = new THREE.SphereGeometry(1, 20, 14);
    const p = g.attributes.position, v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      const n = Math.sin(v.x * 3.1 + seed) * Math.sin(v.y * 3.7 + seed * 1.7) * Math.sin(v.z * 2.9 + seed * 2.3)
        + 0.5 * Math.sin(v.x * 7.3 + seed * 3.1) * Math.sin(v.y * 6.1 + seed) * Math.sin(v.z * 6.7 + seed * 0.7);
      v.multiplyScalar(1 + lump * n);
      p.setXYZ(i, v.x, v.y, v.z);
    }
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, mat);
    m.scale.set(rx, ry, rz);
    m.castShadow = true;
    return m;
  }
  function cone(mat, r, h, seg = 6) {
    const THREE = T();
    const g = new THREE.ConeGeometry(r, h, seg);
    g.translate(0, h / 2, 0); // base at the origin, point along +y
    const m = new THREE.Mesh(g, mat);
    m.castShadow = true;
    return m;
  }
  // Point a cone (or anything built along +y) in a direction given as [left, up, forward].
  function point(m, dir) {
    const THREE = T();
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(dir[0], dir[1], dir[2]).normalize());
    return m;
  }
  // A group that rides on a bone; add(x, y, z, mesh) places pieces in the body's own frame.
  function mass(rig, boneName, offset, o) {
    const g = new (T().Group)();
    rig.follow(g, boneName, offset || [0, 0, 0], o);
    g.put = (m, x = 0, y = 0, z = 0) => { m.position.set(x * rig.side, y, z); g.add(m); return m; };
    return g;
  }
  // Thicken a limb: a muscle from one joint to the next, swelling toward the first joint and lumpy,
  // rounded at both ends.
  function limb(rig, mat, a, b, r1, r2, bulge = 0.3, seed = 1) {
    const THREE = T();
    const pa = rig.local(a), d = rig.local(b).sub(pa), len = d.length(), u = rig.unit(a);
    const g = new THREE.Group();
    const geo = new THREE.CylinderGeometry(1, 1, len, 12, 8, true);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const s = Math.max(0, Math.min(1, 0.5 - p.getY(i) / len)); // 0 at the first joint, 1 at the second
      const ang = Math.atan2(p.getZ(i), p.getX(i));
      const r = (r1 + (r2 - r1) * s) * u * (1 + bulge * Math.sin(Math.PI * Math.pow(s, 0.65)) + 0.09 * Math.sin(ang * 3 + seed + s * 5) * Math.sin(s * 9 + seed * 2));
      p.setX(i, Math.cos(ang) * r);
      p.setZ(i, Math.sin(ang) * r);
    }
    geo.computeVertexNormals();
    const cyl = new THREE.Mesh(geo, mat);
    cyl.position.copy(d).multiplyScalar(0.5);
    cyl.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().multiplyScalar(-1).normalize());
    const s1 = new THREE.Mesh(new THREE.SphereGeometry(r1 * u * 1.02, 12, 8), mat);
    const s2 = new THREE.Mesh(new THREE.SphereGeometry(r2 * u * 1.02, 12, 8), mat);
    s2.position.copy(d);
    g.add(cyl, s1, s2);
    g.traverse((o) => { o.castShadow = true; });
    rig.follow(g, a, [0, 0, 0], { raw: true });
    return g;
  }
  // Fur: a ragged fringe of spikes fanned around a direction, to break up a smooth outline.
  function tuft(mat, n, r, h, dir, spread, seed) {
    const g = new (T().Group)();
    const rnd = POV.charHelpers.rand(seed);
    for (let i = 0; i < n; i++) {
      const c = cone(mat, r * (0.7 + rnd() * 0.6), h * (0.55 + rnd() * 0.9), 4);
      point(c, [dir[0] + (rnd() - 0.5) * spread, dir[1] + (rnd() - 0.5) * spread, dir[2] + (rnd() - 0.5) * spread]);
      c.position.set((rnd() - 0.5) * r * 5, (rnd() - 0.5) * r * 4, (rnd() - 0.5) * r * 5);
      g.add(c);
    }
    return g;
  }
  // Keep the feet (or the seat) on the floor whatever the legs are doing.
  function ground(rig, p, sitting = 0) {
    const toes = Math.min(rig.local('L_Toe0').y, rig.local('R_Toe0').y) - p.toe0;
    const seat = rig.local('Pelvis').y - 0.2 * p.u;
    const want = -(sitting > 0.5 ? Math.min(toes, seat) : toes);
    rig.root.position.y += (want - rig.root.position.y) * 0.3;
  }

  // ---- the frame every villain shares -------------------------------------------------------
  function make(name, cfg) {
    const THREE = T();
    const root = new THREE.Group();
    root.userData.kind = name;
    root.userData.height = cfg.height + 0.25;
    const body = new THREE.Group();
    root.add(body);
    const mat = silhouette(cfg.rim, 0);
    // a soft backlight so the outline never merges with the room
    const halo = glow(cfg.halo, cfg.height * 1.7, 0.0);
    halo.position.set(0, cfg.height * 0.6, -1.2);
    root.add(halo);
    const firstSight = !V.seen[name];
    V.seen[name] = true;
    let rig = null, fallback = null, parts = null, t0 = -1;
    POV.human.load('adventurer', cfg.height, { shape: cfg.shape }).then((r) => {
      rig = r;
      r.scene.traverse((o) => { if (o.isMesh) o.material = mat; });
      for (const k of cfg.hide || []) if (r.parts[k]) r.parts[k].visible = false;
      body.add(r.root);
      parts = cfg.dress(r, mat);
      parts.toe0 = Math.min(r.local('L_Toe0').y, r.local('R_Toe0').y);
      parts.u = r.unit('Pelvis');
    }).catch((e) => {
      console.warn('villain model failed, using the simple figure', e);
      fallback = cfg.fallback();
      root.add(fallback);
    });
    root.userData.update = (t, ctx) => {
      if (fallback) return fallback.userData.update && fallback.userData.update(t, ctx);
      if (!rig) return;
      if (t0 < 0) t0 = t;
      const age = t - t0;
      // the entrance: eyes first, then the shape comes forward out of the dark
      const k = firstSight ? ease(clamp((age - 0.7) / 2.0)) : 1;
      const shown = !firstSight || age > 0.7;
      mat.visible = shown;
      body.position.z = -1.7 * (1 - k);
      mat.userData.rimK.value = cfg.rimK * k;
      halo.material.opacity = cfg.haloK * k;
      const st = Object.assign({}, (ctx && ctx.state) || {});
      st.fighting = st.fighting || performance.now() < V.fx.fightUntil;
      st.staggered = st.staggered || performance.now() < (V.fx.staggerUntil[name] || 0);
      st.shown = shown;
      for (const p of parts.dark || []) p.visible = shown;
      cfg.animate(rig, t, ctx, parts, st, age);
      // scanned props load a moment later: paint them into the silhouette too
      for (const p of parts.paint || []) {
        if (!p.userData.painted && p.children.length) {
          p.traverse((o) => { if (o.isMesh) { o.material = mat; o.castShadow = true; } });
          p.userData.painted = true;
        }
      }
      rig.update();
      root.updateMatrixWorld(true);
      V.lastPos[name] = { p: root.getWorldPosition(new THREE.Vector3()), h: cfg.height };
    };
    return root;
  }

  // ---- troll: the brute -------------------------------------------------------------------------
  // Built like a silverback: a mountain of back and shoulder, arms to the floor, a small tusked head
  // carried low and forward, short bowed legs.
  function troll() {
    const THREE = T();
    return make('troll', {
      height: 2.3, rim: 0xff7a3a, rimK: 0.5, halo: 0x7a2a10, haloK: 0.3,
      hide: ['head'],
      shape: { Spine: 0.86, Spine1: 1.26, Spine2: 1.2, Head: 0.95, L_Hand: 1.25, R_Hand: 1.25 },
      fallback: POV.characters.trollFigure,
      dress(rig, mat) {
        const dark = [], paint = [];
        // the head: low skull, heavy brow, an underbite with two tusks, long ragged ears
        const head = mass(rig, 'Head');
        head.put(blob(mat, 0.105, 0.1, 0.125, 3), 0, 0.07, 0.02);
        head.put(blob(mat, 0.085, 0.04, 0.05, 5, 0.05), 0, 0.118, 0.09); // brow
        head.put(blob(mat, 0.105, 0.075, 0.105, 7), 0, -0.005, 0.085); // jaw
        head.put(blob(mat, 0.03, 0.036, 0.04, 9), 0, 0.04, 0.145); // nose
        for (const s of [-1, 1]) {
          point(head.put(cone(mat, 0.024, 0.17, 6), 0.075 * s, 0.01, 0.15), [0.3 * s, 1, 0.12]); // tusk
          point(head.put(cone(mat, 0.05, 0.3, 4), 0.085 * s, 0.08, -0.01), [1.0 * s, 0.5, -0.45]).scale.z = 0.35; // ear
          point(head.put(cone(mat, 0.03, 0.15, 4), 0.1 * s, 0.045, -0.02), [1.0 * s, 0.0, -0.6]).scale.z = 0.35; // torn lobe
        }
        head.add(tuft(mat, 8, 0.016, 0.1, [0, 1, -0.5], 1.2, 23)).position.set(0, 0.16, -0.03); // a ragged crest
        // neck and back: the hump rides higher than the head
        mass(rig, 'Neck').put(blob(mat, 0.15, 0.12, 0.14, 11), 0, 0.0, -0.03);
        const back = mass(rig, 'Spine2');
        back.put(blob(mat, 0.27, 0.21, 0.21, 13), 0, 0.13, -0.09);
        back.put(blob(mat, 0.24, 0.2, 0.17, 15), 0, 0.0, 0.03); // chest
        mass(rig, 'Spine1').put(blob(mat, 0.2, 0.19, 0.18, 17), 0, -0.03, 0.04); // gut
        // a spiky mane from the crown down the spine, and fur on the shoulders
        const mane = mass(rig, 'Spine2');
        for (let i = 0; i < 7; i++) mane.add(tuft(mat, 7, 0.016, 0.1, [0, 0.9, -1], 1.3, 70 + i)).position.set(0, 0.32 - i * 0.085, -0.25 - Math.sin(i * 0.5) * 0.04 + i * 0.012);
        for (const [key, s] of [['L', 1], ['R', -1]]) {
          const sh = mass(rig, key + '_UpperArm');
          sh.put(blob(mat, 0.12, 0.11, 0.12, 19 + s), 0.015 * s, 0.02, -0.01);
          sh.add(tuft(mat, 10, 0.016, 0.11, [0.5 * s, 1, -0.3], 1.2, 40 + s));
          limb(rig, mat, key + '_UpperArm', key + '_Forearm', 0.062, 0.05, 0.35, 3 + s);
          limb(rig, mat, key + '_Forearm', key + '_Hand', 0.06, 0.042, 0.5, 5 + s); // forearms like fence posts
          limb(rig, mat, key + '_Hand', key + '_Finger21', 0.05, 0.046, 0.15, 7 + s); // fists
          const elbow = mass(rig, key + '_Forearm');
          elbow.add(tuft(mat, 9, 0.014, 0.11, [0.6 * s, -0.3, -1], 1.1, 50 + s));
          limb(rig, mat, key + '_Thigh', key + '_Calf', 0.1, 0.07, 0.3, 9 + s);
          limb(rig, mat, key + '_Calf', key + '_Foot', 0.07, 0.05, 0.45, 11 + s);
          limb(rig, mat, key + '_Foot', key + '_Toe0', 0.055, 0.06, 0.1, 13 + s);
          mass(rig, key + '_Calf').add(tuft(mat, 7, 0.014, 0.1, [0.3 * s, -0.6, -1], 1.0, 55 + s));
        }
        // tattered loincloth
        const cloth = ribbons(10, 0.2, 0, Math.PI * 2, 0.17, 0.5, 5);
        rig.follow(cloth, 'Pelvis', [0, 0.08, 0], { upright: true });
        // two embers for eyes, deep under the brow
        const eyes = mass(rig, 'Head');
        for (const s of [-1, 1]) eyes.put(eye(0xff9a3a, 0.02, 0.5, 7), 0.058 * s, 0.072, 0.17);
        // the great axe
        const axe = new THREE.Group();
        const blade = POV.arms.axeRaw({ length: 1.0 }); // the same double-bitted axe he drops when he dies
        blade.scale.setScalar(1.55);
        blade.rotation.x = Math.PI;
        blade.position.y = 0.5; // grip at the origin, blades at the far end
        axe.add(blade);
        rig.root.add(axe);
        paint.push(blade);
        dark.push(axe, cloth);
        return { dark, paint, eyes, axe, cloth };
      },
      animate(rig, t, ctx, p, st) {
        const br = Math.sin(t * 1.5), shift = Math.sin(t * 0.75);
        p.axe.visible = st.shown && !st.disarmed && !st.unconscious;
        p.eyes.scale.y = st.unconscious ? 0.06 : Math.sin(t * 1.9) > 0.985 ? 0.1 : 1;
        const out = (p.out = (p.out || 0) + ((st.unconscious ? 1 : 0) - (p.out || 0)) * 0.06);
        const low = st.staggered ? 0.3 : 0;
        // the back curls forward under its own weight; knocked out, he folds over his knees
        rig.pose('Spine', rig.rx(0.2 + low * 0.5 + out * 0.6));
        rig.pose('Spine1', rig.rx(0.22 + br * 0.03 + low * 0.4 + out * 0.4));
        rig.pose('Spine2', rig.rx(0.2 + br * 0.035 + out * 0.2));
        const look = lookAtPlayer(rig, ctx, 0.6);
        rig.poseWorld('Neck', rig.rx(0.5 + out * 0.6));
        rig.poseWorld('Head', rig.ry(look.yaw * (1 - out)).multiply(rig.rx(0.12 + look.pitch * 0.4 + (st.fighting ? 0.18 : 0) + out * 1.0)));
        // bowed legs, bent, weight rolling from foot to foot
        const bend = 0.42 + low * 0.5 + out * 0.9;
        for (const [key, s] of [['L', 1], ['R', -1]]) {
          const lift = Math.max(0, shift * s) * 0.06;
          rig.poseWorld(key + '_Thigh', rig.rz(0.24 * s * rig.side).multiply(rig.rx(-bend - lift)));
          rig.poseWorld(key + '_Calf', rig.rx(0.35 + out * 0.9));
          rig.poseWorld(key + '_Foot', rig.ry(0.3 * s));
        }
        rig.root.rotation.z = shift * 0.03 * (1 - out);
        ground(rig, p, out);
        // free hand hangs to the floor, knuckles down
        rig.aim('L', Math.sin(t * 0.8) * 0.05 * (1 - out), [0.42, -1, 0.3 + out * 0.4], [0.16, -1, 0.34 + out * 0.5]);
        if (st.fighting && !st.disarmed && !st.unconscious) {
          const chop = Math.sin(t * 5.5);
          rig.aim('R', chop * 0.35, [0.5, 0.35, 0.35], [0.15, 1, 0.2 + chop * 0.3]);
          along(p.axe, rig, 'R', -1, 0.3);
        } else {
          // leaning on the axe: blade on the floor, fist around the haft
          rig.aim('R', 0, [0.55, -1, 0.4], [0.3, -0.75, 0.7]);
          plant(p.axe, rig, 'R_Hand', 1.05, -0.12, 0.1);
        }
      },
    });
  }

  // ---- thief: the wraith ---------------------------------------------------------------------------
  // No legs and no face: a tall hooded shroud that hangs in the air, arms too long, fingers too long,
  // two pale eyes and one bright blade.
  // legs: true gives the creeping, two-legged thief; false the legless one that hangs in the air.
  function thief(opts = {}) {
    const THREE = T();
    const legs = opts.legs ?? V.thiefLegs;
    const fingers = {};
    for (const s of ['L', 'R']) for (let i = 0; i < 5; i++) fingers[`${s}_Finger${i}`] = 1.75;
    return make('thief', {
      height: 2.2, rim: 0x9fb8ff, rimK: 0.45, halo: 0x2a3a66, haloK: 0.26,
      hide: legs ? ['head'] : ['head', 'legs'],
      shape: Object.assign({ L_Clavicle: 0.86, R_Clavicle: 0.86, L_UpperArm: 1.3, R_UpperArm: 1.3, L_Forearm: 1.12, R_Forearm: 1.12, L_Hand: 1.1, R_Hand: 1.1 }, fingers),
      fallback: POV.characters.thiefFigure,
      dress(rig, mat) {
        const dark = [];
        const lathe = (pts, seg = 20) => new THREE.Mesh(new THREE.LatheGeometry(pts.map(([r, h]) => new THREE.Vector2(r, h)), seg), mat);
        // the hood: a deep cowl that comes to a drooping point, with a brim that overhangs the face
        const hood = mass(rig, 'Head');
        const cowl = lathe([[0.2, -0.2], [0.19, -0.08], [0.165, 0.04], [0.155, 0.11], [0.135, 0.17], [0.1, 0.215], [0.05, 0.24], [0.0, 0.248]]);
        const cp = cowl.geometry.attributes.position;
        for (let i = 0; i < cp.count; i++) { // the crown sits back, the front edge hangs forward over the face
          const y = cp.getY(i), k = clamp((y - 0.02) / 0.22);
          cp.setZ(i, cp.getZ(i) - 0.05 * k * k + (cp.getZ(i) > 0 ? 0.035 * (1 + k) : 0));
          cp.setX(i, cp.getX(i) * 0.84);
        }
        cowl.geometry.computeVertexNormals();
        hood.put(cowl, 0, 0, 0);
        point(hood.put(cone(mat, 0.085, 0.3, 8), 0, 0.15, -0.12), [0, -0.9, -1]).scale.x = 0.7; // the hood's tail, hanging down his back
        // the mantle over the shoulders and the shroud to the floor
        const mantle = lathe([[0.23, -0.62], [0.27, -0.36], [0.295, -0.12], [0.265, 0.05], [0.17, 0.17], [0.1, 0.24]]);
        mantle.scale.z = 0.72;
        rig.follow(mantle, 'Spine2', [0, 0.02, -0.01]);
        const hemPts = legs ? [[0.3, -0.34], [0.28, -0.2], [0.25, 0.0], [0.23, 0.2], [0.22, 0.5]] : [[0.34, -0.9], [0.31, -0.6], [0.26, -0.2], [0.23, 0.2], [0.22, 0.5]];
        const shroud = new THREE.Mesh(new THREE.LatheGeometry(hemPts.map(([r, h]) => new THREE.Vector2(r, h)), 28), ribbonMat());
        const sp = shroud.geometry.attributes.position;
        for (let i = 0; i < sp.count; i++) { // a torn hem
          if (sp.getY(i) < (legs ? -0.3 : -0.8)) sp.setY(i, sp.getY(i) + Math.abs(Math.sin(i * 12.9898) * 43758.5453 % 1) * 0.34 - 0.05);
        }
        shroud.scale.z = 0.74;
        rig.follow(shroud, 'Pelvis', [0, 0, 0], { upright: true });
        // long strips that never stop moving
        const cloak = ribbons(17, 0.3, Math.PI * 0.28, Math.PI * 1.72, 0.17, legs ? 1.0 : 1.55, 21);
        rig.follow(cloak, 'Spine2', [0, 0.05, -0.02], { upright: true });
        const skirts = ribbons(15, 0.3, 0, Math.PI * 2, 0.15, legs ? 0.5 : 1.0, 77);
        rig.follow(skirts, 'Pelvis', [0, 0.05, 0], { upright: true });
        for (const key of ['L', 'R']) { // ragged sleeves
          const sleeve = ribbons(5, 0.035, 0, Math.PI * 2, 0.07, 0.6, key === 'L' ? 31 : 37);
          rig.follow(sleeve, key + '_Forearm', [0, -0.12, 0], { upright: true });
          dark.push(sleeve);
        }
        dark.push(shroud, cloak, skirts);
        // the satchel he fills with your things, on a strap across his chest
        const sack = mass(rig, 'Pelvis');
        sack.put(blob(mat, 0.13, 0.11, 0.06, 9, 0.1), 0.2, 0.02, 0.1);
        sack.put(new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.07, 0.03), mat), 0.2, 0.08, 0.13).rotation.x = -0.3; // the flap
        sack.put(new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.05, 0.02), mat), 0.2, 0.03, 0.165); // its buckle
        const strap = new THREE.Mesh(new THREE.TorusGeometry(0.235, 0.012, 5, 28), mat);
        strap.scale.set(1, 1.5, 0.8);
        strap.rotation.z = -0.62 * rig.side;
        rig.follow(strap, 'Spine1', [0.02, 0.06, 0.0]);
        // claws: every finger ends in a long hooked point
        for (const key of ['L', 'R']) for (let i = 0; i < 5; i++) {
          const tip = rig.local(`${key}_Finger${i}2`), dir = tip.clone().sub(rig.local(`${key}_Finger${i}1`)).normalize();
          const u = rig.unit(key + '_Hand'), holder = new THREE.Group();
          const claw = cone(mat, 0.0085 * u, (i ? 0.085 : 0.06) * u, 5);
          claw.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
          holder.add(claw);
          rig.follow(holder, `${key}_Finger${i}2`, [0, 0, 0], { raw: true });
        }
        // two pale slits under the brim
        const eyes = mass(rig, 'Head');
        for (const s of [-1, 1]) {
          const e = eyes.put(eye(0xd2def8, 0.019, 0.24, 0), 0.047 * s, 0.07, 0.218);
          e.rotation.z = 0.3 * s * rig.side; // outer ends up, inner ends down: a scowl
          e.userData.core.scale.x = 2.0;
        }
        // the stiletto: the one bright thing on him
        const blade = POV.characters.stiletto();
        blade.scale.setScalar(1.5);
        const bright = new THREE.MeshBasicMaterial({ color: 0xc2cedc, fog: false }), dull = new THREE.MeshBasicMaterial({ color: 0x59636e, fog: false });
        blade.traverse((o) => { if (o.isMesh) o.material = o.userData.blade ? bright : dull; }); // the needle shines, the hilt only just shows
        const hand = new THREE.Group();
        blade.position.y = 0.16;
        hand.add(blade);
        const glint = glow(0xcfe0ff, 0.3, 0.0);
        glint.position.set(0, 0.5, 0);
        hand.add(glint);
        rig.root.add(hand);
        dark.push(hand);
        return { dark, eyes, sack, strap, hand, glint, blade, snapYaw: 0.5, nextSnap: 0, flickerAt: 6 };
      },
      animate(rig, t, ctx, p, st, age) {
        p.sack.visible = p.strap.visible = st.shown && st.hasSack !== false;
        p.blade.visible = st.shown && st.hasStiletto !== false;
        const out = (p.out = (p.out || 0) + ((st.unconscious ? 1 : 0) - (p.out || 0)) * 0.06);
        rig.root.rotation.z = Math.sin(t * 0.45) * 0.02;
        // hunched over his own hands, like something about to move
        rig.pose('Spine', rig.rx(0.16 + out * 0.5));
        rig.pose('Spine1', rig.rx(0.2 + Math.sin(t * 0.9) * 0.012 + out * 0.4));
        rig.pose('Spine2', rig.rx(0.2 + out * 0.3));
        if (legs) {
          // caught mid-creep: one leg forward and bent, the other trailing, weight shifting slowly
          const sway = Math.sin(t * 0.6) * 0.05;
          rig.poseWorld('L_Thigh', rig.rz(0.08 * rig.side).multiply(rig.rx(-0.55 + sway - out * 0.6)));
          rig.poseWorld('L_Calf', rig.rx(0.2 + out * 1.0));
          rig.poseWorld('R_Thigh', rig.rz(-0.08 * rig.side).multiply(rig.rx(0.3 - sway - out * 0.9)));
          rig.poseWorld('R_Calf', rig.rx(0.85 + out * 0.6));
          rig.poseWorld('L_Foot', rig.ry(0.15));
          rig.poseWorld('R_Foot', rig.ry(-0.2).multiply(rig.rx(0.35)));
          ground(rig, p, out);
        } else {
          // he hangs in the air; knocked out, the whole shape pools on the floor
          rig.root.position.y = 0.1 + Math.sin(t * 0.8) * 0.045 - out * 1.15 * p.u;
        }
        // arms hang long and forward, away from the body, claws spread
        rig.aim('L', Math.sin(t * 0.5) * 0.02, [0.34, -1, 0.26], [0.26, -1, 0.5]);
        const lunge = st.fighting ? Math.max(0, Math.sin(t * 6)) : 0;
        rig.aim('R', 0, [0.34, -1, 0.22 + lunge * 0.5], [0.2, -1 + lunge * 0.7, 0.5 + lunge * 0.4]);
        along(p.hand, rig, 'R', 1);
        // unnaturally still... then the head snaps to you
        const look = lookAtPlayer(rig, ctx, 1.0);
        if (t > p.nextSnap) {
          p.watching = !p.watching;
          p.away = (Math.sin(t * 91.7) > 0 ? 1 : -1) * (0.45 + Math.abs(Math.sin(t * 13.1)) * 0.4);
          p.nextSnap = t + (p.watching ? 2.6 : 1.3) + Math.abs(Math.sin(t * 7.3)) * 2.2;
        }
        const target = (p.watching || st.fighting ? look.yaw : p.away) * (1 - out);
        p.snapYaw += (target - p.snapYaw) * 0.32;
        rig.poseWorld('Neck', rig.ry(p.snapYaw * 0.35).multiply(rig.rx(0.12)));
        rig.poseWorld('Head', rig.ry(p.snapYaw).multiply(rig.rx(0.2 + look.pitch * 0.35 + out * 0.7)));
        p.eyes.scale.y = out > 0.5 ? 0.06 : Math.sin(t * 1.3) > 0.975 ? 0.1 : 1;
        // every so often he is suddenly half a step from where he was
        if (age > p.flickerAt && !st.unconscious) {
          p.flickerAt = age + 4.5 + Math.abs(Math.sin(age * 5.1)) * 5;
          p.flick = t + 0.11;
          p.flickX = (Math.sin(age * 37) > 0 ? 1 : -1) * 0.28;
        }
        rig.root.position.x = t < (p.flick || 0) ? p.flickX : 0;
        // the blade catches the light now and then
        p.glint.material.opacity = Math.pow(Math.max(0, Math.sin(t * 0.9 + 1.2)), 24) * 0.9;
      },
    });
  }

  // ---- cyclops: the giant ---------------------------------------------------------------------------
  // Four meters of him: a boulder of a head with one eye in the middle of it, a barrel of a body,
  // and a gaze you can see crossing the room.
  function cyclops() {
    const THREE = T();
    return make('cyclops', {
      height: 3.7, rim: 0xffd27a, rimK: 0.45, halo: 0x6a5216, haloK: 0.3,
      hide: ['head'],
      shape: { Spine: 0.9, Spine1: 1.22, Spine2: 1.1, Head: 1.12, L_Forearm: 1.1, R_Forearm: 1.1, L_Hand: 1.2, R_Hand: 1.2 },
      fallback: POV.characters.cyclopsFigure,
      dress(rig, mat) {
        const dark = [], paint = [];
        // the head: a bald dome, one heavy brow, a slab of jaw with two fangs, a broken horn
        const head = mass(rig, 'Head');
        head.put(blob(mat, 0.135, 0.15, 0.145, 3, 0.06), 0, 0.115, 0.01);
        head.put(blob(mat, 0.13, 0.09, 0.12, 5, 0.06), 0, -0.01, 0.06); // jaw
        head.put(blob(mat, 0.095, 0.05, 0.055, 7, 0.05), 0, 0.17, 0.105); // brow
        point(head.put(cone(mat, 0.035, 0.075, 7), 0.045, 0.235, 0.06), [0.5, 1, 0.3]); // the stub of a horn
        for (const s of [-1, 1]) {
          point(head.put(cone(mat, 0.035, 0.09, 4), 0.125 * s, 0.09, -0.01), [1 * s, 0.35, -0.4]).scale.z = 0.4; // ear
          point(head.put(cone(mat, 0.018, 0.075, 5), 0.055 * s, 0.02, 0.155), [0.1 * s, 1, 0.05]); // fang
        }
        mass(rig, 'Neck').put(blob(mat, 0.17, 0.13, 0.15, 11), 0, 0.01, -0.03);
        const chest = mass(rig, 'Spine2');
        chest.put(blob(mat, 0.25, 0.2, 0.19, 13), 0, 0.03, 0.03);
        chest.put(blob(mat, 0.23, 0.17, 0.15, 14), 0, 0.12, -0.08); // shoulders and back
        mass(rig, 'Spine1').put(blob(mat, 0.23, 0.21, 0.22, 15), 0, -0.06, 0.06); // the gut
        for (const [key, s] of [['L', 1], ['R', -1]]) {
          const sh = mass(rig, key + '_UpperArm');
          sh.put(blob(mat, 0.12, 0.11, 0.12, 19 + s), 0.01 * s, 0.01, 0);
          sh.add(tuft(mat, 8, 0.015, 0.09, [0.5 * s, 1, -0.4], 1.1, 60 + s));
          limb(rig, mat, key + '_UpperArm', key + '_Forearm', 0.066, 0.052, 0.4, 3 + s);
          limb(rig, mat, key + '_Forearm', key + '_Hand', 0.062, 0.045, 0.5, 5 + s);
          limb(rig, mat, key + '_Hand', key + '_Finger21', 0.052, 0.048, 0.15, 7 + s);
          limb(rig, mat, key + '_Thigh', key + '_Calf', 0.115, 0.075, 0.25, 9 + s);
          limb(rig, mat, key + '_Calf', key + '_Foot', 0.075, 0.052, 0.5, 11 + s);
          limb(rig, mat, key + '_Foot', key + '_Toe0', 0.06, 0.066, 0.1, 13 + s);
        }
        // hide strips at the waist
        const cloth = ribbons(13, 0.24, 0, Math.PI * 2, 0.19, 0.55, 31);
        rig.follow(cloth, 'Pelvis', [0, 0.1, 0], { upright: true });
        // the one eye: a hot disc with a slit pupil
        const eyeHolder = mass(rig, 'Head');
        const eyeG = new THREE.Group();
        const ball = new THREE.Mesh(new THREE.SphereGeometry(0.047, 20, 14), new THREE.MeshBasicMaterial({ color: 0xffe9a8, fog: false, toneMapped: false }));
        ball.scale.set(1.15, 0.85, 0.45);
        eyeG.add(ball);
        const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.02, 10, 8), new THREE.MeshBasicMaterial({ color: 0x050505, fog: false }));
        pupil.scale.set(0.42, 1.6, 0.4);
        pupil.position.z = 0.02;
        eyeG.add(pupil);
        const eyeGlow = glow(0xffd98a, 0.24, 0.5);
        eyeG.add(eyeGlow);
        eyeHolder.put(eyeG, 0, 0.105, 0.148);
        // his gaze: a beam that sweeps the room and finds you
        const beam = new THREE.Group();
        const cone2 = beamCone(8, 1.0, 0xffe2a0, 0.1);
        beam.add(cone2);
        const spot = new THREE.SpotLight(0xffe2a0, 70, 16, 0.22, 0.7, 1.3);
        spot.target.position.set(0, 0, 6);
        beam.add(spot, spot.target);
        rig.root.add(beam);
        // a club: the scanned dead tree trunk
        const club = new THREE.Group();
        const trunk = POV.items.model('dead_trunk', 2.5, { stand: true, fit: 'max' });
        trunk.position.y = -2.2;
        club.add(trunk);
        rig.root.add(club);
        paint.push(trunk);
        dark.push(club, cloth);
        return { dark, paint, eyeG, pupil, eyeGlow, beam, spot, club };
      },
      animate(rig, t, ctx, p, st) {
        const THREE = T();
        const br = Math.sin(t * (st.asleep ? 0.7 : 1.05));
        const sleepK = (p.sleepK = (p.sleepK ?? (st.asleep ? 1 : 0)) + ((st.asleep ? 1 : 0) - (p.sleepK ?? 0)) * 0.04);
        // deep slow breaths you can see in the chest; he leans over you
        rig.pose('Spine', rig.rx(0.14 - sleepK * 0.4));
        rig.pose('Spine1', rig.rx(0.16 + br * 0.04 + sleepK * 0.15));
        rig.pose('Spine2', rig.rx(0.16 + br * 0.035 + sleepK * 0.2));
        // asleep: sat against the wall, legs out, chin on his chest
        for (const [key, s] of [['L', 1], ['R', -1]]) {
          rig.poseWorld(key + '_Thigh', rig.rz((0.2 + sleepK * 0.1) * s * rig.side).multiply(rig.rx(-0.3 - sleepK * (s > 0 ? 1.2 : 0.95))));
          rig.poseWorld(key + '_Calf', rig.rx(0.22 - sleepK * (s > 0 ? 1.3 : 0.3)));
          rig.poseWorld(key + '_Foot', rig.ry(0.25 * s).multiply(rig.rx(-sleepK * 0.6)));
        }
        ground(rig, p, sleepK);
        const look = lookAtPlayer(rig, ctx, 0.75);
        const yaw = look.yaw * (1 - sleepK), pitch = look.pitch * (1 - sleepK) + 0.75 * sleepK;
        p.yaw = (p.yaw || 0) + (yaw - (p.yaw || 0)) * 0.05;
        p.pitch = (p.pitch ?? pitch) + (pitch - (p.pitch ?? pitch)) * 0.05;
        rig.poseWorld('Neck', rig.ry(p.yaw * 0.4).multiply(rig.rx(0.15 + p.pitch * 0.4)));
        rig.poseWorld('Head', rig.ry(p.yaw).multiply(rig.rx(p.pitch)));
        // arms: heavy, hanging wide of the body, the club trailing
        const swing = Math.sin(t * 0.6) * 0.05 * (1 - sleepK);
        rig.aim('L', swing, [0.5, -1, 0.2 + sleepK * 0.5], [0.2, -1, 0.42 + sleepK * 0.6]);
        if (st.fighting && !st.asleep) {
          const s = Math.sin(t * 3.2);
          rig.aim('R', s * 0.3, [0.5, 0.3, 0.3], [0.2, 1, 0.1 + s * 0.3]);
          along(p.club, rig, 'R', -1, 0.2);
        } else {
          rig.aim('R', -swing, [0.52, -1, 0.22 + sleepK * 0.5], [0.3, -0.9, 0.5 + sleepK * 0.3]);
          plant(p.club, rig, 'R_Hand', 1.9, -0.55, 0.8);
        }
        rig.root.rotation.z = Math.sin(t * 0.5) * 0.02 * (1 - sleepK);
        // the eye: blinks, and closes when he sleeps
        const blink = Math.sin(t * 0.83) > 0.992 ? 0.06 : 1;
        p.eyeG.scale.y = Math.max(0.05, blink * (1 - sleepK));
        p.pupil.position.x = clamp(look.yaw - p.yaw, -0.4, 0.4) * 0.03;
        p.eyeGlow.material.opacity = 0.5 * (1 - sleepK);
        // the beam leaves the eye and drifts across you
        const awake = st.shown && sleepK < 0.5;
        p.beam.visible = awake;
        if (awake && ctx && ctx.camera) {
          const from = rig.root.worldToLocal(p.eyeG.getWorldPosition(new THREE.Vector3()));
          p.beam.position.copy(from);
          const cam = ctx.camera.getWorldPosition(new THREE.Vector3());
          cam.x += Math.sin(t * 0.45) * 1.5;
          cam.y += -0.8 + Math.sin(t * 0.31) * 0.4;
          p.beam.lookAt(cam);
          p.spot.intensity = 70 * (0.85 + Math.sin(t * 9) * 0.03);
        }
      },
    });
  }

  // Called by the renderer after each room build: black smoke where a villain just died.
  V.afterBuild = function (view, snap) {
    const s = V.fx.smoke;
    if (!s || performance.now() - s.at > 6000) return;
    if (snap.objects.some((o) => o.name === s.name)) return; // still here
    const last = V.lastPos[s.name];
    V.fx.smoke = null;
    if (!last) return;
    const pts = smokeBurst(view.roomGroup.worldToLocal(last.p.clone()), last.h);
    view.roomGroup.add(pts);
    view.animated.push({ update: (t) => pts.userData.update(t) });
  };

  // Read the game's own words for what the villains are doing (visual only).
  V.hear = function (text) {
    const now = performance.now();
    if (/(troll|thief|cyclops)/i.test(text) && /(axe|stiletto|sword|blow|parr|stagger|swing|slash|lunge|strikes?|wound|dodge|thrust|knees)/i.test(text)) V.fx.fightUntil = now + 4500;
    for (const n of ['troll', 'thief', 'cyclops']) {
      if (new RegExp(n + ' is staggered|' + n + '[^.]*drops to (his )?knees|' + n + '[^.]*stagger', 'i').test(text)) V.fx.staggerUntil[n] = now + 4000;
    }
    if (/black fog envelops/i.test(text)) V.fx.smoke = { name: /thief/i.test(text) ? 'thief' : 'troll', at: now };
    if (/cyclops[^.]*flees/i.test(text)) V.fx.smoke = { name: 'cyclops', at: now };
  };

  // Swap the villains in; the older code-built figures stay as fallbacks.
  const C = POV.characters;
  C.trollFigure = C.troll;
  C.cyclopsFigure = C.cyclops;
  C.thiefFigure = C.thiefFigure || C.thief;
  C.troll = troll;
  C.thief = thief;
  C.cyclops = cyclops;
  POV.villains = V;
  // fetch the body ahead of time, so the first villain met does not have to wait for it
  if (POV.threeReady) POV.threeReady.then(() => setTimeout(() => POV.assets.model('adventurer').catch(() => {}), 2500));
})(globalThis);
