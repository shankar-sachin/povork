// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Sachin Shankar. Part of POVork; see LICENSE and NOTICE.
// Nature and atmosphere: wind-blown grass, trees with leaf canopies, water, particles and light shafts.
// All procedural; textured surfaces come from the CC0 sets via ctx.tex(key, w, h, opts).
(function (G) {
  'use strict';
  const POV = (G.POV = G.POV || {});
  const T = () => G.THREE;
  const rand = (seed) => POV.charHelpers.rand(seed);

  // Shared wind clock for every swaying material.
  const wind = { value: 0 };
  POV.wind = wind;

  function addWind(material, strength = 1, mode = 'grass') {
    material.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = wind;
      shader.vertexShader = 'uniform float uTime;\n' + shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        #ifdef USE_INSTANCING
          vec3 ip = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
        #else
          vec3 ip = vec3(0.0);
        #endif
        float sway = ${mode === 'grass' ? 'position.y * position.y' : 'max(0.0, position.y + 0.5)'};
        float w = sin(uTime * 1.6 + ip.x * 0.35 + ip.z * 0.27) * 0.6 + sin(uTime * 3.1 + ip.x * 1.3) * 0.25;
        transformed.x += w * ${(0.12 * strength).toFixed(3)} * sway;
        transformed.z += cos(uTime * 1.2 + ip.z * 0.4) * ${(0.07 * strength).toFixed(3)} * sway;`
      );
    };
    material.customProgramCacheKey = () => 'wind-' + mode + strength;
    return material;
  }

  // Soft round sprite for particles.
  let spriteTex = null;
  function sprite() {
    if (spriteTex) return spriteTex;
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d');
    const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grd.addColorStop(0, 'rgba(255,255,255,1)');
    grd.addColorStop(0.35, 'rgba(255,255,255,0.55)');
    grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, 64, 64);
    spriteTex = new (T().CanvasTexture)(c);
    return spriteTex;
  }

  // Leaf-cluster texture with alpha, drawn once.
  let leafTex = null;
  function leaves() {
    if (leafTex) return leafTex;
    const THREE = T();
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const g = c.getContext('2d');
    const r = rand(404);
    for (let i = 0; i < 70; i++) {
      const x = 30 + r() * 196, y = 30 + r() * 196, a = r() * Math.PI * 2, s = 10 + r() * 16;
      const hue = 80 + r() * 40, light = 22 + r() * 22;
      g.save();
      g.translate(x, y);
      g.rotate(a);
      g.fillStyle = `hsl(${hue}, ${35 + r() * 25}%, ${light}%)`;
      g.beginPath();
      g.moveTo(0, -s);
      g.quadraticCurveTo(s * 0.6, 0, 0, s);
      g.quadraticCurveTo(-s * 0.6, 0, 0, -s);
      g.fill();
      g.strokeStyle = `hsla(${hue}, 30%, ${light + 12}%, 0.6)`;
      g.lineWidth = 1;
      g.beginPath();
      g.moveTo(0, -s);
      g.lineTo(0, s);
      g.stroke();
      g.restore();
    }
    leafTex = new THREE.CanvasTexture(c);
    leafTex.colorSpace = THREE.SRGBColorSpace;
    return leafTex;
  }

  // Tileable water normal map from summed sine waves, drawn once.
  let waterNormal = null;
  function waterNormals() {
    if (waterNormal) return waterNormal;
    const THREE = T();
    const N = 256;
    const h = new Float32Array(N * N);
    const waves = [[3, 1, 0.5], [1, 4, 0.35], [5, -2, 0.2], [-3, 5, 0.15], [7, 3, 0.1], [2, -7, 0.08]];
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      let v = 0;
      for (const [kx, ky, a] of waves) v += a * Math.sin(((kx * x + ky * y) / N) * Math.PI * 2 + kx);
      h[y * N + x] = v;
    }
    const data = new Uint8Array(N * N * 4);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const dx = h[y * N + ((x + 1) % N)] - h[y * N + ((x - 1 + N) % N)];
      const dy = h[((y + 1) % N) * N + x] - h[((y - 1 + N) % N) * N + x];
      const nx = -dx * 2, ny = -dy * 2, nz = 1;
      const l = Math.hypot(nx, ny, nz);
      const i = (y * N + x) * 4;
      data[i] = ((nx / l) * 0.5 + 0.5) * 255;
      data[i + 1] = ((ny / l) * 0.5 + 0.5) * 255;
      data[i + 2] = ((nz / l) * 0.5 + 0.5) * 255;
      data[i + 3] = 255;
    }
    waterNormal = new THREE.DataTexture(data, N, N, THREE.RGBAFormat);
    waterNormal.wrapS = waterNormal.wrapT = THREE.RepeatWrapping;
    waterNormal.needsUpdate = true;
    return waterNormal;
  }

  const N = {
    wind,
    swaying: [],
    // called every frame: gusty wind through every registered tree
    updateSway(t) {
      const gust = 0.6 + 0.4 * Math.sin(t * 0.23) + 0.25 * Math.sin(t * 0.61 + 1.3);
      for (const s of N.swaying) {
        const a = t * 0.9 + s.phase;
        s.g.rotation.z = Math.sin(a) * 0.012 * gust / s.stiff;
        s.g.rotation.x = Math.cos(a * 0.8) * 0.009 * gust / s.stiff;
        for (let i = 0; i < s.limbs.length; i++) {
          const l = s.limbs[i];
          l.m.rotation.x = l.x + Math.sin(t * 1.7 + s.phase + i * 1.9) * 0.03 * gust;
          l.m.rotation.z = l.z + Math.cos(t * 1.4 + s.phase + i * 2.3) * 0.03 * gust;
        }
      }
    },

    // Instanced grass tufts around the player. density 0..1 scales the count.
    grass(density, opts = {}) {
      const THREE = T();
      const count = Math.round((opts.count || 9000) * density);
      if (!count) return null;
      // One tuft = 5 tapered blades.
      const blades = [];
      const r = rand(77);
      for (let b = 0; b < 5; b++) {
        const g = new THREE.PlaneGeometry(0.04, 0.5, 1, 4);
        const pos = g.attributes.position;
        for (let i = 0; i < pos.count; i++) {
          const y = pos.getY(i) + 0.25;
          const taper = 1 - y / 0.5;
          pos.setX(i, pos.getX(i) * taper);
          pos.setY(i, y);
          pos.setZ(i, y * y * 0.6);
        }
        g.rotateY(r() * Math.PI * 2);
        g.translate((r() - 0.5) * 0.12, 0, (r() - 0.5) * 0.12);
        g.scale(1, 0.7 + r() * 0.6, 1);
        blades.push(g);
      }
      const geo = THREE.BufferGeometryUtils.mergeGeometries(blades);
      const colors = new Float32Array(geo.attributes.position.count * 3);
      for (let i = 0; i < geo.attributes.position.count; i++) {
        const t = Math.min(1, geo.attributes.position.getY(i) / 0.6);
        const base = opts.base || [0.12, 0.16, 0.05], tip = opts.tip || [0.42, 0.5, 0.18];
        colors[i * 3] = base[0] + (tip[0] - base[0]) * t;
        colors[i * 3 + 1] = base[1] + (tip[1] - base[1]) * t;
        colors[i * 3 + 2] = base[2] + (tip[2] - base[2]) * t;
      }
      geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      const mat = addWind(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide }), 1, 'grass');
      const mesh = new THREE.InstancedMesh(geo, mat, count);
      const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
      const rr = rand(opts.seed || 5);
      const inner = opts.inner ?? 1.2, outer = opts.outer ?? 26;
      for (let i = 0; i < count; i++) {
        // more grass near the player, thinning with distance
        const d = inner + Math.pow(rr(), 0.7) * (outer - inner);
        const a = rr() * Math.PI * 2;
        p.set(Math.cos(a) * d, 0, Math.sin(a) * d);
        if (opts.avoid && opts.avoid(p)) { i--; if (rr() < 0.02) break; continue; }
        q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rr() * Math.PI * 2);
        const k = 0.7 + rr() * 0.8;
        s.set(k, k * (0.8 + rr() * 0.6), k);
        m.compose(p, q, s);
        mesh.setMatrixAt(i, m);
      }
      mesh.receiveShadow = true;
      mesh.userData.noShadowCast = true;
      return mesh;
    },

    // A broadleaf tree: bark trunk with branches, canopy of instanced leaf cards.
    tree(ctx, seed, height = 7) {
      const THREE = T();
      const r = rand(seed);
      const g = new THREE.Group();
      const bark = ctx.tex('bark', 2, height, { tint: 0xc8bca8 });
      const trunkGeo = new THREE.CylinderGeometry(0.16, 0.34, height * 0.65, 10, 6);
      const pos = trunkGeo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const y = pos.getY(i);
        const bend = Math.sin(y * 0.4 + seed) * 0.15;
        pos.setX(i, pos.getX(i) * (1 + (r() - 0.5) * 0.12) + bend);
        pos.setZ(i, pos.getZ(i) * (1 + (r() - 0.5) * 0.12));
      }
      trunkGeo.computeVertexNormals();
      const trunk = new THREE.Mesh(trunkGeo, bark);
      trunk.position.y = height * 0.325;
      g.add(trunk);
      // roots flare
      for (let k = 0; k < 4; k++) {
        const root = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.9, 6), bark);
        const a = (k / 4) * Math.PI * 2 + r();
        root.position.set(Math.cos(a) * 0.3, 0.15, Math.sin(a) * 0.3);
        root.rotation.z = Math.cos(a) * 1.2;
        root.rotation.x = -Math.sin(a) * 1.2;
        g.add(root);
      }
      const nBranch = 4 + Math.floor(r() * 3);
      const crowns = [];
      for (let k = 0; k < nBranch; k++) {
        const len = 1.4 + r() * 1.6;
        const br = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.13, len, 6), bark);
        const a = r() * Math.PI * 2, tilt = 0.6 + r() * 0.5;
        const y0 = height * (0.45 + r() * 0.25);
        br.position.set(Math.cos(a) * Math.sin(tilt) * len * 0.5, y0 + Math.cos(tilt) * len * 0.5, Math.sin(a) * Math.sin(tilt) * len * 0.5);
        br.rotation.z = -Math.cos(a) * tilt;
        br.rotation.x = Math.sin(a) * tilt;
        g.add(br);
        crowns.push(new THREE.Vector3(Math.cos(a) * Math.sin(tilt) * len, y0 + Math.cos(tilt) * len, Math.sin(a) * Math.sin(tilt) * len));
      }
      crowns.push(new THREE.Vector3(0, height * 0.75, 0));
      // register for wind: the whole tree rocks from its base and each branch flexes on its own
      const limbs = g.children.filter((c) => c.geometry && c.geometry.type === 'CylinderGeometry' && c !== trunk).map((m) => ({ m, x: m.rotation.x, z: m.rotation.z }));
      N.swaying.push({ g, limbs, phase: seed * 0.37, stiff: 6 / height });
      // canopy: leaf cards clustered around each branch tip
      const cards = Math.round(26 * crowns.length * (ctx.foliage ?? 1));
      if (cards > 0) {
        const card = new THREE.PlaneGeometry(1.3, 1.3);
        const mat = addWind(new THREE.MeshStandardMaterial({ map: leaves(), alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.8 }), 0.5, 'leaf');
        const inst = new THREE.InstancedMesh(card, mat, cards);
        const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new THREE.Vector3(), p = new THREE.Vector3();
        for (let i = 0; i < cards; i++) {
          const c = crowns[i % crowns.length];
          const rad = 1.1 + r() * 0.9;
          const u = r() * Math.PI * 2, v = Math.acos(2 * r() - 1);
          p.set(c.x + Math.sin(v) * Math.cos(u) * rad, c.y + Math.cos(v) * rad * 0.7, c.z + Math.sin(v) * Math.sin(u) * rad);
          e.set(r() * Math.PI, r() * Math.PI, r() * Math.PI);
          q.setFromEuler(e);
          const k = 0.8 + r() * 0.6;
          s.set(k, k, k);
          m.compose(p, q, s);
          inst.setMatrixAt(i, m);
        }
        inst.castShadow = true;
        inst.receiveShadow = true;
        g.add(inst);
      }
      return g;
    },

    // Many trees scattered around the clearing, skipping the paths to the exits.
    forest(ctx, n, opts = {}) {
      const THREE = T();
      const g = new THREE.Group();
      const r = rand(opts.seed || n * 13);
      const inner = opts.inner ?? 7, outer = opts.outer ?? 26;
      const side = opts.side && POV.SIDE[opts.side];
      let placed = 0, tries = 0;
      while (placed < n && tries++ < n * 20) {
        let a = r() * Math.PI * 2;
        if (side) a = Math.atan2(side[1], side[0]) + (r() - 0.5) * 1.8;
        const d = inner + r() * (outer - inner);
        const x = Math.cos(a) * d, z = Math.sin(a) * d;
        if (opts.avoid && opts.avoid(x, z)) continue;
        const t = N.tree(ctx, 1000 + placed * 17 + (opts.seed || 0), 6 + r() * 4);
        t.position.set(x, 0, z);
        t.rotation.y = r() * 6.28;
        g.add(t);
        placed++;
      }
      return g;
    },

    water(width, depth, opts = {}) {
      const THREE = T();
      const nrm = waterNormals().clone();
      nrm.repeat.set(width / 6, depth / 6);
      nrm.needsUpdate = true;
      const mat = new THREE.MeshStandardMaterial({
        color: opts.color ?? 0x1d3a44, roughness: 0.06, metalness: 0.0, normalMap: nrm,
        normalScale: new THREE.Vector2(0.6, 0.6), transparent: true, opacity: opts.opacity ?? 0.9, envMapIntensity: 1.4,
      });
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, depth, 1, 1), mat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.userData.water = true;
      mesh.userData.flow = opts.flow || [0.01, 0.004];
      mesh.userData.noShadowCast = true;
      mesh.receiveShadow = true;
      return mesh;
    },

    // Floating particles: dust motes, pollen, mist, embers... in a box around the player.
    particles(kind, count, box) {
      const THREE = T();
      if (count <= 0) return null;
      const K = {
        dust: { color: 0xffe8c8, size: 0.035, opacity: 0.55, speed: [0.03, 0.012, 0.03], blend: 'add' },
        pollen: { color: 0xfff0b0, size: 0.05, opacity: 0.6, speed: [0.12, 0.03, 0.1], blend: 'add' },
        mist: { color: 0xdfe6e8, size: 4.5, opacity: 0.06, speed: [0.15, 0.0, 0.1], blend: 'normal', low: true },
        spray: { color: 0xe8f4ff, size: 0.06, opacity: 0.5, speed: [0.4, 0.15, 0.3], blend: 'add' },
        ash: { color: 0x9a9088, size: 0.04, opacity: 0.6, speed: [0.03, -0.08, 0.03], blend: 'normal' },
        incense: { color: 0xd8c8b0, size: 1.6, opacity: 0.05, speed: [0.05, 0.12, 0.05], blend: 'normal' },
        embers: { color: 0xff7a2a, size: 0.06, opacity: 0.95, speed: [0.08, 0.35, 0.08], blend: 'add', flicker: true },
        coaldust: { color: 0x6a645c, size: 0.03, opacity: 0.6, speed: [0.02, -0.01, 0.02], blend: 'normal' },
        drips: { color: 0xbfe0ff, size: 0.03, opacity: 0.7, speed: [0, -2.2, 0], blend: 'add', fall: true },
      }[kind];
      if (!K) return null;
      const [w, h, d] = box;
      const pos = new Float32Array(count * 3);
      const seed = new Float32Array(count);
      const r = rand(count + kind.length);
      for (let i = 0; i < count; i++) {
        pos[i * 3] = (r() - 0.5) * w;
        pos[i * 3 + 1] = K.low ? r() * 1.2 : r() * h;
        pos[i * 3 + 2] = (r() - 0.5) * d;
        seed[i] = r() * 100;
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      const mat = new THREE.PointsMaterial({
        color: K.color, size: K.size, map: sprite(), transparent: true, opacity: K.opacity, depthWrite: false,
        blending: K.blend === 'add' ? THREE.AdditiveBlending : THREE.NormalBlending, sizeAttenuation: true,
      });
      const pts = new THREE.Points(geo, mat);
      pts.frustumCulled = false;
      pts.userData.noShadowCast = true;
      pts.userData.update = (t, dt) => {
        const p = geo.attributes.position.array;
        for (let i = 0; i < count; i++) {
          const s = seed[i];
          p[i * 3] += Math.sin(t * 0.3 + s) * K.speed[0] * dt;
          p[i * 3 + 1] += (K.speed[1] + Math.sin(t * 0.5 + s) * Math.abs(K.speed[1]) * 0.3) * dt;
          p[i * 3 + 2] += Math.cos(t * 0.27 + s) * K.speed[2] * dt;
          const top = K.low ? 1.2 : h;
          if (p[i * 3 + 1] > top) p[i * 3 + 1] = 0;
          if (p[i * 3 + 1] < 0) p[i * 3 + 1] = top;
          if (Math.abs(p[i * 3]) > w / 2) p[i * 3] *= -0.98;
          if (Math.abs(p[i * 3 + 2]) > d / 2) p[i * 3 + 2] *= -0.98;
        }
        geo.attributes.position.needsUpdate = true;
        if (K.flicker) mat.opacity = K.opacity * (0.75 + Math.sin(t * 9) * 0.25);
      };
      return pts;
    },

    // A soft additive beam of light, e.g. sun through a window or a shaft from above.
    shaft(from, to, radius, color, strength = 0.18) {
      const THREE = T();
      const len = from.distanceTo(to);
      const geo = new THREE.CylinderGeometry(radius * 0.6, radius, len, 16, 1, true);
      const mat = new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
        uniforms: { uColor: { value: new THREE.Color(color) }, uStrength: { value: strength }, uTime: wind },
        vertexShader: 'varying vec2 vUv; varying vec3 vN; varying vec3 vV; void main(){ vUv=uv; vec4 mv=modelViewMatrix*vec4(position,1.0); vN=normalize(normalMatrix*normal); vV=normalize(-mv.xyz); gl_Position=projectionMatrix*mv; }',
        fragmentShader: 'uniform vec3 uColor; uniform float uStrength; uniform float uTime; varying vec2 vUv; varying vec3 vN; varying vec3 vV; void main(){ float edge=pow(abs(dot(vN,vV)),1.5); float fade=smoothstep(0.0,0.35,vUv.y)*smoothstep(1.0,0.6,vUv.y); float shimmer=0.85+0.15*sin(uTime*0.7+vUv.x*12.0); gl_FragColor=vec4(uColor*uStrength*edge*fade*shimmer,1.0); }',
      });
      const m = new THREE.Mesh(geo, mat);
      m.position.copy(from).add(to).multiplyScalar(0.5);
      m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), from.clone().sub(to).normalize());
      m.userData.noShadowCast = true;
      return m;
    },
  };

  POV.nature = N;
})(globalThis);
