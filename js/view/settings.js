// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Sachin Shankar. Part of POVork; see LICENSE and NOTICE.
// Graphics settings: presets, individual switches, hardware auto-detection and an adaptive
// frame-rate governor. Persists to localStorage when it can.
(function (G) {
  'use strict';
  const POV = (G.POV = G.POV || {});
  const KEY = 'povork.graphics.v2';

  const ORDER = ['low', 'medium', 'high', 'ultra'];
  const PRESETS = {
    low: { tex: '1k', scale: 0.6, shadows: 'off', shadowSize: 512, ao: false, bloom: false, aa: false, grade: true, grain: false, foliage: 0.25, particles: 0.3, sky: 'bg2k' },
    medium: { tex: '1k', scale: 0.8, shadows: 'hard', shadowSize: 1024, ao: false, bloom: true, aa: true, grade: true, grain: true, foliage: 0.5, particles: 0.6, sky: 'bg2k' },
    high: { tex: '2k', scale: 1.0, shadows: 'soft', shadowSize: 2048, ao: true, bloom: true, aa: true, grade: true, grain: true, foliage: 0.8, particles: 0.85, sky: 'bg4k' },
    ultra: { tex: '2k', scale: 1.25, shadows: 'soft', shadowSize: 4096, ao: true, bloom: true, aa: true, grade: true, grain: true, foliage: 1.0, particles: 1.0, sky: 'bg4k' },
  };
  const LABELS = {
    tex: 'Textures', scale: 'Render scale', shadows: 'Shadows', shadowSize: 'Shadow detail', ao: 'Ambient occlusion',
    bloom: 'Bloom', aa: 'Anti-aliasing', grade: 'Color grading', grain: 'Film grain', foliage: 'Foliage density', particles: 'Particles',
    sky: 'Sky resolution',
  };

  function load() {
    try {
      const s = JSON.parse(G.localStorage.getItem(KEY) || 'null');
      if (s && typeof s === 'object') return s;
    } catch (e) { /* storage blocked: defaults */ }
    return null;
  }

  const S = {
    ORDER, PRESETS, LABELS,
    mode: 'auto', // 'auto' or a preset name
    autoPreset: 'high',
    overrides: {},
    listeners: [],
    hardware: null,

    init() {
      const s = load();
      if (s) {
        this.mode = s.mode || 'auto';
        this.overrides = s.overrides || {};
        if (s.autoPreset) this.autoPreset = s.autoPreset;
        if (s.style) this.style = s.style;
      }
    },
    save() {
      try { G.localStorage.setItem(KEY, JSON.stringify({ mode: this.mode, overrides: this.overrides, autoPreset: this.autoPreset, style: this.style })); } catch (e) { /* ignore */ }
    },
    preset() { return this.mode === 'auto' ? this.autoPreset : this.mode; },
    // style ('ink', the default, or 'realistic') is independent of the quality preset
    style: 'ink',
    values() { return Object.assign({ style: this.style }, PRESETS[this.preset()], this.overrides); },
    setStyle(st) {
      this.style = st;
      this.save();
      this.emit();
    },
    set(mode) {
      this.mode = mode;
      this.overrides = {};
      this.save();
      this.emit();
    },
    override(k, v) {
      this.overrides[k] = v;
      this.save();
      this.emit();
    },
    onChange(fn) { this.listeners.push(fn); },
    emit() { for (const fn of this.listeners) fn(this.values()); },

    // First guess from the hardware. Discrete GPUs start at Ultra/High, integrated at Medium,
    // software renderers and low-memory devices at Low.
    detect(renderer) {
      const gl = renderer.getContext();
      let gpu = '';
      try {
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        gpu = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
      } catch (e) { gpu = ''; }
      const g = String(gpu).toLowerCase();
      const mem = G.navigator.deviceMemory || 8;
      const cores = G.navigator.hardwareConcurrency || 4;
      const maxTex = gl.getParameter(gl.MAX_TEXTURE_SIZE);
      const mobile = /android|iphone|ipad|mobile/i.test(G.navigator.userAgent);
      let pick;
      if (/swiftshader|llvmpipe|software|basic render/.test(g)) pick = 'low';
      else if (/rtx|radeon rx|rx [5-9]\d{3}|geforce gtx 1[0-9]{3}|geforce rtx|arc a\d|apple m[1-9] (pro|max|ultra)/.test(g)) pick = 'ultra';
      else if (/apple m[1-9]|apple gpu|radeon|geforce|nvidia/.test(g)) pick = 'high';
      else if (/intel|iris|uhd|adreno|mali|powervr/.test(g)) pick = mobile ? 'low' : 'medium';
      else pick = 'medium';
      if (mem <= 2 || cores <= 2 || maxTex < 4096) pick = 'low';
      else if (mobile && ORDER.indexOf(pick) > 1) pick = 'medium';
      this.hardware = { gpu, mem, cores, maxTex, mobile, guess: pick };
      if (!load() || !load().autoPreset) this.autoPreset = pick;
      return pick;
    },

    // Adaptive governor: called every frame with the frame time in ms. Only acts in Auto mode.
    _acc: { t: 0, frames: 0, slow: 0, fast: 0 },
    tick(dt) {
      if (this.mode !== 'auto' || document.hidden) return;
      const a = this._acc;
      a.t += dt;
      a.frames++;
      if (a.t < 1000) return;
      const fps = (a.frames * 1000) / a.t;
      a.t = 0;
      a.frames = 0;
      this.fps = fps;
      if (fps < 45) { a.slow++; a.fast = 0; } else if (fps > 58) { a.fast++; a.slow = 0; } else { a.slow = 0; a.fast = 0; }
      const i = ORDER.indexOf(this.autoPreset);
      if (a.slow >= 5 && i > 0) {
        this.autoPreset = ORDER[i - 1];
        a.slow = 0;
        this.save();
        this.emit();
      } else if (a.fast >= 20 && i < ORDER.length - 1 && i < ORDER.indexOf(this.ceiling || 'ultra')) {
        this.autoPreset = ORDER[i + 1];
        a.fast = 0;
        this.save();
        this.emit();
      }
    },
  };
  S.init();
  POV.settings = S;
})(globalThis);
