// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Sachin Shankar. Part of POVork; see LICENSE and NOTICE.
// First-person 3D view. Rebuilds the current room from a World snapshot (js/world.js) and
// animates characters, water and light. Clicking a doorway or object sends a command.
(function (G) {
  'use strict';
  const POV = (G.POV = G.POV || {});

  const DIR_YAW = {
    north: 0, northeast: -Math.PI / 4, east: -Math.PI / 2, southeast: (-3 * Math.PI) / 4,
    south: Math.PI, southwest: (3 * Math.PI) / 4, west: Math.PI / 2, northwest: Math.PI / 4,
  };
  const DIR_SIDE = {
    north: 'n', south: 's', east: 'e', west: 'w', northeast: 'ne', northwest: 'nw', southeast: 'se', southwest: 'sw',
  };
  const LABEL = {
    north: 'NORTH', south: 'SOUTH', east: 'EAST', west: 'WEST', northeast: 'NORTHEAST', northwest: 'NORTHWEST',
    southeast: 'SOUTHEAST', southwest: 'SOUTHWEST', up: 'UP', down: 'DOWN', in: 'IN', out: 'OUT', land: 'LAND',
  };

  // Final colour grade in display space: tint, saturation, contrast, vignette, film grain and a
  // touch of chromatic fringing toward the edges in the eerie rooms.
  POV.gradeShader = () => ({
    uniforms: {
      tDiffuse: { value: null },
      tint: { value: new G.THREE.Vector3(1, 1, 1) },
      saturation: { value: 1 }, contrast: { value: 1 }, vignette: { value: 0.3 }, grain: { value: 0 },
      chroma: { value: 0 }, time: { value: 0 }, flash: { value: 0 },
    },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      uniform sampler2D tDiffuse; uniform vec3 tint; uniform float saturation, contrast, vignette, grain, chroma, time, flash;
      varying vec2 vUv;
      float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      void main(){
        vec2 d = vUv - 0.5; float r = length(d);
        vec3 c;
        if (chroma > 0.0) {
          vec2 off = d * chroma * (1.0 + r * 6.0);
          c = vec3(texture2D(tDiffuse, vUv + off).r, texture2D(tDiffuse, vUv).g, texture2D(tDiffuse, vUv - off).b);
        } else c = texture2D(tDiffuse, vUv).rgb;
        c *= tint;
        float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
        c = mix(vec3(l), c, saturation);
        c = (c - 0.5) * contrast + 0.5;
        c *= 1.0 - vignette * smoothstep(0.25, 0.85, r);
        c += (hash(vUv * 1024.0 + fract(time) * 97.0) - 0.5) * grain;
        c = mix(c, vec3(0.6, 0.02, 0.01), flash);
        gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
      }`,
  });

  // Smooth value noise in [-0.5, 0.5] for organic rock and terrain.
  function hash2(x, y) {
    const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
    return s - Math.floor(s);
  }
  function noise2(x, y) {
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    const a = hash2(xi, yi), b = hash2(xi + 1, yi), c = hash2(xi, yi + 1), d = hash2(xi + 1, yi + 1);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v - 0.5;
  }
  POV.noise2 = noise2;

  function lookFor(name) {
    const base = POV.ROOMS[name];
    let def = null;
    for (const [re, d] of POV.DEFAULTS) if (re.test(name)) { def = d; break; }
    const look = Object.assign({ shape: 'cave', palette: 'cave', size: [7, 3.5, 7], props: [] }, def || {}, base || {});
    look.pal = Object.assign({}, POV.PALETTES[look.palette] || POV.PALETTES.cave);
    if (!look.size) look.size = [7, 3.5, 7];
    return look;
  }
  POV.lookFor = lookFor;

  class View {
    constructor(canvas, opts = {}) {
      const THREE = G.THREE;
      if (!THREE) throw new Error('Three.js did not load.');
      this.THREE = THREE;
      this.canvas = canvas;
      this.opts = opts;
      this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: !!opts.preserve });
      const r = this.renderer;
      r.outputColorSpace = THREE.SRGBColorSpace;
      r.toneMapping = THREE.ACESFilmicToneMapping;
      r.toneMappingExposure = 1;
      r.shadowMap.enabled = true;
      r.shadowMap.type = THREE.PCFSoftShadowMap;
      POV.assets.anisotropy = Math.min(16, r.capabilities.getMaxAnisotropy());
      this.pmrem = new THREE.PMREMGenerator(r);
      this.envCache = {};
      this.settings = POV.settings;
      this.settings.detect(r);
      if (opts.preset) this.settings.mode = opts.preset;
      this.gfx = this.settings.values();
      this.settings.onChange((v) => this.applySettings(v));
      this.scene = new THREE.Scene();
      this.camera = new THREE.PerspectiveCamera(70, 1, 0.05, 600);
      this.camera.rotation.order = 'YXZ';
      this.scene.add(this.camera);
      this.yaw = 0;
      this.pitch = -0.05;
      this.roomGroup = new THREE.Group();
      this.scene.add(this.roomGroup);
      this.handGroup = new THREE.Group();
      this.camera.add(this.handGroup);
      this.clickables = [];
      this.animated = [];
      this.t0 = performance.now();
      this.key = '';
      this.flags = {};
      this.swordGlow = 0;
      this.bindInput();
      this.buildComposer();
      this.resize();
      G.addEventListener('resize', () => this.resize());
      this.lastFrame = performance.now();
      const loop = () => {
        this.frame();
        this.raf = requestAnimationFrame(loop);
      };
      this.raf = requestAnimationFrame(loop);
    }

    // ---- graphics pipeline ------------------------------------------------------------------
    pixelRatio() {
      return Math.min(2.5, (G.devicePixelRatio || 1) * (this.gfx.scale || 1));
    }

    resize() {
      const rect = this.canvas.getBoundingClientRect();
      const w = Math.max(1, rect.width), h = Math.max(1, rect.height);
      this.renderer.setPixelRatio(this.pixelRatio());
      this.renderer.setSize(w, h, false);
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      if (this.composer) {
        this.composer.setPixelRatio(this.pixelRatio());
        this.composer.setSize(w, h);
      }
      this.size = [w, h];
    }

    buildComposer() {
      const THREE = this.THREE;
      const v = this.gfx;
      if (this.composer) this.composer.dispose && this.composer.dispose();
      const rect = this.canvas.getBoundingClientRect();
      const w = Math.max(1, rect.width), h = Math.max(1, rect.height);
      const c = new THREE.EffectComposer(this.renderer);
      c.setPixelRatio(this.pixelRatio());
      c.setSize(w, h);
      c.addPass(new THREE.RenderPass(this.scene, this.camera));
      this.aoPass = null;
      if (v.ao) {
        try {
          const ao = new THREE.GTAOPass(this.scene, this.camera, w, h);
          ao.output = THREE.GTAOPass.OUTPUT.Default;
          ao.blendIntensity = 0.9;
          ao.updateGtaoMaterial({ radius: 0.45, distanceExponent: 1.4, thickness: 1.2, scale: 1.1, samples: 12 });
          c.addPass(ao);
          this.aoPass = ao;
        } catch (e) { console.warn('GTAO unavailable', e); }
      }
      this.bloomPass = null;
      if (v.bloom) {
        this.bloomPass = new THREE.UnrealBloomPass(new THREE.Vector2(w, h), 0.42, 0.65, 0.82);
        c.addPass(this.bloomPass);
      }
      c.addPass(new THREE.OutputPass());
      if (v.aa) c.addPass(new THREE.SMAAPass(w * this.pixelRatio(), h * this.pixelRatio()));
      this.gradePass = new THREE.ShaderPass(POV.gradeShader());
      c.addPass(this.gradePass);
      this.composer = c;
      this.applyGrade();
    }

    applySettings(v) {
      const texChanged = !this.gfx || this.gfx.tex !== v.tex || this.gfx.sky !== v.sky || this.gfx.foliage !== v.foliage || this.gfx.particles !== v.particles;
      this.gfx = v;
      this.renderer.shadowMap.enabled = v.shadows !== 'off';
      this.renderer.shadowMap.type = v.shadows === 'soft' ? this.THREE.PCFSoftShadowMap : this.THREE.PCFShadowMap;
      this.renderer.shadowMap.needsUpdate = true;
      this.buildComposer();
      this.resize();
      if (this.snap) {
        this.key = '';
        if (texChanged) this.build(this.snap);
        else this.applyShadows();
      }
      if (this.opts.onSettings) this.opts.onSettings(v);
    }

    applyGrade() {
      if (!this.gradePass) return;
      const mood = this.mood || POV.MOODS.cellar;
      const gr = mood.grade;
      const u = this.gradePass.uniforms;
      const on = this.gfx.grade;
      u.tint.value.set(...(on ? gr.tint : [1, 1, 1]));
      u.saturation.value = on ? gr.saturation : 1;
      u.contrast.value = on ? gr.contrast : 1;
      u.vignette.value = on ? gr.vignette : 0.2;
      u.grain.value = this.gfx.grain ? gr.grain : 0;
      u.chroma.value = on ? gr.chroma : 0;
    }

    // Sky lighting (image-based) for a mood, cached per sky.
    async environment(mood, outdoor, token) {
      const THREE = this.THREE;
      const key = mood.sky || 'cave';
      try {
        if (!this.envCache[key]) {
          const sky = await POV.assets.sky(key, null);
          this.envCache[key] = { env: this.pmrem.fromEquirectangular(sky.hdr).texture };
        }
        if (token !== this.token) return;
        this.scene.environment = this.envCache[key].env;
        if (outdoor) {
          const bgTier = this.gfx.sky || 'bg2k';
          const sky = await POV.assets.sky(key, bgTier);
          if (token !== this.token) return;
          if (sky.background) {
            this.scene.background = sky.background;
            this.scene.backgroundIntensity = 1;
            this.scene.backgroundBlurriness = 0;
          }
        }
        this.setEnvIntensity(outdoor ? 1 : mood.envIntensity ?? 0.12);
      } catch (e) {
        console.warn('sky failed', key, e);
      }
    }

    setEnvIntensity(k) {
      this.roomGroup.traverse((o) => {
        if (!o.material) return;
        for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
          if ('envMapIntensity' in m) m.envMapIntensity = (m.userData.envBase ?? 1) * k;
        }
      });
      this.envK = k;
    }

    // Shared helper for props: a textured physically based material for a w x h metre surface.
    tex(key, w, h, opts = {}) {
      const tier = this.gfx.tex || '1k';
      const k = this.envK;
      return POV.assets.material(key, tier, w, h, opts, (m) => {
        if (k !== undefined) m.envMapIntensity = k;
      });
    }

    applyShadows() {
      const on = this.gfx.shadows !== 'off';
      this.roomGroup.traverse((o) => {
        if (!o.isMesh && !o.isInstancedMesh) return;
        o.castShadow = on && !o.userData.noShadowCast && !(o.material && o.material.transparent);
        o.receiveShadow = on;
      });
      for (const l of this.shadowLights || []) {
        l.castShadow = on && !(l.isPointLight && this.gfx.shadows !== 'soft');
        const size = l.isPointLight ? Math.min(1024, this.gfx.shadowSize / 2) : this.gfx.shadowSize;
        l.shadow.mapSize.set(size, size);
        if (l.shadow.map) { l.shadow.map.dispose(); l.shadow.map = null; }
      }
    }

    // ---- input: drag to look, click to act -------------------------------------------
    bindInput() {
      const c = this.canvas;
      let down = null;
      c.addEventListener('pointerdown', (e) => {
        down = { x: e.clientX, y: e.clientY, yaw: this.yaw, pitch: this.pitch, moved: false };
        c.setPointerCapture(e.pointerId);
      });
      c.addEventListener('pointermove', (e) => {
        if (!down) {
          const hit = this.pick(e);
          c.classList.toggle('hovering', !!hit);
          c.title = hit ? hit.userData.tip || '' : '';
          return;
        }
        const dx = e.clientX - down.x, dy = e.clientY - down.y;
        if (Math.abs(dx) + Math.abs(dy) > 4) down.moved = true;
        if (down.moved) {
          c.classList.add('dragging');
          this.yaw = down.yaw + dx * 0.006;
          this.pitch = Math.max(-1.2, Math.min(1.2, down.pitch + dy * 0.004));
        }
      });
      const up = (e) => {
        c.classList.remove('dragging');
        if (down && !down.moved) {
          const hit = this.pick(e);
          if (hit && this.opts.onCommand) this.opts.onCommand(hit.userData.cmd);
        }
        down = null;
      };
      c.addEventListener('pointerup', up);
      c.addEventListener('pointercancel', () => (down = null));
    }

    turn(d) { this.yaw += d; }

    pick(e) {
      const THREE = this.THREE;
      const r = this.canvas.getBoundingClientRect();
      const p = new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      const ray = new THREE.Raycaster();
      ray.setFromCamera(p, this.camera);
      const hits = ray.intersectObjects(this.clickables, true);
      for (const h of hits) {
        let o = h.object;
        while (o && !o.userData.cmd) o = o.parent;
        if (o) return o;
      }
      return null;
    }

    // ---- state in ----------------------------------------------------------------------
    // snap: World.snapshot(); move: { dir } when the player just walked somewhere
    update(snap, move) {
      this.snap = snap;
      const key = JSON.stringify([
        snap.room, snap.lit, snap.exits.map((e) => [e.dir, e.open]),
        snap.objects.map((o) => [o.id, o.holder, o.open, o.on]),
        snap.scenery.map((o) => [o.id, o.open, o.invisible]),
        snap.vehicle && snap.vehicle.id, snap.lampOn, this.swordGlow, JSON.stringify(this.flags),
        snap.inventory.map((o) => [o.id, o.on]),
      ]);
      if (key === this.key) return;
      const roomChanged = !this.snap0 || this.snap0.room !== snap.room;
      this.key = key;
      this.snap0 = snap;
      if (roomChanged && move && move.dir && DIR_YAW[move.dir] !== undefined) this.yaw = DIR_YAW[move.dir];
      if (roomChanged && this.opts.onFade) this.opts.onFade(() => this.build(snap));
      else this.build(snap);
    }

    // ---- scene construction -------------------------------------------------------------
    clear() {
      const dispose = (o) => {
        o.traverse((c) => {
          if (c.geometry) c.geometry.dispose();
          if (c.material) {
            const ms = Array.isArray(c.material) ? c.material : [c.material];
            ms.forEach((m) => { if (m.map) m.map.dispose(); m.dispose(); });
          }
        });
      };
      dispose(this.roomGroup);
      this.scene.remove(this.roomGroup);
      this.roomGroup = new this.THREE.Group();
      this.scene.add(this.roomGroup);
      for (const c of [...this.handGroup.children]) this.handGroup.remove(c);
      this.clickables = [];
      this.animated = [];
      this.waters = [];
      this.lampLight = null;
      this.lastHole = null;
      this.windowProp = null;
    }

    build(snap) {
      const THREE = this.THREE;
      this.clear();
      this.grue = null;
      this.token = (this.token || 0) + 1;
      const token = this.token;
      const look = lookFor(snap.roomName);
      this.look = look;
      const pal = look.pal;
      const g = this.roomGroup;
      const dark = !snap.lit;
      const outdoor = look.shape === 'outdoor';
      const river = look.shape === 'river';
      const mood = POV.MOODS[look.mood] || POV.MOODS.cellar;
      this.mood = dark ? POV.MOODS.dread : mood;
      this.eye = look.eye || 1.6;
      this.shadowLights = [];
      this.envK = undefined;
      this.applyGrade();

      // ---- light, sky and air -----------------------------------------------------------
      this.scene.environment = null;
      this.renderer.toneMappingExposure = mood.exposure || 1;
      if (dark) {
        this.scene.background = new THREE.Color(0x000000);
        this.scene.fog = new THREE.FogExp2(0x000000, 0.45);
        g.add(new THREE.AmbientLight(0x202830, 0.05));
        this.envK = 0;
      } else {
        const [fogColor, fogDensity] = mood.fog;
        this.scene.fog = new THREE.FogExp2(fogColor, fogDensity);
        const [hs, hg, hi] = mood.hemi;
        g.add(new THREE.HemisphereLight(hs, hg, hi));
        const lampLit = !snap.litRoom && !outdoor && !river;
        if (outdoor || river) {
          this.scene.background = new THREE.Color(fogColor);
          const s = mood.sun || { color: 0xffffff, intensity: 2, elevation: 40, azimuth: 180 };
          const sun = new THREE.DirectionalLight(s.color, s.intensity);
          const el = (s.elevation * Math.PI) / 180, az = (s.azimuth * Math.PI) / 180;
          sun.position.set(Math.cos(el) * Math.sin(az) * 40, Math.sin(el) * 40, Math.cos(el) * Math.cos(az) * 40);
          sun.castShadow = true;
          const sc = sun.shadow.camera;
          sc.left = sc.bottom = -22;
          sc.right = sc.top = 22;
          sc.near = 1;
          sc.far = 120;
          sun.shadow.bias = -0.0004;
          sun.shadow.normalBias = 0.03;
          g.add(sun);
          g.add(sun.target);
          this.shadowLights.push(sun);
        } else {
          this.scene.background = new THREE.Color(fogColor);
          if (lampLit || mood.indoor) {
            // Inside: the room's own light if it has any, otherwise only what you carry.
          }
          if (!lampLit) {
            // A lit room: window light / fluorescent tubes / temple fire, per mood.
            const top = look.size[1] - 0.3;
            if (mood.window) {
              const win = new THREE.SpotLight(mood.window.color, mood.window.intensity, 22, 0.75, 0.6, 1.6);
              win.position.set(look.size[0] / 2 - 0.2, top, 0);
              win.target.position.set(-1, 0, 0.5);
              win.castShadow = true;
              g.add(win, win.target);
              this.shadowLights.push(win);
              const fill = new THREE.PointLight(0xffe0c0, 6, 14, 1.8);
              fill.position.set(-1, top - 0.4, -1);
              g.add(fill);
            } else if (mood.fluorescent) {
              for (const x of [-look.size[0] / 4, look.size[0] / 4]) {
                const tube = new THREE.PointLight(mood.fluorescent.color, mood.fluorescent.intensity / 2, 14, 1.6);
                this.animated.push({ update: (t) => (tube.intensity = (mood.fluorescent.intensity / 2) * (Math.sin(t * 31 + x) > 0.97 ? 0.4 : 1)) });
                tube.position.set(x, top, 0);
                g.add(tube);
                const fixture = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.05, 0.12), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: mood.fluorescent.color, emissiveIntensity: 3 }));
                fixture.position.set(x, top + 0.25, 0);
                g.add(fixture);
              }
            } else {
              const key = new THREE.PointLight(0xfff0d8, 22, 30, 1.4);
              key.position.set(0, top, 0);
              key.castShadow = true;
              g.add(key);
              this.shadowLights.push(key);
            }
          }
          if (lampLit) {
            // Your lamp is the only light: warm, falling off into the dark, casting long shadows.
            const tint = mood.lampTint || 0xffd2a0;
            // Sits just beyond the hand-held lantern, so it lights the room rather than blowing
            // out the lantern's own camera-facing brass.
            const lamp = new THREE.PointLight(tint, 26, 18, 2);
            lamp.position.set(0.48, -0.36, -1.15);
            lamp.castShadow = true;
            lamp.shadow.bias = -0.002;
            this.handGroup.add(lamp);
            this.lampLight = lamp;
            this.shadowLights.push(lamp);
          }
          if (mood.rim) {
            const rim = new THREE.PointLight(mood.rim.color, mood.rim.intensity, 20, 1.5);
            rim.position.set(0, 0.4, look.size[2] / 2 - 1);
            g.add(rim);
            this.animated.push({ update: (t) => (rim.intensity = mood.rim.intensity * (0.8 + Math.sin(t * 2.3) * 0.12 + Math.sin(t * 7.1) * 0.08)) });
          }
        }
        this.environment(mood, outdoor || river, token);
      }

      // ---- geometry ------------------------------------------------------------------------
      if (outdoor) this.buildOutdoor(snap, look);
      else if (river) this.buildRiver(snap, look);
      else this.buildIndoor(snap, look);

      // ---- particles and light shafts --------------------------------------------------------
      if (!dark && mood.particles) {
        const n = Math.round(mood.particles.count * (this.gfx.particles ?? 1));
        const box = outdoor || river ? [24, 6, 24] : [look.size[0], look.size[1], look.size[2]];
        const pts = POV.nature.particles(mood.particles.kind, n, box);
        if (pts) {
          if (outdoor || river) pts.position.y = 0;
          g.add(pts);
          this.particles = pts;
        }
      }
      if (!dark && mood.shafts && !outdoor) {
        for (let i = 0; i < mood.shafts.count; i++) {
          const x = (i - (mood.shafts.count - 1) / 2) * 2.2;
          g.add(POV.nature.shaft(new THREE.Vector3(x * 0.7, look.size[1], -1.5), new THREE.Vector3(x, 0, 0.5), 0.7, mood.shafts.color, 0.14));
        }
      }

      // ---- props (room dressing) -------------------------------------------------------------
      if (!dark) {
        const pctx = { flags: this.flags, snap, tex: (k, w, h, o) => this.tex(k, w, h, o), foliage: this.gfx.foliage ?? 1, view: this };
        for (const spec of look.props || []) {
          const fn = POV.props[spec.type];
          if (!fn) continue;
          try {
            const p = fn(spec, Object.assign({}, look, pal, { size: look.size }), pctx);
            if (p) {
              g.add(p);
              p.traverse((c) => {
                if (c.userData.water) this.waters.push(c);
                if (c.userData.falls) this.animated.push({ update: (t) => (c.material.opacity = 0.7 + Math.sin(t * 6) * 0.05) });
              });
              if (p.userData.window) this.windowProp = p.userData.window;
            }
          } catch (e) {
            console.warn('prop failed', spec.type, e);
          }
        }
        this.updateWindow(snap);
      }

      // Objects and characters
      if (!dark) this.placeObjects(snap, look);
      else this.addGrue();

      // In-hand items: lamp and sword
      this.buildHands(snap);
      this.applyShadows();
      if (this.envK !== undefined) this.setEnvIntensity(this.envK);
      this.applyCamera();
    }

    floorMat(color, rough = 1) {
      return new this.THREE.MeshStandardMaterial({ color, roughness: rough });
    }

    // Surface material from the room's material set (falls back to the flat palette colour).
    surface(look, slot, w, h, fallback, opts = {}) {
      const key = look.mats && look.mats[slot];
      if (!key) return this.floorMat(fallback);
      const tint = look.tint && look.tint[slot];
      return this.tex(key, w, h, Object.assign({ placeholder: fallback, tint }, opts));
    }

    // Exit directions as points on the ground, so grass and trees keep the paths clear.
    pathAvoider(snap, look, R) {
      const pts = [];
      for (const ex of snap.exits) {
        if (ex.kind === 'blocked' || ex.dir === 'up' || ex.dir === 'down') continue;
        const side = this.sideFor(ex.dir, look);
        const v = POV.SIDE[side];
        if (v) pts.push(v);
      }
      return (x, z) => {
        const d = Math.hypot(x, z);
        if (d < 2.2) return true;
        for (const [sx, sz] of pts) {
          const along = x * sx + z * sz;
          const across = Math.abs(x * sz - z * sx);
          if (along > 0 && along < R + 6 && across < 1.4) return true;
        }
        return false;
      };
    }

    buildOutdoor(snap, look) {
      const THREE = this.THREE;
      const pal = look.pal;
      // Ground: a wide disc with gentle rolling height away from where you stand.
      const geo = new THREE.CircleGeometry(160, 96, 0, Math.PI * 2);
      const pos = geo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i), y = pos.getY(i);
        const d = Math.hypot(x, y);
        const hgt = d < 9 ? 0 : (Math.sin(x * 0.08) * Math.cos(y * 0.07) * 1.6 + Math.sin(x * 0.21 + y * 0.13) * 0.5) * Math.min(1, (d - 9) / 20);
        pos.setZ(i, hgt);
      }
      geo.computeVertexNormals();
      const ground = new THREE.Mesh(geo, this.surface(look, 'ground', 320, 320, pal.ground || 0x6a7a4a, { normal: 1.1 }));
      ground.rotation.x = -Math.PI / 2;
      // Up a tree: the ground is far below.
      ground.position.y = (look.eye || 1.6) > 3 ? -(look.eye - 1.6) - 4 : 0;
      ground.userData.noShadowCast = true;
      this.roomGroup.add(ground);
      const R = 7.5;
      const avoid = this.pathAvoider(snap, look, R);
      // Grass where the material set says this is a field or clearing.
      if (look.mats && look.mats.ground === 'grass' && (this.gfx.foliage ?? 1) > 0) {
        const grass = POV.nature.grass(this.gfx.foliage ?? 1, { avoid: (p) => avoid(p.x, p.z), seed: look.name ? look.name.length : 3 });
        if (grass) {
          grass.position.y = ground.position.y;
          this.roomGroup.add(grass);
        }
      } else if (look.mats && look.mats.ground === 'forest_floor' && (this.gfx.foliage ?? 1) > 0) {
        const grass = POV.nature.grass((this.gfx.foliage ?? 1) * 0.35, { avoid: (p) => avoid(p.x, p.z), base: [0.1, 0.12, 0.05], tip: [0.3, 0.34, 0.12], seed: 9 });
        if (grass) this.roomGroup.add(grass);
      }
      this.avoid = avoid;
      for (const ex of snap.exits) {
        if (ex.kind === 'blocked') continue;
        const side = this.sideFor(ex.dir, look);
        let pos;
        if (ex.dir === 'up') pos = new THREE.Vector3(1.6, 3.4, -1.6);
        else if (ex.dir === 'down') pos = new THREE.Vector3(0, 0.02, -2.6);
        else {
          const [sx, sz] = POV.SIDE[side] || POV.SIDE.n;
          pos = new THREE.Vector3(sx * R, 0, sz * R);
          // a trodden path leading off that way
          const path = new THREE.Mesh(new THREE.PlaneGeometry(1.6, R), this.floorMat(0x8a7656));
          path.rotation.x = -Math.PI / 2;
          path.rotation.z = Math.atan2(sx, sz);
          path.position.set((sx * R) / 2, ground.position.y + 0.015, (sz * R) / 2);
          this.roomGroup.add(path);
        }
        this.addExitMarker(ex, pos, side, { outdoor: true });
      }
    }

    buildRiver(snap, look) {
      const THREE = this.THREE;
      const pal = look.pal;
      const water = POV.nature.water(60, 140, { flow: [0, -0.05], color: look.palette === 'reservoir' ? 0x24343a : 0x1d3a44 });
      water.position.y = -0.3;
      this.roomGroup.add(water);
      this.waters.push(water);
      // Muddy banks and canyon walls either side, with a rough, displaced face.
      for (const side of [-1, 1]) {
        const bank = new THREE.Mesh(this.lumpy(20, 140, 24, 0.5, 7 + side), this.surface(look, 'ground', 20, 140, pal.ground || 0x6d5e48));
        bank.rotation.x = -Math.PI / 2;
        bank.position.set(side * 16, -0.05, 0);
        this.roomGroup.add(bank);
        const wall = new THREE.Mesh(this.lumpyWall(140, 34, 1.6, 11 + side), this.surface(look, 'wall', 140, 34, pal.wall || 0x4d4438));
        wall.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2;
        wall.position.set(side * 24, 15, 0);
        this.roomGroup.add(wall);
      }
      const map = Object.assign({ down: 'n', up: 's', land: 'e' }, look.dirMap || {});
      for (const ex of snap.exits) {
        if (ex.kind === 'blocked') continue;
        const side = map[ex.dir] || DIR_SIDE[ex.dir] || 'n';
        const [sx, sz] = POV.SIDE[side];
        const d = ex.dir === 'land' || side === 'e' || side === 'w' ? 6 : 9;
        this.addExitMarker(ex, new THREE.Vector3(sx * d, 0, sz * d), side, { outdoor: true });
      }
    }

    // Assign each exit to a wall. Cardinals go where they say; in/out use the room's dirMap
    // or the first free wall; diagonals sit in the corners.
    sideFor(dir, look, used) {
      if (look.dirMap && look.dirMap[dir]) return look.dirMap[dir];
      if (DIR_SIDE[dir]) return DIR_SIDE[dir];
      if (dir === 'land') return 'e';
      if (used) for (const s of ['n', 'e', 'w', 's']) if (!used.has(s)) return s;
      return dir === 'out' ? 's' : 'n';
    }

    buildIndoor(snap, look) {
      const THREE = this.THREE;
      const pal = look.pal;
      const [W, Hh, D] = look.size;
      const cave = look.shape === 'cave' || look.shape === 'shaft';
      const wallM = (w, h) => this.surface(look, 'wall', w, h, pal.wall || 0x6b6157);
      const floorM = this.surface(look, 'floor', W, D, pal.floor || 0x4f4840);
      const ceilM = this.surface(look, 'ceiling', W, D, pal.ceiling || 0x463f38);
      const g = this.roomGroup;

      // Which walls have openings?
      const used = new Set();
      const plan = [];
      for (const ex of snap.exits) {
        if (ex.kind === 'blocked') continue;
        if (ex.dir === 'up' || ex.dir === 'down') {
          plan.push({ ex, side: ex.dir });
          continue;
        }
        const side = this.sideFor(ex.dir, look, used);
        used.add(side);
        plan.push({ ex, side });
      }
      const bySide = {};
      for (const p of plan) (bySide[p.side] = bySide[p.side] || []).push(p);

      // Floor and ceiling, with holes where up/down exits go.
      const floor = new THREE.Mesh(cave ? this.lumpy(W, D, Math.ceil(W * 3), 0.16, 3) : new THREE.PlaneGeometry(W, D), floorM);
      floor.rotation.x = -Math.PI / 2;
      g.add(floor);
      const ceil = new THREE.Mesh(cave ? this.lumpy(W, D, Math.ceil(W * 3), 0.6, 4) : new THREE.PlaneGeometry(W, D), ceilM);
      ceil.rotation.x = Math.PI / 2;
      ceil.position.y = Hh;
      g.add(ceil);

      if (look.shape === 'round') {
        this.buildRoundWalls(W / 2, Hh, wallM(Math.PI * W, Hh), plan.filter((p) => DIR_SIDE[p.ex.dir] || ['in', 'out', 'land'].includes(p.ex.dir)));
      } else {
        for (const side of ['n', 's', 'e', 'w']) {
          const len = side === 'n' || side === 's' ? W : D;
          // Closed exits (nailed doors, blocked passages) keep a solid wall; doors with a window keep their gap.
          const items = (bySide[side] || []).filter((p) => p.ex.open || (look.windows && look.windows[side]));
          for (const p of bySide[side] || []) if (!items.includes(p)) p.offset = 0;
          const gaps = items.map((p, i) => {
            const offset = items.length === 1 ? 0 : ((i + 0.5) / items.length - 0.5) * len * 0.6;
            p.offset = offset;
            const isWindow = look.windows && look.windows[side] && p.ex.kind === 'door';
            return isWindow
              ? { x: offset, w: 1.2, bottom: 0.9, top: 2.0, window: true }
              : { x: offset, w: Math.min(1.7, len / (items.length + 1)), bottom: 0, top: Math.min(2.4, Hh - 0.25) };
          });
          const wall = this.wallWithGaps(len, Hh, gaps, wallM, cave);
          const [sx, sz] = POV.SIDE[side];
          wall.position.set((sx * W) / 2, 0, (sz * D) / 2);
          wall.rotation.y = POV.faceIn(side);
          g.add(wall);
          // Doorway depth: a short dark tunnel behind each gap.
          for (const gp of gaps) {
            const tunnel = new THREE.Mesh(new THREE.PlaneGeometry(gp.w, gp.top - gp.bottom), POV.charHelpers.mat(0x000000));
            tunnel.position.set(gp.x, (gp.top + gp.bottom) / 2, -1.2);
            wall.add(tunnel);
          }
        }
      }

      // Exit markers
      for (const p of plan) {
        let pos, side = p.side;
        if (p.side === 'up') {
          pos = new THREE.Vector3(0, Hh - 0.02, -Math.min(1.8, D / 3));
          this.addHole(pos, true);
        } else if (p.side === 'down') {
          pos = new THREE.Vector3(0, 0.02, -Math.min(1.8, D / 3));
          this.addHole(pos, false);
        } else if (look.shape === 'round') {
          pos = p.pos;
        } else if (POV.SIDE[p.side] && p.side.length === 2) {
          const [sx, sz] = POV.SIDE[p.side];
          pos = new THREE.Vector3((sx * W) / 2 * 0.98, 0, (sz * D) / 2 * 0.98);
          const corner = new THREE.Mesh(new THREE.PlaneGeometry(1.4, Math.min(2.4, Hh - 0.2)), POV.charHelpers.mat(0x020202));
          corner.position.set(pos.x * 0.92, Math.min(2.4, Hh - 0.2) / 2, pos.z * 0.92);
          corner.rotation.y = POV.faceIn(p.side);
          g.add(corner);
        } else {
          const [sx, sz] = POV.SIDE[p.side];
          const off = p.offset || 0;
          pos = new THREE.Vector3((sx * W) / 2 + (sz ? off * (sz > 0 ? -1 : 1) : 0), 0, (sz * D) / 2 + (sx ? off * (sx > 0 ? 1 : -1) : 0));
        }
        this.addExitMarker(p.ex, pos, side, { indoor: true, height: Hh });
      }
    }

    // Wall of length len along local x, facing +z, with rectangular gaps.
    wallWithGaps(len, h, gaps, m, rough) {
      const THREE = this.THREE;
      const wall = new THREE.Group();
      const t = 0.2;
      const add = (x0, x1, y0, y1) => {
        if (x1 - x0 < 0.01 || y1 - y0 < 0.01) return;
        const geo = rough ? this.lumpyWall(x1 - x0, y1 - y0, 0.35, Math.floor((x0 + 10) * 7)) : new THREE.BoxGeometry(x1 - x0, y1 - y0, t);
        const me = new THREE.Mesh(geo, typeof m === 'function' ? m(x1 - x0, y1 - y0) : m);
        me.position.set((x0 + x1) / 2, (y0 + y1) / 2, rough ? 0 : -t / 2);
        wall.add(me);
      };
      const sorted = gaps.slice().sort((a, b) => a.x - b.x);
      let cursor = -len / 2;
      for (const gp of sorted) {
        const a = gp.x - gp.w / 2, b = gp.x + gp.w / 2;
        add(cursor, a, 0, h);
        add(a, b, gp.top, h);
        if (gp.bottom > 0) add(a, b, 0, gp.bottom);
        cursor = b;
      }
      add(cursor, len / 2, 0, h);
      return wall;
    }

    buildRoundWalls(r, h, m, plan) {
      const THREE = this.THREE;
      const gapA = 0.32;
      const angles = plan.map((p) => {
        const side = this.sideFor(p.ex.dir, this.look);
        const [sx, sz] = POV.SIDE[side] || POV.SIDE.n;
        // CylinderGeometry theta: x = sin(theta), z = cos(theta)
        const th = Math.atan2(sx, sz);
        p.pos = new THREE.Vector3(Math.sin(th) * r * 0.97, 0, Math.cos(th) * r * 0.97);
        return th;
      }).map((a) => (a + Math.PI * 2) % (Math.PI * 2)).sort((a, b) => a - b);
      const segs = [];
      if (!angles.length) segs.push([0, Math.PI * 2]);
      for (let i = 0; i < angles.length; i++) {
        const a = angles[i] + gapA / 2;
        const b = (i + 1 < angles.length ? angles[i + 1] : angles[0] + Math.PI * 2) - gapA / 2;
        if (b > a) segs.push([a, b - a]);
      }
      const mm = m.clone();
      mm.side = THREE.BackSide;
      for (const [start, length] of segs) {
        const cyl = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, Math.max(3, Math.ceil(length * 6)), 1, true, start, length), mm);
        cyl.position.y = h / 2;
        this.roomGroup.add(cyl);
      }
      for (const a of angles) {
        const lintel = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h - 2.4, 4, 1, true, a - gapA / 2, gapA), mm);
        lintel.position.y = 2.4 + (h - 2.4) / 2;
        this.roomGroup.add(lintel);
      }
    }

    lumpy(w, d, seg, amt, seed) {
      const THREE = this.THREE;
      const geo = new THREE.PlaneGeometry(w, d, seg, seg);
      const pos = geo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i), y = pos.getY(i);
        const edge = Math.abs(x) > w / 2 - 0.01 || Math.abs(y) > d / 2 - 0.01;
        pos.setZ(i, edge ? 0 : noise2(x + seed * 13.1, y - seed * 7.3) * amt);
      }
      geo.computeVertexNormals();
      return geo;
    }

    lumpyWall(w, h, amt, seed) {
      const THREE = this.THREE;
      const geo = new THREE.PlaneGeometry(w, h, Math.max(2, Math.round(w * 4)), Math.max(2, Math.round(h * 4)));
      const pos = geo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i), y = pos.getY(i);
        // ragged rock: big bulges plus fine chips, pinned flat at the edges so seams stay closed
        const edge = Math.min(1, (w / 2 - Math.abs(x)) * 2, (h / 2 - Math.abs(y)) * 2);
        pos.setZ(i, -(noise2(x * 0.7 + seed, y * 0.7) * 0.7 + noise2(x * 2.3, y * 2.3 + seed) * 0.3 + 0.5) * amt * Math.max(0, edge));
      }
      geo.computeVertexNormals();
      return geo;
    }

    addHole(pos, ceiling) {
      const THREE = this.THREE;
      const hole = new THREE.Mesh(new THREE.CircleGeometry(0.75, 16), POV.charHelpers.mat(0x020202, { double: true }));
      hole.rotation.x = ceiling ? Math.PI / 2 : -Math.PI / 2;
      hole.position.copy(pos);
      hole.position.y += ceiling ? -0.01 : 0.005;
      hole.userData.hole = true;
      this.roomGroup.add(hole);
      this.lastHole = hole;
    }

    addExitMarker(ex, pos, side, o = {}) {
      const THREE = this.THREE;
      const g = new THREE.Group();
      g.position.copy(pos);
      const closed = !ex.open;
      const col = closed ? 0x9a5a4a : 0xffd88a;
      const label = LABEL[ex.dir] + (closed ? (ex.kind === 'door' ? ` (${ex.doorName}, closed)` : ' (blocked)') : '');
      if (ex.dir === 'up' || ex.dir === 'down') {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.03, 4, 24), POV.charHelpers.mat(col, { e: col, ei: 0.8, op: 0.8 }));
        ring.rotation.x = Math.PI / 2;
        g.add(ring);
        const s = this.labelSprite(label, col);
        s.position.y = ex.dir === 'up' ? -0.5 : 1.0;
        g.add(s);
        this.animated.push({ update: (t) => (ring.material.opacity = 0.45 + Math.sin(t * 2.5) * 0.25) });
      } else {
        const h = o.outdoor ? 2.6 : Math.min(2.4, (o.height || 3) - 0.25);
        // soft glowing threshold: a light curtain filling the doorway
        const curtain = new THREE.Mesh(new THREE.PlaneGeometry(o.outdoor ? 2.2 : 1.4, h), POV.charHelpers.mat(col, { e: col, ei: 0.6, op: 0.12, double: true }));
        curtain.position.y = h / 2;
        curtain.rotation.y = POV.faceIn(side) || 0;
        g.add(curtain);
        const sill = new THREE.Mesh(new THREE.BoxGeometry(o.outdoor ? 2.2 : 1.4, 0.03, 0.12), POV.charHelpers.mat(col, { e: col, ei: 0.9, op: 0.7 }));
        sill.position.y = 0.02;
        sill.rotation.y = curtain.rotation.y;
        g.add(sill);
        const s = this.labelSprite(label, col);
        s.position.y = h + 0.35;
        g.add(s);
        this.animated.push({ update: (t) => (curtain.material.opacity = 0.08 + Math.sin(t * 2 + pos.x) * 0.05) });
      }
      g.userData.cmd = ex.dir === 'land' ? 'land' : ex.dir;
      g.userData.tip = `Go ${ex.dir}${ex.toName && ex.open ? '' : ''}`;
      this.roomGroup.add(g);
      this.clickables.push(g);
      return g;
    }

    labelSprite(text, color = 0xffffff, scale = 1) {
      const THREE = this.THREE;
      const c = document.createElement('canvas');
      const ctx = c.getContext('2d');
      const font = 'bold 44px ui-monospace, Menlo, Consolas, monospace';
      ctx.font = font;
      const w = Math.ceil(ctx.measureText(text).width) + 36;
      c.width = w;
      c.height = 72;
      ctx.font = font;
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      const r = 14;
      ctx.beginPath();
      ctx.moveTo(r, 0); ctx.arcTo(w, 0, w, 72, r); ctx.arcTo(w, 72, 0, 72, r); ctx.arcTo(0, 72, 0, 0, r); ctx.arcTo(0, 0, w, 0, r);
      ctx.fill();
      ctx.fillStyle = '#' + new THREE.Color(color).getHexString();
      ctx.textBaseline = 'middle';
      ctx.fillText(text, 18, 38);
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true, fog: false }));
      const hgt = 0.28 * scale;
      sp.scale.set((hgt * w) / 72, hgt, 1);
      sp.renderOrder = 10;
      return sp;
    }

    updateWindow(snap) {
      const win = this.windowProp;
      if (!win) return;
      const o = snap.scenery.find((s) => s.name === win.userData.windowFor);
      if (win.userData.sash) win.userData.sash.position.y = o && o.open ? 0.45 : 0;
      this.windowProp = null;
    }

    // ---- objects ---------------------------------------------------------------------------
    characterState(o, snap) {
      const kids = (id) => snap.objects.filter((x) => x.holder === id).map((x) => x.name);
      if (o.name === 'troll') {
        const k = kids(o.id);
        return { disarmed: !k.includes('bloody axe'), unconscious: !!this.flags.trollOut, angry: !!this.flags.fighting };
      }
      if (o.name === 'thief') {
        const k = kids(o.id);
        return { hasSack: k.includes('large bag') || true, hasStiletto: k.includes('stiletto'), unconscious: !!this.flags.thiefOut };
      }
      if (o.name === 'cyclops') return { asleep: !!this.flags.cyclopsAsleep };
      return {};
    }

    placeObjects(snap, look) {
      const THREE = this.THREE;
      const g = this.roomGroup;
      const C = POV.characters;
      const CHAR = { troll: C.troll, thief: C.thief, cyclops: C.cyclops, bat: C.bat, 'number of ghosts': () => C.spirits(6), songbird: C.songbird };
      const facing = this.yaw;
      const fwd = (d, lateral = 0) => new THREE.Vector3(-Math.sin(facing) * d + Math.cos(facing) * lateral, 0, -Math.cos(facing) * d - Math.sin(facing) * lateral);
      const indoor = look.shape !== 'outdoor' && look.shape !== 'river';
      const maxR = indoor ? Math.min(look.size[0], look.size[2]) / 2 - 0.6 : 6;
      const clampR = (v) => {
        if (v.length() > maxR) v.setLength(maxR);
        return v;
      };
      const meshes = {};
      let slot = 0;
      let charSlot = 0;
      const fixedSpots = {
        'trophy case': () => { const s = this.sideFor('north', look); const [sx, sz] = POV.SIDE[s === 'n' ? 'e' : 'n']; return { pos: new THREE.Vector3(sx * (look.size[0] / 2 - 0.5), 0, sz * (look.size[2] / 2 - 0.5)), rot: POV.faceIn(s === 'n' ? 'e' : 'n') }; },
        'small mailbox': () => ({ pos: fwd(2.6, -1.4), rot: facing }),
        carpet: () => ({ pos: new THREE.Vector3(0, 0, 0.6), rot: 0 }),
        'trap door': () => ({ pos: new THREE.Vector3(0, 0, -1.6), rot: 0 }),
        grating: () => ({ pos: new THREE.Vector3(0, 0, -1.6), rot: 0 }),
        machine: () => ({ pos: fwd(2.4), rot: facing }),
        basket: () => ({ pos: fwd(2, 1.2), rot: 0 }),
      };
      const vehicleId = snap.vehicle && snap.vehicle.id;
      const tables = [];
      this.roomGroup.traverse((c) => { if (c.userData.surfaceY) tables.push(c); });
      const surfaceCount = new Map();

      // Room-level scenery that should be drawn as meshes (trap door, grating, kitchen window...).
      for (const s of snap.scenery) {
        if (s.invisible) continue;
        if (!['trap door', 'grating'].includes(s.name)) continue;
        const m = POV.items.build(s);
        const downEx = snap.exits.find((e) => e.dir === 'down' || e.dir === 'up');
        const up = downEx && downEx.dir === 'up';
        const spot = this.lastHole ? this.lastHole.position.clone() : new THREE.Vector3(0, 0, -1.6);
        m.position.copy(spot);
        if (up) {
          m.rotation.x = Math.PI;
          m.position.y = look.shape === 'outdoor' ? 3 : look.size[1] - 0.01;
        } else m.position.y = Math.max(0, spot.y - 0.005);
        if (this.lastHole && !s.open) this.lastHole.visible = false;
        m.userData.cmd = `examine ${s.name}`;
        m.userData.tip = s.name;
        g.add(m);
        this.clickables.push(m);
      }

      for (const o of snap.objects) {
        if (CHAR[o.name]) {
          const ch = CHAR[o.name]();
          const pos = clampR(fwd(o.name === 'cyclops' ? 4.2 : o.name === 'number of ghosts' ? 0 : 3.2, charSlot * 1.6 - 0.8 * (charSlot ? 1 : 0)));
          ch.position.copy(pos);
          if (o.name !== 'number of ghosts' && o.name !== 'bat' && o.name !== 'songbird') ch.rotation.y = facing + Math.PI + Math.PI; // face the camera
          if (o.name === 'troll' || o.name === 'thief' || o.name === 'cyclops') ch.rotation.y = Math.atan2(-pos.x, -pos.z);
          if (o.name === 'songbird') ch.position.copy(fwd(2.2, 1.2));
          charSlot++;
          ch.traverse((c) => { c.userData.cmd = `examine ${o.name === 'number of ghosts' ? 'spirits' : o.name}`; });
          ch.userData.cmd = `examine ${o.name === 'number of ghosts' ? 'spirits' : o.name}`;
          ch.userData.tip = o.name;
          const id = o.id;
          this.animated.push({ update: (t, cam) => ch.userData.update && ch.userData.update(t, { camera: cam, state: this.characterState(o, this.snap) }) });
          g.add(ch);
          this.clickables.push(ch);
          meshes[id] = ch;
          continue;
        }
        if (o.holder && CHAR[snap.objects.find((x) => x.id === o.holder)?.name]) continue; // carried by a character
        // Built-in scenery (doors, walls, tables...) is drawn by the room's props, not as loose objects.
        if (o.ndesc && !POV.items.has(o.name)) continue;
        if (o.name === 'sword') o.glow = this.swordGlow;
        const m = POV.items.build(o);
        m.userData.cmd = `examine ${o.name}`;
        m.userData.tip = o.name;
        const holder = o.holder ? meshes[o.holder] : null;
        if (o.id === vehicleId) {
          m.position.set(0, 0, 0);
        } else if (holder && holder.userData.shelves) {
          const n = surfaceCount.get(o.holder) || 0;
          surfaceCount.set(o.holder, n + 1);
          const shelf = holder.userData.shelves[n % 2];
          const local = new THREE.Vector3(-0.8 + Math.floor(n / 2) * 0.32, shelf, 0);
          m.position.copy(holder.localToWorld(local));
          m.rotation.y = holder.rotation.y;
        } else if (holder) {
          const n = surfaceCount.get(o.holder) || 0;
          surfaceCount.set(o.holder, n + 1);
          m.position.copy(holder.position).add(new THREE.Vector3(Math.cos(n * 2.1) * 0.15, (holder.userData.slot ? holder.userData.slot[1] + 0.05 : 0.35), Math.sin(n * 2.1) * 0.15));
          m.scale.multiplyScalar(0.8);
        } else if (fixedSpots[o.name]) {
          const s = fixedSpots[o.name]();
          m.position.copy(s.pos);
          m.rotation.y = s.rot;
        } else if (o.holder === 0 && tables.length && o.depth === 0 && false) {
          // (reserved)
        } else {
          // Kitchen table, altar, pedestal etc. are room props: put objects that the game says are "on" them up top.
          const parentObj = o.holder ? snap.objects.find((x) => x.id === o.holder) : null;
          const tbl = parentObj && tables[0];
          if (tbl) {
            const n = surfaceCount.get('t') || 0;
            surfaceCount.set('t', n + 1);
            m.position.set(tbl.position.x - 0.6 + n * 0.35, tbl.userData.surfaceY, tbl.position.z);
          } else {
            const ang = (slot % 2 ? 1 : -1) * Math.ceil(slot / 2) * 0.42;
            const d = 2.0 + Math.floor(slot / 6) * 0.6;
            const v = clampR(new THREE.Vector3(-Math.sin(facing + ang) * d, 0, -Math.cos(facing + ang) * d));
            m.position.copy(v);
            m.rotation.y = facing + ang * 2;
            slot++;
          }
        }
        // A label so you know what you're looking at.
        if (o.take || m.userData.generic) {
          const lbl = this.labelSprite(o.name, 0xe8e2cc, 0.7);
          const box = new THREE.Box3().setFromObject(m);
          lbl.position.set(m.position.x, (isFinite(box.max.y) ? box.max.y : m.position.y + 0.3) + 0.18, m.position.z);
          lbl.userData.cmd = m.userData.cmd;
          g.add(lbl);
          this.clickables.push(lbl);
        }
        if (m.userData.glow) {
          const l = new THREE.PointLight(m.userData.glow, 2.5, 5, 2);
          l.position.copy(m.position).add(new THREE.Vector3(0, 0.5, 0));
          g.add(l);
        }
        g.add(m);
        this.clickables.push(m);
        meshes[o.id] = m;
      }
    }

    addGrue() {
      const grue = POV.characters.grueEyes();
      this.roomGroup.add(grue);
      this.grue = grue;
      this.animated.push({ update: (t, cam) => grue.userData.update(t, { camera: cam }) });
    }

    // The grue strike: rush in, jaws open, red flash, black. Calls done() once the screen is black.
    grueAttack(overlay, done) {
      const grue = this.grue && this.grue.parent ? this.grue : null;
      if (!grue) {
        // We weren't showing a dark room (e.g. the light failed this very turn): conjure one.
        this.clear();
        this.scene.background = new this.THREE.Color(0x000000);
        this.scene.fog = new this.THREE.Fog(0x000000, 0.5, 3.2);
        this.roomGroup.add(new this.THREE.AmbientLight(0x202830, 0.15));
        this.addGrue();
      }
      this.grue.userData.attack();
      const ms = this.grue.userData.attackDuration * 1000;
      setTimeout(() => overlay.classList.add('red'), ms * 0.78);
      setTimeout(() => {
        overlay.classList.remove('red');
        overlay.classList.add('black');
      }, ms + 260);
      setTimeout(() => done(() => overlay.classList.remove('black')), ms + 900);
    }

    buildHands(snap) {
      const THREE = this.THREE;
      for (const o of snap.inventory) {
        if (o.name === 'brass lantern' || o.name === 'torch') {
          const m = POV.items.build(o);
          m.position.set(0.5, -0.56, -0.9);
          m.scale.setScalar(0.9);
          m.traverse((c) => { if (c.isMesh) { c.castShadow = false; c.userData.noShadowCast = true; } });
          this.handGroup.add(m);
          if (o.on && o.name === 'brass lantern' && snap.lit && !snap.litRoom) {
            // already lit by the scene lamp light
          } else if (o.on) {
            const l = new THREE.PointLight(0xffc070, 4, 6, 2);
            l.position.set(0.4, -0.3, -0.6);
            this.handGroup.add(l);
          }
        }
        if (o.name === 'sword') {
          o.glow = this.swordGlow;
          const m = POV.items.build(o);
          m.rotation.set(0.2, 0, 0.35);
          m.children[0].rotation.set(0, 0, 0);
          m.children[0].position.set(0, 0, 0);
          m.position.set(-0.45, -0.7, -0.8);
          this.handGroup.add(m);
          if (this.swordGlow) {
            const l = new THREE.PointLight(0x5a8aff, this.swordGlow * 2, 4, 2);
            l.position.set(-0.4, -0.3, -0.8);
            this.handGroup.add(l);
          }
        }
      }
    }

    applyCamera() {
      this.camera.position.set(0, this.eye || 1.6, 0);
      this.camera.rotation.set(this.pitch, this.yaw, 0);
    }

    frame() {
      const now = performance.now();
      const dt = Math.min(0.1, (now - this.lastFrame) / 1000);
      this.settings.tick(now - this.lastFrame);
      this.lastFrame = now;
      const t = (now - this.t0) / 1000;
      POV.wind.value = t;
      this.applyCamera();
      for (const a of this.animated) a.update(t, this.camera, dt);
      if (this.particles && this.particles.userData.update) this.particles.userData.update(t, dt);
      for (const w of this.waters || []) {
        const n = w.material && w.material.normalMap;
        if (n && w.userData.flow) n.offset.set(t * w.userData.flow[0], t * w.userData.flow[1]);
        else w.position.y = (w.userData.baseY ??= w.position.y) + Math.sin(t * 0.8) * 0.03;
      }
      if (this.lampLight) {
        // a living flame: small fast flicker over a slow breathing swell
        const base = this.lampLight.userData.base ?? (this.lampLight.userData.base = this.lampLight.intensity);
        this.lampLight.intensity = base * (0.94 + Math.sin(t * 13.3) * 0.025 + Math.sin(t * 7.1) * 0.03 + Math.sin(t * 1.3) * 0.02);
      }
      // bob the in-hand items gently, like a walking hand
      this.handGroup.position.y = Math.sin(t * 1.6) * 0.008;
      this.handGroup.rotation.z = Math.sin(t * 0.8) * 0.006;
      if (this.gradePass) this.gradePass.uniforms.time.value = t;
      this.composer.render(dt);
    }
  }

  POV.View = View;
})(globalThis);
