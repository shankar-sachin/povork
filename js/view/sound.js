// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Sachin Shankar. Part of POVork; see LICENSE and NOTICE.
// Optional ambient sound, generated in the browser (no audio files). Off until the player turns it on.
(function (G) {
  'use strict';
  const POV = (G.POV = G.POV || {});
  let ctx = null, gain = null, filter = null, on = false;

  function start() {
    const AC = G.AudioContext || G.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    // Brown noise through a slowly wandering low-pass: wind outdoors, a deep hum underground.
    const len = ctx.sampleRate * 4;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02;
      d[i] = last * 3.5;
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    gain = ctx.createGain();
    gain.gain.value = 0;
    src.connect(filter).connect(gain).connect(ctx.destination);
    src.start();
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.frequency.value = 0.07;
    lfoGain.gain.value = 180;
    lfo.connect(lfoGain).connect(filter.frequency);
    lfo.start();
    return true;
  }

  POV.sound = {
    toggle(btn) {
      if (!ctx && !start()) {
        if (btn) btn.textContent = 'Sound: n/a';
        return;
      }
      on = !on;
      if (ctx.state === 'suspended') ctx.resume();
      gain.gain.setTargetAtTime(on ? 0.22 : 0, ctx.currentTime, 0.4);
      if (btn) btn.textContent = on ? 'Sound: on' : 'Sound: off';
    },
    // Outdoors sounds airier; underground, deeper and closer.
    setMood(outdoor) {
      if (!filter) return;
      filter.frequency.setTargetAtTime(outdoor ? 900 : 300, ctx.currentTime, 1.2);
    },
  };
})(globalThis);
