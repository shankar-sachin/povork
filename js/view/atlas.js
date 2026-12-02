// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Sachin Shankar. Part of POVork; see LICENSE and NOTICE.
//
// The full map of a game, drawn from the story file's own exits. It takes the place of the 3D
// view when you switch to Map: every room as a labeled box, the passages between them, where you
// are, where you have been. Drag to pan, scroll or pinch to zoom, click a room next to yours to
// walk there.
//
// Layout: a breadth-first walk out from the starting room, one grid step per compass direction
// (up, down, in and out take half steps on the diagonals), nudging a room along until it finds a
// free spot. Rooms the walk cannot reach (joined only by special exits the story decides at run
// time) are laid out as their own islands and set beside the main map. Zork's geography is not
// always flat or even consistent, so this is a guide, not a survey.
(function (G) {
  'use strict';
  const POV = (G.POV = G.POV || {});
  const STEP = {
    north: [0, -2], south: [0, 2], east: [2, 0], west: [-2, 0],
    northeast: [2, -2], northwest: [-2, -2], southeast: [2, 2], southwest: [-2, 2],
    up: [1, -1], down: [-1, 1], in: [1, 1], out: [-1, -1], land: [2, 0],
  };
  const SHORT = { north: 'N', south: 'S', east: 'E', west: 'W', northeast: 'NE', northwest: 'NW', southeast: 'SE', southwest: 'SW', up: 'Up', down: 'Down', in: 'In', out: 'Out', land: 'Land' };

  function layout(graph, start) {
    const pos = {};
    const taken = new Map(); // "x,y" -> room
    const free = (x, y) => {
      // a room's label is wider than it is tall, so keep neighbors on the same row further apart
      for (let dx = -2; dx <= 2; dx++) for (let dy = -1; dy <= 1; dy++) if ((Math.abs(dx) < 2 || dy === 0) && taken.has(`${x + dx},${y + dy}`)) return false;
      return true;
    };
    const place = (r, x, y) => { pos[r] = [x, y]; taken.set(`${x},${y}`, r); };
    const spot = (x, y, dx, dy) => {
      // keep going the way the exit points, then spiral out, until there is room
      for (let k = 0; k < 6; k++) if (free(x + dx * k, y + dy * k)) return [x + dx * k, y + dy * k];
      for (let ring = 1; ring < 30; ring++) {
        for (let i = -ring; i <= ring; i++) for (const [a, b] of [[i, -ring], [i, ring], [-ring, i], [ring, i]]) {
          const px = x + a * 2, py = y + b * 2;
          if (free(px, py)) return [px, py];
        }
      }
      return [x + 99, y];
    };
    const walk = (root, ox, oy) => {
      const ids = [];
      const local = {};
      const q = [root];
      local[root] = true;
      place(root, ox, oy);
      while (q.length) {
        const r = q.shift();
        ids.push(r);
        for (const e of graph[r].exits) {
          if (!graph[e.to] || local[e.to] || pos[e.to]) continue;
          const [dx, dy] = STEP[e.dir] || [2, 2];
          const [x, y] = spot(pos[r][0] + dx, pos[r][1] + dy, Math.sign(dx), Math.sign(dy));
          place(e.to, x, y);
          local[e.to] = true;
          q.push(e.to);
        }
      }
      return ids;
    };
    const islands = [walk(start, 0, 0)];
    // the rest, as islands; also follow exits that lead *into* a room so islands stay whole
    const rooms = Object.keys(graph).map(Number);
    const box = (ids) => {
      const xs = ids.map((r) => pos[r][0]), ys = ids.map((r) => pos[r][1]);
      return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
    };
    let [, , maxX] = box(islands[0]);
    let [, minY0] = box(islands[0]);
    let cx = maxX + 6, cy = minY0, rowH = 0;
    for (const r of rooms) {
      if (pos[r]) continue;
      // build the island somewhere out of the way, then move it next to the others
      const ids = walk(r, 10000, 10000);
      const [x0, y0, x1, y1] = box(ids);
      for (const id of ids) taken.delete(`${pos[id][0]},${pos[id][1]}`);
      if (cy + (y1 - y0) > minY0 + 40) { cy = minY0; cx += 14; rowH = 0; }
      for (const id of ids) pos[id] = [pos[id][0] - x0 + cx, pos[id][1] - y0 + cy];
      for (const id of ids) taken.set(`${pos[id][0]},${pos[id][1]}`, id);
      cy += y1 - y0 + 4;
      rowH = Math.max(rowH, x1 - x0);
      if (rowH > 10) { cx += rowH + 6; cy = minY0; rowH = 0; }
      islands.push(ids);
    }
    return { pos, islands };
  }

  class Atlas {
    constructor(host, world, opts = {}) {
      this.world = world;
      this.opts = opts; // { onWalk(dir), visited: Set, start }
      this.graph = world.graph();
      this.visited = opts.visited || new Set();
      const { pos } = layout(this.graph, opts.start || world.here());
      this.pos = pos;
      this.showAll = true;
      this.cellX = 170; // pixels per room step across, at zoom 1 (labels are wide)
      this.cellY = 64; // and down
      this.zoom = 1;
      this.ox = 0;
      this.oy = 0;
      this.current = world.here();
      this.selected = null;
      this.build(host);
    }

    build(host) {
      host.innerHTML = '';
      const c = (this.canvas = document.createElement('canvas'));
      c.className = 'atlas-canvas';
      host.appendChild(c);
      const bar = document.createElement('div');
      bar.className = 'atlas-bar';
      bar.innerHTML =
        '<button type="button" data-a="in" aria-label="Zoom in">+</button>' +
        '<button type="button" data-a="out" aria-label="Zoom out">&minus;</button>' +
        '<button type="button" data-a="me">Center on me</button>' +
        '<button type="button" data-a="fit">Whole map</button>' +
        '<label><input type="checkbox" data-a="all" checked /> Show unexplored rooms</label>';
      host.appendChild(bar);
      const info = (this.info = document.createElement('div'));
      info.className = 'atlas-info';
      host.appendChild(info);
      bar.addEventListener('click', (e) => {
        const a = e.target.dataset && e.target.dataset.a;
        if (a === 'in') this.zoomBy(1.25);
        if (a === 'out') this.zoomBy(0.8);
        if (a === 'me') this.center(this.current);
        if (a === 'fit') this.fit();
      });
      bar.querySelector('[data-a=all]').addEventListener('change', (e) => { this.showAll = e.target.checked; this.draw(); });
      // pan, zoom, click
      let down = null;
      const pts = new Map();
      c.addEventListener('pointerdown', (e) => {
        c.setPointerCapture(e.pointerId);
        pts.set(e.pointerId, [e.clientX, e.clientY]);
        down = { x: e.clientX, y: e.clientY, ox: this.ox, oy: this.oy, moved: false, dist: null, zoom: this.zoom };
        if (pts.size === 2) { const [a, b] = [...pts.values()]; down.dist = Math.hypot(a[0] - b[0], a[1] - b[1]); }
      });
      c.addEventListener('pointermove', (e) => {
        if (!down) { this.hover(e); return; }
        pts.set(e.pointerId, [e.clientX, e.clientY]);
        if (pts.size === 2 && down.dist) {
          const [a, b] = [...pts.values()];
          this.zoomTo(down.zoom * Math.hypot(a[0] - b[0], a[1] - b[1]) / down.dist);
          down.moved = true;
          return;
        }
        const dx = e.clientX - down.x, dy = e.clientY - down.y;
        if (Math.abs(dx) + Math.abs(dy) > 4) down.moved = true;
        this.ox = down.ox + dx;
        this.oy = down.oy + dy;
        this.draw();
      });
      const up = (e) => {
        pts.delete(e.pointerId);
        if (down && !down.moved) this.click(e);
        if (!pts.size) down = null;
      };
      c.addEventListener('pointerup', up);
      c.addEventListener('pointercancel', (e) => { pts.delete(e.pointerId); down = null; });
      c.addEventListener('wheel', (e) => {
        e.preventDefault();
        const r = c.getBoundingClientRect();
        this.zoomBy(Math.exp(-e.deltaY * 0.0015), e.clientX - r.left, e.clientY - r.top);
      }, { passive: false });
      new ResizeObserver(() => this.draw()).observe(host);
    }

    // screen position of a room
    P(r) {
      const [x, y] = this.pos[r];
      return [this.w / 2 + this.ox + x * this.cellX * this.zoom / 2, this.h / 2 + this.oy + y * this.cellY * this.zoom / 2];
    }
    zoomTo(z, sx = this.w / 2, sy = this.h / 2) {
      const nz = Math.max(0.15, Math.min(3, z));
      // keep the point under the cursor still
      const k = nz / this.zoom;
      this.ox = (this.ox + this.w / 2 - sx) * k - this.w / 2 + sx;
      this.oy = (this.oy + this.h / 2 - sy) * k - this.h / 2 + sy;
      this.zoom = nz;
      this.draw();
    }
    zoomBy(f, sx, sy) { this.zoomTo(this.zoom * f, sx, sy); }
    center(r) {
      if (!this.pos[r]) return;
      const [x, y] = this.pos[r];
      this.ox = -x * this.cellX * this.zoom / 2;
      this.oy = -y * this.cellY * this.zoom / 2;
      this.draw();
    }
    fit() {
      const ids = this.shownRooms();
      if (!ids.length) return;
      const xs = ids.map((r) => this.pos[r][0]), ys = ids.map((r) => this.pos[r][1]);
      const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
      const zw = (this.w - 160) / Math.max(1, ((x1 - x0) * this.cellX) / 2);
      const zh = (this.h - 120) / Math.max(1, ((y1 - y0) * this.cellY) / 2);
      this.zoom = Math.max(0.15, Math.min(1.4, Math.min(zw, zh)));
      this.ox = -((x0 + x1) / 2) * this.cellX * this.zoom / 2;
      this.oy = -((y0 + y1) / 2) * this.cellY * this.zoom / 2;
      this.draw();
    }
    shownRooms() {
      return Object.keys(this.pos).map(Number).filter((r) => this.showAll || this.visited.has(r) || r === this.current);
    }

    setCurrent(r) {
      if (r === this.current && this.drawn) return this.draw();
      this.current = r;
      this.selected = null;
      if (this.pos[r]) {
        // keep the player in view: recenter if they walked off the edge
        const [x, y] = this.P(r);
        if (!this.drawn || x < 60 || y < 40 || x > this.w - 60 || y > this.h - 40) this.center(r);
      }
      this.draw();
    }

    roomAt(sx, sy) {
      let best = null, bd = 1e9;
      for (const r of this.shownRooms()) {
        const [x, y] = this.P(r);
        const d = Math.hypot(x - sx, y - sy);
        if (d < bd) { bd = d; best = r; }
      }
      return bd < Math.max(18, 30 * this.zoom) ? best : null;
    }
    hover(e) {
      const r = this.canvas.getBoundingClientRect();
      const room = this.roomAt(e.clientX - r.left, e.clientY - r.top);
      const exit = room && this.exitTo(room);
      this.canvas.style.cursor = exit ? 'pointer' : 'grab';
      if (room !== this.hovered) { this.hovered = room; this.draw(); }
    }
    exitTo(room) {
      const g = this.graph[this.current];
      return g && g.exits.find((e) => e.to === room && e.open !== false); // only ways that are open right now
    }
    click(e) {
      const r = this.canvas.getBoundingClientRect();
      const room = this.roomAt(e.clientX - r.left, e.clientY - r.top);
      if (!room) { this.selected = null; this.draw(); return; }
      const exit = this.exitTo(room);
      if (exit && this.opts.onWalk) { this.opts.onWalk(exit.dir); return; }
      this.selected = room;
      this.draw();
    }

    describe(room) {
      const g = this.graph[room];
      const seen = this.visited.has(room) || room === this.current;
      const exits = g.exits.map((e) => `${SHORT[e.dir] || e.dir} → ${this.visited.has(e.to) || this.showAll ? this.graph[e.to].name : '?'}`);
      return `<strong>${esc(g.name)}</strong>${room === this.current ? ' <span class="atlas-you">you are here</span>' : seen ? '' : ' <span class="atlas-new">not visited yet</span>'}` +
        (exits.length ? `<div>${exits.map(esc).join(' · ')}</div>` : '');
    }

    draw() {
      const c = this.canvas;
      const w = (this.w = c.clientWidth), h = (this.h = c.clientHeight);
      if (!w || !h) return;
      this.drawn = true;
      const dpr = G.devicePixelRatio || 1;
      if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); }
      const ctx = c.getContext('2d');
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      // parchment-dark background with a faint grid
      ctx.fillStyle = '#10161a';
      ctx.fillRect(0, 0, w, h);
      const sx = this.cellX * this.zoom, sy = this.cellY * this.zoom;
      ctx.strokeStyle = 'rgba(240,196,106,0.05)';
      ctx.lineWidth = 1;
      for (let x = ((w / 2 + this.ox) % sx + sx) % sx; x < w; x += sx) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
      for (let y = ((h / 2 + this.oy) % sy + sy) % sy; y < h; y += sy) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }
      const shown = new Set(this.shownRooms());
      const known = (r) => this.visited.has(r) || r === this.current;
      // passages
      for (const r of shown) {
        for (const e of this.graph[r].exits) {
          if (!shown.has(e.to) || (r > e.to && this.graph[e.to].exits.some((b) => b.to === r))) continue; // draw two-way passages once
          const [x1, y1] = this.P(r), [x2, y2] = this.P(e.to);
          const both = known(r) && known(e.to);
          ctx.strokeStyle = both ? 'rgba(240,196,106,0.65)' : 'rgba(160,176,182,0.22)';
          ctx.lineWidth = both ? 2 : 1.2;
          ctx.setLineDash(e.dir === 'up' || e.dir === 'down' ? [5, 4] : []);
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.stroke();
          const oneWay = !this.graph[e.to].exits.some((b) => b.to === r);
          if (oneWay && Math.hypot(x2 - x1, y2 - y1) > 30) { // an arrowhead on one-way passages
            const a = Math.atan2(y2 - y1, x2 - x1), mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
            ctx.setLineDash([]);
            ctx.beginPath();
            ctx.moveTo(mx + Math.cos(a) * 6, my + Math.sin(a) * 6);
            ctx.lineTo(mx + Math.cos(a + 2.5) * 6, my + Math.sin(a + 2.5) * 6);
            ctx.lineTo(mx + Math.cos(a - 2.5) * 6, my + Math.sin(a - 2.5) * 6);
            ctx.closePath();
            ctx.fillStyle = ctx.strokeStyle;
            ctx.fill();
          }
        }
      }
      ctx.setLineDash([]);
      // rooms
      const fs = Math.max(7, Math.min(14, 11 * this.zoom));
      ctx.font = `${fs}px ui-monospace, Menlo, Consolas, monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const neighbors = new Set((this.graph[this.current] || { exits: [] }).exits.map((e) => e.to));
      const drawRoom = (r) => {
        const [x, y] = this.P(r);
        if (x < -150 || y < -40 || x > w + 150 || y > h + 40) return;
        const here = r === this.current, seen = known(r), near = neighbors.has(r);
        const label = this.zoom < 0.2 && !here ? '' : this.graph[r].name;
        const tw = label ? Math.min(ctx.measureText(label).width, this.cellX * this.zoom - 14) : 0; // long names are clipped to their cell
        const bw = Math.max(10, tw + 12), bh = label ? fs + 10 : 10;
        ctx.beginPath();
        roundRect(ctx, x - bw / 2, y - bh / 2, bw, bh, 5);
        ctx.fillStyle = here ? '#f0c46a' : seen ? '#22303a' : '#151d22';
        ctx.fill();
        ctx.lineWidth = here || r === this.hovered || r === this.selected ? 2 : 1;
        ctx.strokeStyle = here ? '#ffe2a3' : r === this.hovered || r === this.selected ? '#f0c46a' : near ? 'rgba(240,196,106,0.6)' : seen ? '#3f5562' : '#2a363e';
        if (!seen && !here) ctx.setLineDash([3, 3]);
        ctx.stroke();
        ctx.setLineDash([]);
        if (label) {
          ctx.fillStyle = here ? '#1a1408' : seen ? '#dbe5e8' : '#6d7f87';
          ctx.fillText(label, x, y + 0.5, tw);
        }
      };
      for (const r of shown) if (r !== this.current) drawRoom(r);
      if (this.pos[this.current]) drawRoom(this.current);
      // you-are-here ring
      if (this.pos[this.current]) {
        const [x, y] = this.P(this.current);
        const t = (performance.now() / 900) % 1;
        ctx.strokeStyle = `rgba(240,196,106,${0.6 * (1 - t)})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(x, y, 18 + t * 26, 0, Math.PI * 2);
        ctx.stroke();
      }
      // caption
      ctx.textAlign = 'left';
      ctx.fillStyle = '#8a9ba2';
      ctx.font = '12px ui-monospace, Menlo, Consolas, monospace';
      ctx.fillText(`${[...this.visited].filter((r) => this.graph[r]).length} of ${Object.keys(this.graph).length} rooms visited`, 12, h - 14);
      const focus = this.selected || this.hovered || this.current;
      this.info.innerHTML = focus && this.graph[focus] ? this.describe(focus) + (this.exitTo(focus) ? '<div class="atlas-hint">Click to walk there.</div>' : '') : '';
      if (this.animating) return;
      // keep the ring pulsing while the map is on screen
      this.animating = true;
      requestAnimationFrame(() => { this.animating = false; if (this.canvas.isConnected && this.canvas.offsetParent) this.draw(); });
    }
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  function esc(s) { return String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]); }

  POV.Atlas = Atlas;
  POV.atlasLayout = layout;
})(globalThis);
