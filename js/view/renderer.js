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

  // Final color grade in display space: tint, saturation, contrast, vignette, film grain and a
  // touch of chromatic fringing toward the edges in the eerie rooms.
  POV.gradeShader = () => ({
    uniforms: {
      tDiffuse: { value: null },
      tint: { value: new G.THREE.Vector3(1, 1, 1) },
      saturation: { value: 1 }, contrast: { value: 1 }, vignette: { value: 0.3 }, grain: { value: 0 },
      chroma: { value: 0 }, time: { value: 0 }, flash: { value: 0 },
      ink: { value: 0 }, inkGain: { value: 1 }, resolution: { value: new G.THREE.Vector2(1280, 720) }, dpr: { value: 1 },
    },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      uniform sampler2D tDiffuse; uniform vec3 tint; uniform float saturation, contrast, vignette, grain, chroma, time, flash;
      uniform float ink, inkGain, dpr; uniform vec2 resolution;
      varying vec2 vUv;
      float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      float lum(vec3 c){ return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
      float tap(vec2 o){ return lum(texture2D(tDiffuse, vUv + o / resolution).rgb); }
      void main(){
        vec2 d = vUv - 0.5; float r = length(d);
        if (ink > 0.5) {
          // Ink style: black ink on paper. Outlines from a Sobel filter, tone from layered hatching.
          float w = 1.4 * dpr;
          float tl = tap(vec2(-w, w)), tm = tap(vec2(0.0, w)), tr = tap(vec2(w, w));
          float ml = tap(vec2(-w, 0.0)), mr = tap(vec2(w, 0.0));
          float bl = tap(vec2(-w, -w)), bm = tap(vec2(0.0, -w)), br = tap(vec2(w, -w));
          float gx = -tl - 2.0 * ml - bl + tr + 2.0 * mr + br;
          float gy = -tl - 2.0 * tm - tr + bl + 2.0 * bm + br;
          float edge = smoothstep(0.3, 0.6, length(vec2(gx, gy)) * inkGain);
          vec3 src = texture2D(tDiffuse, vUv).rgb;
          vec2 fc = vUv * resolution / dpr;
          // tone comes from a blurred copy, so surface texture doesn't turn into speckle
          float b2 = 3.5 * dpr;
          float soft = (lum(src) * 2.0 + tl + tm + tr + ml + mr + bl + bm + br
            + tap(vec2(-b2, 0.0)) + tap(vec2(b2, 0.0)) + tap(vec2(0.0, -b2)) + tap(vec2(0.0, b2))) / 14.0;
          float L = clamp(pow(soft * inkGain, 0.85), 0.0, 1.0);
          L += (hash(floor(fc / 5.0)) - 0.5) * 0.035; // a slight wobble so hatching breaks up like a pen
          float dark = 0.0;
          if (L < 0.52) dark = max(dark, step(0.62, fract((fc.x + fc.y) / 7.0)));
          if (L < 0.33) dark = max(dark, step(0.62, fract((fc.x - fc.y) / 7.0)));
          if (L < 0.17) dark = 1.0;
          dark = max(dark, edge);
          vec3 paper = vec3(0.93, 0.89, 0.8) * (0.955 + 0.045 * hash(fc + 3.7));
          // color: a flat wash in the scene's own hue, stepped into a few tones like printed ink
          vec3 hue = clamp(src / max(lum(src), 0.05), 0.0, 2.2);
          float Lq = floor(L * 4.0 + 0.5) / 4.0;
          vec3 wash = paper * clamp(hue * (0.3 + 0.8 * Lq), 0.0, 1.25);
          wash = mix(vec3(lum(wash)), wash, 0.85);
          // the ink itself is a deep shade of the local color, never flat black
          vec3 inkc = mix(vec3(0.07, 0.06, 0.07), hue * 0.11, 0.55);
          vec3 col = mix(wash, inkc, dark * 0.86);
          col *= 1.0 - 0.3 * smoothstep(0.4, 0.95, r);
          col = mix(col, vec3(0.6, 0.02, 0.01), flash);
          gl_FragColor = vec4(col, 1.0);
          return;
        }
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
    // each game has its own table of hand-set rooms (js/data/rooms3d.js for Zork I,
    // js/data/rooms3d-zork23.js for II and III); anything missing falls back to the room-name rules
    const game = POV.GAME && POV.GAME.id;
    const table = !game || game === 'zork1' ? POV.ROOMS : (POV.ROOMS_BY_GAME && POV.ROOMS_BY_GAME[game]) || {};
    const base = table[name];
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
      if (opts.style) this.settings.style = opts.style;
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
        if (!this.paused) this.frame(); // paused while the map is showing instead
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
      if (this.gradePass) {
        const pr = this.pixelRatio();
        this.gradePass.uniforms.resolution.value.set(w * pr, h * pr);
        this.gradePass.uniforms.dpr.value = pr;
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
          // glows and light cones are not solid: keep them out of the depth and normals the pass works from
          const hideLines = ao.overrideVisibility.bind(ao);
          ao.overrideVisibility = () => { hideLines(); this.scene.traverse((o) => { if (o.isSprite || o.userData.noAO) o.visible = false; }); };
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
      // Ink style: lamp-lit rooms get their tones lifted so the lit pool reads on paper
      u.ink.value = this.gfx.style === 'ink' ? 1 : 0;
      // a room can ask to be drawn darker or lighter than its mood (look.bright, 1 = as the mood says)
      const bright = (this.look && this.look.bright) || 1;
      u.inkGain.value = (mood.inkGain ?? (mood.indoor ? 1.55 : 0.98)) * bright;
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

    // Shared helper for props: a textured physically based material for a w x h meter surface.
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
        this.lookTo = null;
        c.setPointerCapture(e.pointerId);
      });
      c.addEventListener('pointermove', (e) => {
        if (!down) {
          const hit = this.pick(e);
          c.classList.toggle('hovering', !!hit);
          c.title = '';
          this.setHover(hit);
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
      if (roomChanged && POV.villains) POV.villains.enterRoom();
      this.entering = roomChanged;
      if (roomChanged && this.autoPitch) { this.pitch = -0.05; this.autoPitch = false; this.lookTo = null; }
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
      this.gaps = [];
      this.hovered = null;
      POV.nature.swaying = [];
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
      this.renderer.toneMappingExposure = (mood.exposure || 1) * (dark ? 1 : look.bright || 1);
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
            // The horror rooms get a smaller, weaker pool of lantern light.
            const horror = ['dread', 'infernal'].includes(mood.key || look.mood);
            const lamp = new THREE.PointLight(tint, horror ? 19 : 26, horror ? 11 : 18, 2);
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

      // Real CC0 models: furniture, rocks, plants, and rock-face cave walls
      if (!dark) this.placeModels(snap, look, token);

      // Objects and characters
      if (!dark) this.placeObjects(snap, look);
      else this.addGrue();

      // In-hand items: lamp and sword
      this.buildHands(snap);
      this.applyShadows();
      if (this.envK !== undefined) this.setEnvIntensity(this.envK);
      if (POV.villains) POV.villains.afterBuild(this, snap);
      if (this.onBuilt) this.onBuilt(snap, look);
      this.applyCamera();
    }

    floorMat(color, rough = 1) {
      return new this.THREE.MeshStandardMaterial({ color, roughness: rough });
    }

    // Surface material from the room's material set (falls back to the flat palette color).
    surface(look, slot, w, h, fallback, opts = {}) {
      const key = look.mats && look.mats[slot];
      if (!key) return this.floorMat(fallback);
      // Default grading per material so scans sit right under each mood's light:
      // the meadow grass greener and deeper, the forest floor less bleached.
      const DEFAULT_TINT = { grass: 0x8fae6a, forest_floor: 0x9a9284, sand: 0xd8cbb0 };
      const tint = (look.tint && look.tint[slot]) || DEFAULT_TINT[key];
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
          const path = new THREE.Mesh(new THREE.PlaneGeometry(1.2, R), this.tex('sand', 1.2, R, { placeholder: 0x8a7656, tint: 0xb8a488 }));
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
          for (const gp of gaps) this.gaps.push({ side, x: gp.x, w: gp.w });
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

    // ---- CC0 models ------------------------------------------------------------------------
    // look.models entries:
    //   { m: 'sofa', at: [x, z], rot: degrees, h: target height (m) | scale, y, side: 'n' (against that wall) }
    //   { m: ['mossy_rocks_a', 'boulder'], scatter: n, inner, outer, h: [min, max], side, seed }
    // Caves also get walls lined with scanned rock faces (look.rockWalls !== false).
    placeModels(snap, look, token) {
      const specs = (look.models || []).slice();
      const indoor = look.shape !== 'outdoor' && look.shape !== 'river';
      if ((look.shape === 'cave' || look.shape === 'shaft') && look.rockWalls !== false) specs.push(...this.rockWallSpecs(look));
      let i = 0;
      for (const spec of specs) {
        if (spec.scatter) {
          const keys = Array.isArray(spec.m) ? spec.m : [spec.m];
          const r = POV.charHelpers.rand(spec.seed || (look.name || '').length * 31 + i * 7 + 3);
          const half = indoor ? Math.min(look.size[0], look.size[2]) / 2 - 0.5 : 0;
          const inner = spec.inner ?? (indoor ? half * 0.6 : 5);
          const outer = spec.outer ?? (indoor ? half : 22);
          const sideV = spec.side && POV.SIDE[spec.side];
          let placed = 0, tries = 0;
          while (placed < spec.scatter && tries++ < spec.scatter * 25) {
            let a = r() * Math.PI * 2;
            if (sideV) a = Math.atan2(sideV[1], sideV[0]) + (r() - 0.5) * 1.6;
            const d = inner + r() * (outer - inner);
            const x = Math.cos(a) * d, z = Math.sin(a) * d;
            if (!indoor && this.avoid && this.avoid(x, z)) continue;
            if (Math.hypot(x, z) < 1.6) continue;
            const hr = Array.isArray(spec.h) ? spec.h : [spec.h || 0.6, spec.h || 0.6];
            this.spawnModel(keys[Math.floor(r() * keys.length)], { at: [x, z], rot: r() * 360, h: hr[0] + r() * (hr[1] - hr[0]), y: spec.y, sink: spec.sink }, look, token);
            placed++;
          }
        } else this.spawnModel(spec.m, spec, look, token);
        i++;
      }
    }

    // Line the cave walls with rock faces, leaving the doorways open.
    rockWallSpecs(look) {
      const [W, H, D] = look.size;
      const out = [];
      const r = POV.charHelpers.rand((look.name || 'cave').length * 97);
      for (const side of ['n', 's', 'e', 'w']) {
        const len = side === 'n' || side === 's' ? W : D;
        const gaps = this.gaps.filter((g) => g.side === side);
        const step = 1.9;
        for (let t = -len / 2 + 0.8; t <= len / 2 - 0.8; t += step) {
          if (gaps.some((g) => Math.abs(t - g.x) < g.w / 2 + 0.75)) continue;
          const [sx, sz] = POV.SIDE[side];
          // position along the wall (local x runs along the wall, see wallWithGaps)
          const along = side === 'n' ? t : side === 's' ? -t : side === 'e' ? t : -t;
          const x = sx ? (sx * W) / 2 - sx * 0.25 : along;
          const z = sz ? (sz * D) / 2 - sz * 0.25 : (side === 'e' ? along : along);
          out.push({ m: r() > 0.5 ? 'rock_face_a' : 'rock_face_b', at: [x, z], faceSide: side, h: H * (1.05 + r() * 0.25), rot: r() * 40 - 20, rockWall: true, tint: look.rockTint });
        }
      }
      return out;
    }

    spawnModel(key, spec, look, token) {
      const THREE = this.THREE;
      POV.assets.model(key).then((src) => {
        if (token !== this.token) return;
        const m = src.clone(true);
        const size = src.userData.size;
        const holder = new THREE.Group();
        // rock faces are scanned lying flat: stand them up so their broad side faces the room
        if (spec.rockWall && size.y < Math.max(size.x, size.z) * 0.6) m.rotation.x = -Math.PI / 2;
        holder.add(m);
        const box = new THREE.Box3().setFromObject(holder);
        const s = box.getSize(new THREE.Vector3());
        let k = spec.scale ?? (spec.h ? spec.h / Math.max(0.01, s.y) : 1);
        // rock faces lining a cave: never wider than one wall segment, so they can't block the room
        if (spec.rockWall) k = Math.min(k, 2.4 / Math.max(0.01, Math.max(s.x, s.z)));
        holder.scale.setScalar(k);
        // sit it on the floor (optionally sunk a little into the ground)
        const minY = box.min.y * k;
        let y = (spec.y ?? 0) - minY - (spec.sink ? s.y * k * spec.sink : 0);
        let x = spec.at ? spec.at[0] : 0, z = spec.at ? spec.at[1] : 0;
        let rotY = ((spec.rot || 0) * Math.PI) / 180;
        const wallSide = spec.side || spec.faceSide;
        if (wallSide && POV.SIDE[wallSide]) {
          rotY += POV.faceIn(wallSide);
          if (spec.side && look.size) {
            const [sx, sz] = POV.SIDE[wallSide];
            const depth = Math.min(s.x, s.z) * k;
            if (sx) x = sx * (look.size[0] / 2 - depth / 2 - 0.08);
            if (sz) z = sz * (look.size[2] / 2 - depth / 2 - 0.08);
          }
        }
        if (spec.hang && look.size) y = look.size[1] - s.y * k - (box.min.y * k) - 0.02 + (spec.y || 0);
        if (spec.rockWall && POV.SIDE[spec.faceSide]) {
          // push the rock back into the wall by part of its depth
          const [sx2, sz2] = POV.SIDE[spec.faceSide];
          const depth = Math.min(s.x, s.z) * k;
          x += sx2 * depth * 0.2;
          z += sz2 * depth * 0.2;
        }
        holder.position.set(x, y, z);
        holder.rotation.y = rotY;
        if (spec.tint) holder.traverse((o) => { if (o.isMesh) { o.material = o.material.clone(); o.material.color.multiply(new THREE.Color(spec.tint)); } });
        const on = this.gfx.shadows !== 'off';
        holder.traverse((o) => {
          if (!o.isMesh) return;
          o.castShadow = on;
          o.receiveShadow = on;
          if (o.material && 'envMapIntensity' in o.material && this.envK !== undefined) o.material.envMapIntensity = this.envK;
        });
        if (spec.light) {
          const l = new THREE.PointLight(spec.light.color || 0xffc070, spec.light.intensity || 6, spec.light.distance || 8, 2);
          l.position.set(0, s.y * k * (spec.light.at ?? 0.5), 0);
          holder.add(l);
        }
        this.roomGroup.add(holder);
      }).catch((e) => console.warn('model failed', key, e));
    }

    // Exits: the opening itself is the cue. A faint worn path / chevron on the ground and an
    // invisible hit box make it clickable; its label only appears while you hover it.
    addExitMarker(ex, pos, side, o = {}) {
      const THREE = this.THREE;
      const g = new THREE.Group();
      g.position.copy(pos);
      const closed = !ex.open;
      const col = closed ? 0xc87a6a : 0xffe2b0;
      const label = LABEL[ex.dir] + (closed ? (ex.kind === 'door' ? ` (${ex.doorName}, closed)` : ' (blocked)') : '');
      const hitMat = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
      const s = this.labelSprite(label, col, 0.8);
      s.visible = false;
      g.userData.label = s;
      if (ex.dir === 'up' || ex.dir === 'down') {
        const hit = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.8, 0.4, 12), hitMat);
        g.add(hit);
        s.position.y = ex.dir === 'up' ? -0.5 : 1.0;
      } else {
        const h = o.outdoor ? 2.6 : Math.min(2.4, (o.height || 3) - 0.25);
        const hit = new THREE.Mesh(new THREE.BoxGeometry(o.outdoor ? 2.4 : 1.5, h, 0.6), hitMat);
        hit.position.y = h / 2;
        hit.rotation.y = POV.faceIn(side) || 0;
        g.add(hit);
        // a barely-there chevron on the ground, brighter on hover
        const shape = new THREE.Shape();
        shape.moveTo(-0.28, -0.1);
        shape.lineTo(0, 0.12);
        shape.lineTo(0.28, -0.1);
        shape.lineTo(0.28, -0.02);
        shape.lineTo(0, 0.2);
        shape.lineTo(-0.28, -0.02);
        const chev = new THREE.Mesh(new THREE.ShapeGeometry(shape), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.12, depthWrite: false }));
        chev.rotation.x = -Math.PI / 2;
        chev.rotation.z = (POV.faceIn(side) || 0) + Math.PI;
        chev.position.y = 0.02;
        chev.userData.noShadowCast = true;
        g.add(chev);
        g.userData.chevron = chev;
        s.position.y = h + 0.3;
      }
      g.add(s);
      g.userData.cmd = ex.dir === 'land' ? 'land' : ex.dir;
      g.userData.exit = ex;
      g.userData.tip = label;
      this.roomGroup.add(g);
      this.clickables.push(g);
      return g;
    }

    // Show the hovered thing's label (and brighten its chevron); hide the previous one.
    setHover(obj) {
      if (this.hovered === obj) return;
      const prev = this.hovered;
      if (prev) {
        if (prev.userData.label) prev.userData.label.visible = false;
        if (prev.userData.chevron) prev.userData.chevron.material.opacity = 0.12;
      }
      this.hovered = obj;
      if (obj) {
        if (obj.userData.label) obj.userData.label.visible = true;
        if (obj.userData.chevron) obj.userData.chevron.material.opacity = 0.45;
      }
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
      const k = o.carrying || snap.objects.filter((x) => x.holder === o.id).map((x) => x.name);
      if (o.name === 'troll') return { disarmed: !k.includes('bloody axe'), unconscious: !!this.flags.trollOut };
      if (o.name === 'thief') return { hasSack: k.includes('large bag'), hasStiletto: k.includes('stiletto'), unconscious: !!this.flags.thiefOut };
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
        // the rug lies over the trap door until it is moved, then it sits to one side
        carpet: () => ({ pos: floorHole ? floorHole.clone().add(new THREE.Vector3(trapShown ? 2.3 : 0, -floorHole.y, trapShown ? 0.4 : 0)) : new THREE.Vector3(0, 0, 0.6), rot: trapShown ? 0.25 : 0 }),
        'trap door': () => ({ pos: floorHole ? floorHole.clone().setY(0) : new THREE.Vector3(0, 0, -1.6), rot: 0 }),
        // the leaves hide the grating until they are moved, then lie heaped beside it
        'pile of leaves': () => {
          const hasGrating = snap.scenery.some((x) => x.name === 'grating');
          if (!hasGrating) return { pos: fwd(2.4), rot: 0 };
          const spot = floorHole ? floorHole.clone().setY(0) : new THREE.Vector3(0, 0, -1.6); // where the grating is drawn
          return { pos: spot.add(new THREE.Vector3(gratingShown ? 1.7 : 0, 0, gratingShown ? 0.6 : 0)), rot: 0 };
        },
        grating: () => ({ pos: new THREE.Vector3(0, 0, -1.6), rot: 0 }),
        machine: () => ({ pos: fwd(2.4), rot: facing }),
        basket: () => ({ pos: fwd(2, 1.2), rot: 0 }),
      };
      const floorHole = this.lastHole && this.lastHole.rotation.x < 0 ? this.lastHole.position : null;
      const trapShown = snap.objects.some((x) => x.name === 'trap door');
      const gratingShown = snap.scenery.some((x) => x.name === 'grating' && !x.invisible);
      // A trap door draws its own opening; one still hidden under the rug (or a grating still under
      // its leaves) leaves no hole at all.
      if (floorHole && (trapShown || snap.objects.some((x) => x.name === 'carpet') || (!gratingShown && snap.objects.some((x) => x.name === 'pile of leaves')))) this.lastHole.visible = false;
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
          if (o.name === 'troll' || o.name === 'thief' || o.name === 'cyclops') {
            // Horror staging: stand at the edge of the lantern's reach, lit mostly from behind.
            const dread = ['dread', 'eerie', 'infernal'].includes(look.mood);
            if (dread) pos.setLength(Math.min(maxR, o.name === 'cyclops' ? 5.2 : 4.3));
            // In their own rooms the villains have a set place: the troll bars his passage, the
            // cyclops stands at the foot of the stairs, the thief waits in the far corner.
            const set = look.villain && look.villain[o.name];
            if (set) {
              pos.set(set[0], 0, set[1]);
              // ...and the view turns to find them: at once on the way in, slowly if they arrive later
              const to = { yaw: Math.atan2(-pos.x, -pos.z), pitch: Math.max(-0.05, Math.min(0.45, Math.atan2((ch.userData.height || 2) * 0.66 - (this.eye || 1.6), pos.length()))) };
              if (this.entering) { this.yaw = to.yaw; this.pitch = to.pitch; } else if (!POV.villains.seen[o.name + ':turned']) this.lookTo = to;
              POV.villains.seen[o.name + ':turned'] = true;
              this.autoPitch = true;
            }
            ch.position.copy(pos);
            ch.rotation.y = Math.atan2(-pos.x, -pos.z);
            const rimColor = look.mood === 'infernal' ? 0xff4a1a : dread ? 0x8fb0ff : 0xffe0c0;
            const rimBase = dread ? 42 : 18;
            const rim = new THREE.SpotLight(rimColor, rimBase, 9, 0.6, 0.7, 1.6);
            const behind = pos.clone().setLength(pos.length() + 2.2);
            rim.position.set(behind.x, (ch.userData.height || 2) + 1.2, behind.z);
            rim.target = ch;
            g.add(rim);
            // a slow breathing swell in the rim light keeps the silhouette alive
            this.animated.push({ update: (t) => (rim.intensity = rimBase * (0.85 + Math.sin(t * 0.9) * 0.15)) });
          }
          if (o.name === 'songbird') ch.position.copy(fwd(2.2, 1.2));
          charSlot++;
          ch.traverse((c) => { c.userData.cmd = `examine ${o.name === 'number of ghosts' ? 'spirits' : o.name}`; });
          ch.userData.cmd = `examine ${o.name === 'number of ghosts' ? 'spirits' : o.name}`;
          ch.userData.tip = o.name;
          ch.userData.obj = o;
          const clbl = this.labelSprite(o.name === 'number of ghosts' ? 'spirits' : o.name, 0xe8e2cc, 0.8);
          clbl.position.set(pos.x, (ch.userData.height || 2) + 0.4, pos.z);
          clbl.visible = false;
          ch.userData.label = clbl;
          g.add(clbl);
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
        m.userData.obj = o;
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
          // name tag, shown only while hovering the object
          const lbl = this.labelSprite(o.name, 0xe8e2cc, 0.7);
          const box = new THREE.Box3().setFromObject(m);
          lbl.position.set(m.position.x, (isFinite(box.max.y) ? box.max.y : m.position.y + 0.3) + 0.18, m.position.z);
          lbl.visible = false;
          m.userData.label = lbl;
          g.add(lbl);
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
        const kind = (POV.GAME && POV.GAME.items && POV.GAME.items[o.name]) || o.name; // another game's name for the same thing
        if (kind === 'brass lantern' || kind === 'torch') {
          const m = POV.items.build(Object.assign({ held: true }, o));
          m.position.set(0.4, -0.62, -0.95);
          m.scale.setScalar(kind === 'torch' ? 0.5 : 0.85);
          m.traverse((c) => { if (c.isMesh) { c.castShadow = false; c.userData.noShadowCast = true; } });
          this.handGroup.add(m);
          if (o.on && kind === 'brass lantern' && snap.lit && !snap.litRoom) {
            // already lit by the scene lamp light
          } else if (o.on) {
            const l = new THREE.PointLight(0xffc070, 4, 6, 2);
            l.position.set(0.4, -0.3, -0.6);
            this.handGroup.add(l);
          }
        }
        const foe = snap.objects.some((x) => ['troll', 'thief', 'cyclops'].includes(x.name));
        if (o.name === 'sword' && (foe || this.swordGlow)) {
          // held upright in the left hand, blade catching the light
          const m = POV.arms.sword({ held: true, noShadow: true, glow: this.swordGlow });
          m.rotation.set(0.25, 0, 0.3);
          m.position.set(-0.4, -0.95, -0.85);
          this.handGroup.add(m);
          if (this.swordGlow) {
            const l = new THREE.PointLight(0x5a8aff, this.swordGlow * 2, 4, 2);
            l.position.set(-0.4, -0.3, -0.8);
            this.handGroup.add(l);
          }
        }
      }
    }

    // A small JPEG of the current view (for save cards). Returns '' if the browser refuses.
    thumbnail(w = 224, h = 126) {
      try {
        this.composer.render(0);
        const c = document.createElement('canvas');
        c.width = w;
        c.height = h;
        const src = this.canvas, k = Math.max(w / src.width, h / src.height);
        const sw = w / k, sh = h / k;
        c.getContext('2d').drawImage(src, (src.width - sw) / 2, (src.height - sh) / 2, sw, sh, 0, 0, w, h);
        return c.toDataURL('image/jpeg', 0.62);
      } catch (e) {
        return '';
      }
    }

    applyCamera() {
      if (this.rp && this.rp.active) return this.rp.applyCamera(this.camera);
      this.camera.position.set(0, this.eye || 1.6, 0);
      if (this.lookTo) {
        const dy = Math.atan2(Math.sin(this.lookTo.yaw - this.yaw), Math.cos(this.lookTo.yaw - this.yaw));
        this.yaw += dy * 0.06;
        this.pitch += (this.lookTo.pitch - this.pitch) * 0.06;
        if (Math.abs(dy) < 0.01) this.lookTo = null;
      }
      this.camera.rotation.set(this.pitch, this.yaw, 0);
    }

    frame() {
      const now = performance.now();
      const dt = Math.min(0.1, (now - this.lastFrame) / 1000);
      this.settings.tick(now - this.lastFrame);
      this.lastFrame = now;
      const t = (now - this.t0) / 1000;
      POV.wind.value = t;
      POV.nature.updateSway(t);
      if (this.rp && this.rp.active) this.rp.update(dt, t);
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
