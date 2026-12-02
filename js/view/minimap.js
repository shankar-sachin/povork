// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Sachin Shankar. Part of POVork; see LICENSE and NOTICE.
// Minimap of visited rooms. Positions come from a breadth-first walk of the real exit graph,
// stepping one grid cell per compass direction (up/down drawn as short diagonal hops).
(function (G) {
  'use strict';
  const POV = (G.POV = G.POV || {});
  const STEP = {
    north: [0, -1], south: [0, 1], east: [1, 0], west: [-1, 0], northeast: [1, -1], northwest: [-1, -1],
    southeast: [1, 1], southwest: [-1, 1], up: [0.5, -0.5], down: [-0.5, 0.5], in: [0.5, 0], out: [-0.5, 0], land: [1, 0],
  };

  class Minimap {
    constructor(canvas, world, start) {
      this.canvas = canvas;
      this.world = world;
      this.visited = new Set();
      this.layout(start);
    }

    layout(start) {
      const graph = this.world.graph();
      this.graph = graph;
      const pos = { [start]: [0, 0] };
      const taken = new Set(['0,0']);
      const q = [start];
      while (q.length) {
        const r = q.shift();
        for (const e of graph[r].exits) {
          if (pos[e.to] !== undefined || !graph[e.to]) continue;
          const [dx, dy] = STEP[e.dir] || [1, 1];
          let x = pos[r][0] + dx, y = pos[r][1] + dy;
          // nudge outward until the cell is free so rooms never overlap
          let tries = 0;
          while (taken.has(`${Math.round(x * 2)},${Math.round(y * 2)}`) && tries++ < 12) {
            x += dx || 0.5;
            y += dy || 0.5;
          }
          taken.add(`${Math.round(x * 2)},${Math.round(y * 2)}`);
          pos[e.to] = [x, y];
          q.push(e.to);
        }
      }
      this.pos = pos;
    }

    visit(room) { this.visited.add(room); }

    draw(current) {
      const c = this.canvas;
      if (c.hidden) return;
      const dpr = G.devicePixelRatio || 1;
      const w = c.clientWidth, h = c.clientHeight;
      c.width = w * dpr;
      c.height = h * dpr;
      const ctx = c.getContext('2d');
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, w, h);
      const cell = 34;
      const [cx, cy] = this.pos[current] || [0, 0];
      const P = (r) => [w / 2 + (this.pos[r][0] - cx) * cell, h / 2 + (this.pos[r][1] - cy) * cell];
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = 'rgba(240,196,106,0.45)';
      for (const r of this.visited) {
        if (!this.pos[r]) continue;
        for (const e of this.graph[r].exits) {
          if (!this.pos[e.to] || !this.visited.has(e.to)) continue;
          const [x1, y1] = P(r), [x2, y2] = P(e.to);
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.stroke();
        }
      }
      ctx.font = '10px ui-monospace, Menlo, monospace';
      ctx.textAlign = 'center';
      for (const r of this.visited) {
        if (!this.pos[r]) continue;
        const [x, y] = P(r);
        if (x < -40 || y < -20 || x > w + 40 || y > h + 20) continue;
        const here = +r === +current;
        ctx.fillStyle = here ? '#f0c46a' : '#3a4a54';
        ctx.beginPath();
        ctx.arc(x, y, here ? 6 : 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = here ? '#ffe2a3' : '#9fb0b6';
        ctx.fillText(this.graph[r].name, x, y - 9);
      }
      ctx.fillStyle = '#8a9ba2';
      ctx.textAlign = 'left';
      ctx.fillText(`${this.visited.size} of ${Object.keys(this.graph).length} rooms visited`, 10, h - 10);
    }
  }

  POV.Minimap = Minimap;
})(globalThis);
