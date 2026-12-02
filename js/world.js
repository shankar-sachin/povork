// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Sachin Shankar. Part of POVork; see LICENSE and NOTICE.
// Reads the live Z-machine state into a plain snapshot the 3D view can draw.
// The numbers below are Zork I's, recovered from its release 119 story file (see docs/INTERNALS.md).
// Other games pass their own in a config (js/data/games.js): new World(zm, POV.GAMES.zork2).
(function (G) {
  'use strict';

  const ATTR = {
    TOUCH: 3, INVISIBLE: 7, READ: 16, FOOD: 20, WEAPON: 29, SURFACE: 10, OPEN: 11, TRANS: 12, NDESC: 14, TAKE: 17,
    CONT: 18, ON: 19, DOOR: 22, VEH: 27, ACTOR: 30, LIGHT: 31,
  };
  const GLOBALS = { HERE: 0, SCORE: 1, MOVES: 2, VERBOSE: 8, LIT: 51 };
  // Direction property numbers, in the order the source declares them.
  const DIR_PROPS = {
    31: 'north', 30: 'east', 29: 'west', 28: 'south', 27: 'northeast', 26: 'northwest',
    25: 'southeast', 24: 'southwest', 23: 'up', 22: 'down', 21: 'in', 20: 'out', 19: 'land',
  };
  const ABBREV = {
    north: 'n', south: 's', east: 'e', west: 'w', northeast: 'ne', northwest: 'nw',
    southeast: 'se', southwest: 'sw', up: 'u', down: 'd', in: 'in', out: 'out', land: 'land',
  };

  class World {
    constructor(zm, cfg = {}) {
      this.zm = zm;
      this.cfg = cfg;
      this.A = Object.assign({}, ATTR, cfg.attrs); // attribute numbers for this game
      this.GL = Object.assign({}, GLOBALS, cfg.globals); // global variable numbers for this game
      this.index();
    }

    index() {
      const zm = this.zm;
      this.count = zm.objectCount();
      this.names = [];
      this.byName = {};
      for (let o = 1; o <= this.count; o++) {
        const n = zm.objName(o);
        this.names[o] = n;
        (this.byName[n] = this.byName[n] || []).push(o);
      }
      this.player = (this.byName['cretin'] || [0])[0];
      this.roomsParent = zm.parent(zm.global(this.GL.HERE));
      this.rooms = [];
      for (let r = zm.child(this.roomsParent); r; r = zm.sibling(r)) this.rooms.push(r);
      this.roomSet = new Set(this.rooms);
      // The room property that lists local scenery ("GLOBAL"), found via West of House -> white house.
      const woh = (this.byName['West of House'] || [])[0];
      const house = (this.byName['white house'] || [])[0];
      this.globalProp = this.cfg.globalProp || 0;
      if (!this.globalProp && woh && house) {
        const P = zm.props(woh);
        for (const k in P) {
          if (DIR_PROPS[k]) continue;
          const bytes = zm.mem.slice(P[k].addr, P[k].addr + P[k].len);
          if (bytes.includes(house)) this.globalProp = +k;
        }
      }
    }

    obj(o) {
      const zm = this.zm;
      return {
        id: o,
        name: this.names[o],
        open: zm.attr(o, this.A.OPEN),
        on: zm.attr(o, this.A.ON),
        invisible: zm.attr(o, this.A.INVISIBLE),
        ndesc: zm.attr(o, this.A.NDESC),
        take: zm.attr(o, this.A.TAKE),
        container: zm.attr(o, this.A.CONT),
        transparent: zm.attr(o, this.A.TRANS),
        surface: zm.attr(o, this.A.SURFACE),
        actor: zm.attr(o, this.A.ACTOR),
        vehicle: zm.attr(o, this.A.VEH),
        door: zm.attr(o, this.A.DOOR),
        light: zm.attr(o, this.A.LIGHT),
        read: zm.attr(o, this.A.READ),
        food: zm.attr(o, this.A.FOOD),
        weapon: zm.attr(o, this.A.WEAPON),
      };
    }

    children(o) {
      const out = [];
      for (let c = this.zm.child(o); c; c = this.zm.sibling(c)) out.push(c);
      return out;
    }

    here() { return this.zm.global(this.GL.HERE); }

    exits(room) {
      const zm = this.zm;
      const P = zm.props(room);
      const out = [];
      for (const k of Object.keys(DIR_PROPS)) {
        const p = P[k];
        if (!p) continue;
        const dir = DIR_PROPS[k];
        const b = zm.mem;
        if (p.len === 1) out.push({ dir, to: b[p.addr], kind: 'plain', open: true });
        else if (p.len === 2) out.push({ dir, to: 0, kind: 'blocked', open: false });
        else if (p.len === 3) out.push({ dir, to: 0, kind: 'special', open: true });
        else if (p.len === 4) {
          const v = b[p.addr + 1];
          const val = v >= 16 ? zm.global(v - 16) : 0;
          out.push({ dir, to: b[p.addr], kind: 'conditional', open: val !== 0 });
        } else if (p.len === 5) {
          const door = b[p.addr + 1];
          out.push({ dir, to: b[p.addr], kind: 'door', door, doorName: this.names[door], open: zm.attr(door, this.A.OPEN) });
        }
      }
      for (const e of out) e.toName = e.to ? this.names[e.to] : '';
      return out;
    }

    localGlobals(room) {
      if (!this.globalProp) return [];
      const p = this.zm.findProp(room, this.globalProp);
      if (!p) return [];
      return Array.from(this.zm.mem.slice(p.addr, p.addr + p.len)).filter(Boolean);
    }

    // What the player can see right now.
    snapshot() {
      const zm = this.zm;
      const room = this.here();
      const lit = zm.global(this.GL.LIT) !== 0;
      const playerParent = zm.parent(this.player);
      const vehicle = playerParent && playerParent !== room ? this.obj(playerParent) : null;
      const visible = [];
      const walk = (where, depth, holder) => {
        for (const c of this.children(where)) {
          if (c === this.player) continue;
          const o = this.obj(c);
          if (o.invisible) continue;
          o.depth = depth;
          o.holder = holder;
          // what a creature is holding (its things are not listed as visible objects)
          if (zm.attr(c, this.A.ACTOR)) o.carrying = this.children(c).map((k) => zm.objName(k));
          visible.push(o);
          if ((o.container && (o.open || o.transparent)) || o.surface || o.vehicle) walk(c, depth + 1, c);
        }
      };
      if (lit) walk(room, 0, 0);
      const inventory = this.children(this.player).map((c) => this.obj(c));
      return {
        room,
        roomName: this.names[room],
        lit,
        litRoom: zm.attr(room, this.A.ON),
        exits: this.exits(room),
        objects: visible,
        scenery: lit ? this.localGlobals(room).map((o) => this.obj(o)) : [],
        inventory,
        vehicle,
        score: zm.status.score,
        moves: zm.status.moves,
        lampOn: inventory.some((o) => o.light && o.on),
      };
    }

    // Room graph for the minimap: { id: { name, exits: [{dir, to}] } }
    graph() {
      const g = {};
      for (const r of this.rooms) g[r] = { name: this.names[r], exits: this.exits(r).filter((e) => e.to) };
      return g;
    }
  }

  World.ATTR = ATTR;
  World.GLOBALS = GLOBALS;
  World.DIR_PROPS = DIR_PROPS;
  World.ABBREV = ABBREV;
  G.World = World;
  if (typeof module !== 'undefined' && module.exports) module.exports = World;
})(typeof globalThis !== 'undefined' ? globalThis : this);
