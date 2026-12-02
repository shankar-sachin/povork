// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Sachin Shankar. Part of POVork; see LICENSE and NOTICE.
//
// Roleplay mode: third-person, WASD, no typing. Every action is turned into the command a typing
// player would enter, so the game underneath is untouched. Design: docs/ROLEPLAY.md
(function (G) {
  'use strict';
  const POV = (G.POV = G.POV || {});
  const el = (tag, cls, text) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text) e.textContent = text;
    return e;
  };

  // Puzzle verbs the object flags can't express: name -> [[label, command], ...]
  const SPECIAL = {
    carpet: [['Move it aside', 'move rug']],
    bolt: [['Turn with the wrench', 'turn bolt with wrench']],
    'wooden railing': [['Tie the rope to it', 'tie rope to railing']],
    'brass bell': [['Ring', 'ring bell']],
    sceptre: [['Wave', 'wave sceptre']],
    'golden clockwork canary': [['Wind up', 'wind canary']],
    switch: [['Turn with the screwdriver', 'turn switch with screwdriver']],
    mirror: [['Rub', 'rub mirror']],
    sand: [['Dig with the shovel', 'dig sand with shovel']],
    'pile of plastic': [['Inflate with the pump', 'inflate plastic with pump']],
    basket: [['Lower', 'lower basket'], ['Raise', 'raise basket']],
    'magic boat': [['Board', 'board boat'], ['Launch', 'launch'], ['Get out', 'leave boat']],
    'pair of candles': [['Light with a match', 'light candles with match']],
    matchbook: [['Strike a match', 'light match']],
    altar: [['Pray', 'pray']],
    rainbow: [['Cross', 'cross rainbow']],
    tree: [['Climb', 'climb tree']],
    grating: [['Unlock with the key', 'unlock grating with key']],
    'pile of leaves': [['Move', 'move leaves']],
    machine: [['Open the lid', 'open lid'], ['Close the lid', 'close lid']],
    'trophy case': [['Put everything valuable in', 'put all in case']],
    'small mailbox': [],
  };
  const SAY = [
    ['Look around', 'look'], ['Say "Echo"', 'echo'], ['Say "Odysseus"', 'odysseus'], ['Pray', 'pray'], ['Wait', 'wait'],
    ['Check score', 'score'], ['Save', 'save'], ['Load', 'restore'], ['Restart', 'restart'],
  ];
  const DIR_LABEL = { up: 'Climb up', down: 'Go down' };
  const HIDE = new Set(['', 'you', 'cretin', 'pair of hands', 'ground', 'such thing', 'pseudo', 'number', 'random object', 'lurking grue', 'sailor', 'blessings', 'zorkmid']);

  class Roleplay {
    constructor(api) {
      this.api = api; // { zm, world, run, view() }
      this.active = false;
      this.keys = {};
      this.menu = null;
      this.armed = new Map();
      this.lastRoom = 0;
      this.arrivedFrom = 0;
      this.buildHud();
      document.addEventListener('keydown', (e) => this.onKey(e, true));
      document.addEventListener('keyup', (e) => this.onKey(e, false));
    }

    get view() { return this.api.view(); }

    // ---- hud ------------------------------------------------------------------------------
    buildHud() {
      const hud = (this.hud = el('div'));
      hud.id = 'rp';
      hud.hidden = true;
      this.subs = hud.appendChild(el('div', 'rp-subs'));
      this.promptEl = hud.appendChild(el('div', 'rp-prompt'));
      this.menuEl = hud.appendChild(el('div', 'rp-menu'));
      this.menuEl.hidden = true;
      this.helpEl = hud.appendChild(el('div', 'rp-help', 'WASD move  ·  drag to look  ·  E use  ·  F actions  ·  Tab things  ·  Space attack  ·  Q say/do  ·  T type'));
      this.typeEl = hud.appendChild(el('input', 'rp-type'));
      this.typeEl.hidden = true;
      this.typeEl.placeholder = 'Type a command, Enter to send';
      this.typeEl.addEventListener('keydown', (e) => {
        e.stopPropagation();
        if (e.key === 'Enter') {
          const v = this.typeEl.value.trim();
          this.typeEl.value = '';
          this.typeEl.hidden = true;
          this.typeEl.blur();
          if (v) this.send(v);
        } else if (e.key === 'Escape') {
          this.typeEl.hidden = true;
          this.typeEl.blur();
        }
      });
      document.getElementById('stage').appendChild(hud);
    }

    toggle() {
      const view = this.view;
      if (!view) return false;
      this.active = !this.active;
      document.body.classList.toggle('rp', this.active);
      this.hud.hidden = !this.active;
      if (this.active) {
        if (!this.avatar) {
          this.avatar = this.buildAvatar();
          this.loadHuman();
        }
        view.scene.add(this.avatar);
        view.rp = this;
        view.onBuilt = () => this.onRoomBuilt();
        document.getElementById('cmd').blur();
        this.lastRoom = 0;
        this.onRoomBuilt();
        this.showSubs('You are the adventurer. Walk into an opening to go that way.');
      } else {
        view.scene.remove(this.avatar);
        view.rp = null;
        view.onBuilt = null;
        view.key = '';
        if (view.snap) view.update(view.snap, null);
        this.closeMenu();
      }
      G.dispatchEvent(new Event('resize'));
      return this.active;
    }

    // ---- the adventurer ------------------------------------------------------------------
    buildAvatar() {
      const THREE = G.THREE;
      const { mat, mesh, group, segment, lathe } = POV.charHelpers;
      const cloth = mat(0x8a7458, { detail: 'burlap', detailMap: true, repeat: 3 });
      const cloakM = mat(0x47584f, { double: true, detail: 'burlap', detailMap: true, detailStrength: 0.8, repeat: 3 });
      const leather = mat(0x8a6a50, { detail: 'leather', detailMap: true, repeat: 2 });
      const skin = mat(0xb08a70, { skin: true });
      const root = group();
      const body = group(0, 0.9, 0);
      root.add(body);
      const legs = [];
      for (const side of [-1, 1]) {
        const hip = group(0.1 * side, 0, 0);
        const thigh = segment(0.08, 0.068, 0.44, cloth);
        const shin = segment(0.064, 0.055, 0.42, leather);
        thigh.end.add(shin.pivot);
        shin.end.add(mesh(new THREE.BoxGeometry(0.1, 0.08, 0.25), leather, 0, -0.03, 0.05));
        hip.add(thigh.pivot);
        body.add(hip);
        legs.push({ thigh, shin });
      }
      body.add(lathe([[0, 0.62], [0.15, 0.6], [0.2, 0.45], [0.18, 0.2], [0.2, 0.0], [0.215, -0.14]], cloth, 12));
      const belt = mesh(new THREE.TorusGeometry(0.2, 0.022, 6, 16), leather, 0, 0.02, 0);
      belt.rotation.x = Math.PI / 2;
      body.add(belt);
      body.add(mesh(new THREE.BoxGeometry(0.16, 0.2, 0.09), leather, -0.2, -0.08, 0.02)); // satchel
      // cloak down the back (the adventurer faces +z)
      const cloakGeo = new THREE.LatheGeometry([[0.2, 0.62], [0.27, 0.4], [0.31, 0.0], [0.34, -0.5]].map(([r, h]) => new THREE.Vector2(r, h)), 14, Math.PI - 1.35, 2.7);
      const cloak = mesh(cloakGeo, cloakM);
      body.add(cloak);
      const head = group(0, 0.63, 0);
      body.add(head);
      head.add(mesh(new THREE.SphereGeometry(0.105, 16, 12), skin, 0, 0.09, 0));
      head.add(mesh(new THREE.CylinderGeometry(0.21, 0.22, 0.015, 20), leather, 0, 0.16, 0)); // hat brim
      head.add(mesh(new THREE.CylinderGeometry(0.085, 0.11, 0.11, 16), leather, 0, 0.22, 0)); // crown
      const arms = [];
      for (const side of [-1, 1]) {
        const shoulder = group(0.2 * side, 0.55, 0);
        const upper = segment(0.058, 0.05, 0.3, cloth);
        upper.pivot.rotation.z = 0.1 * side;
        const fore = segment(0.05, 0.044, 0.27, cloth);
        upper.end.add(fore.pivot);
        fore.end.add(mesh(new THREE.SphereGeometry(0.045, 10, 8), skin));
        shoulder.add(upper.pivot);
        body.add(shoulder);
        arms.push({ upper, fore });
      }
      // the lantern, held out in the right hand
      const lantern = POV.items.model('lantern', 0.3, {});
      lantern.position.set(0, -0.36, 0.02);
      arms[1].fore.end.add(lantern);
      arms[1].upper.pivot.rotation.x = -0.5;
      arms[1].fore.pivot.rotation.x = -0.7;
      root.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
      root.userData = { body, legs, arms, cloak, lantern, phase: 0 };
      return root;
    }

    // A real rigged person (Microsoft Rocketbox, MIT). The skeleton is posed in code: arms brought
    // down from the T-pose, a walk cycle on the leg and arm bones, and a lantern in the right hand.
    loadHuman() {
      const THREE = G.THREE;
      POV.assets.model('adventurer').then((scene) => {
        const root = new THREE.Group();
        const holder = new THREE.Group();
        holder.add(scene);
        root.add(holder);
        root.updateMatrixWorld(true);
        const bone = (n) => scene.getObjectByName('Bip01_' + n);
        const wp = (o) => o.getWorldPosition(new THREE.Vector3());
        // turn him to face +z, stand him on the floor, scale to a 1.78 m person
        const f = wp(bone('L_Toe0')).sub(wp(bone('L_Foot')));
        holder.rotation.y = -Math.atan2(f.x, f.z);
        root.updateMatrixWorld(true);
        const feet = Math.min(wp(bone('L_Toe0')).y, wp(bone('R_Toe0')).y);
        const k = 1.62 / (wp(bone('Head')).y - feet);
        holder.scale.setScalar(k);
        holder.position.y = -feet * k + 0.03;
        root.updateMatrixWorld(true);
        const side = Math.sign(wp(bone('L_UpperArm')).x) || 1; // which way is his left
        const rig = {};
        for (const n of ['L_Thigh', 'R_Thigh', 'L_Calf', 'R_Calf', 'L_UpperArm', 'R_UpperArm', 'L_Forearm', 'R_Forearm', 'Spine1', 'Head']) {
          const b = bone(n);
          if (!b) continue;
          const A = b.getWorldQuaternion(new THREE.Quaternion()); // rest orientation in the avatar's frame
          rig[n] = { b, rest: b.quaternion.clone(), A, Ai: A.clone().invert() };
        }
        // rest directions of each arm segment, so poses can aim them instead of guessing angles
        const dir = (a, b2) => wp(bone(b2)).sub(wp(bone(a))).normalize();
        const arms = {
          L: { upper: dir('L_UpperArm', 'L_Forearm'), fore: dir('L_Forearm', 'L_Hand'), s: side },
          R: { upper: dir('R_UpperArm', 'R_Forearm'), fore: dir('R_Forearm', 'R_Hand'), s: -side },
        };
        scene.traverse((o) => {
          if (!o.isMesh) return;
          o.castShadow = true;
          o.receiveShadow = true;
          o.frustumCulled = false;
          if (o.material) { o.material.roughness = 0.8; o.material.metalness = 0; }
        });
        const lantern = POV.items.model('lantern', 0.3, {});
        root.add(lantern);
        root.userData = { rig, side, arms, lantern, hand: bone('R_Hand'), phase: 0, human: true };
        const old = this.avatar;
        if (old) {
          root.position.copy(old.position);
          root.rotation.y = old.rotation.y;
          root.visible = old.visible;
          lantern.visible = old.userData.lantern.visible;
          if (old.parent) { old.parent.add(root); old.parent.remove(old); }
        }
        this.avatar = root;
      }).catch((e) => console.warn('human avatar failed to load', e));
    }

    animateHuman(u, sw, moving, t) {
      const THREE = G.THREE;
      const X = this._x || (this._x = new THREE.Vector3(1, 0, 0));
      const Z = this._z || (this._z = new THREE.Vector3(0, 0, 1));
      const q = (axis, a) => new THREE.Quaternion().setFromAxisAngle(axis, a);
      // W is a rotation in the avatar's own frame (x = his left, z = forward); negative x-angles swing forward
      const pose = (n, W) => {
        const r = u.rig[n];
        if (r) r.b.quaternion.copy(r.rest).multiply(r.Ai.clone().multiply(W).multiply(r.A));
      };
      const breathe = Math.sin(t * 1.4) * 0.012;
      pose('L_Thigh', q(X, -sw * 0.48));
      pose('R_Thigh', q(X, sw * 0.48));
      pose('L_Calf', q(X, Math.max(0, -sw) * 0.85 + (moving ? 0.08 : 0)));
      pose('R_Calf', q(X, Math.max(0, sw) * 0.85 + (moving ? 0.08 : 0)));
      // Arms: aim the upper arm, then the forearm, at target directions (x = out to that side, z = forward).
      const carry = u.lantern.visible;
      const aim = (key, swing, up, fore) => {
        const arm = u.arms[key];
        const v = (t) => new THREE.Vector3(t[0] * arm.s, t[1], t[2]).normalize();
        const Wp = q(X, swing).multiply(new THREE.Quaternion().setFromUnitVectors(arm.upper, v(up)));
        pose(key + '_UpperArm', Wp);
        const want = v(fore).applyQuaternion(q(X, swing)).applyQuaternion(Wp.clone().invert());
        pose(key + '_Forearm', new THREE.Quaternion().setFromUnitVectors(arm.fore, want));
      };
      // left arm hangs and swings opposite the left leg
      aim('L', sw * 0.4, [0.14, -1, 0.02], [0.08, -1, 0.22 + Math.max(0, -sw) * 0.3]);
      // right arm: holds the lantern out in front, or swings like the left
      if (carry) aim('R', 0, [0.16, -1, 0.5], [0.02, -0.25, 1]);
      else aim('R', -sw * 0.4, [0.14, -1, 0.02], [0.08, -1, 0.22 + Math.max(0, sw) * 0.3]);
      pose('Spine1', q(X, breathe + (moving ? 0.05 : 0)));
      pose('Head', q(X, -breathe * 0.5));
      this.avatar.position.y = moving ? Math.abs(Math.cos(u.phase)) * 0.025 : 0;
      // hang the lantern from his hand
      if (carry && u.hand) {
        this.avatar.updateMatrixWorld(true);
        const hp = this.avatar.worldToLocal(u.hand.getWorldPosition(new THREE.Vector3()));
        u.lantern.position.set(hp.x, hp.y - 0.34, hp.z + 0.02);
      }
    }

    // ---- rooms ----------------------------------------------------------------------------------
    bounds() {
      const look = this.view.look || {};
      if (look.shape === 'outdoor') return { r: 8.3 };
      if (look.shape === 'river') return { x: 7, z: 9.6 };
      const [w, , d] = look.size || [7, 3, 7];
      return { x: w / 2 - 0.45, z: d / 2 - 0.45, indoor: true, h: (look.size || [7, 3, 7])[1] };
    }

    exits() { return this.view.clickables.filter((c) => c.userData.exit); }
    things() { return this.view.clickables.filter((c) => c.userData.obj); }

    onRoomBuilt() {
      const view = this.view;
      if (!view || !this.active) return;
      const room = this.api.world.here();
      const av = this.avatar;
      // hide the first-person hand items; their light now belongs to the adventurer
      view.handGroup.traverse((o) => { if (o.isMesh) o.visible = false; });
      const snap = view.snap || this.api.world.snapshot();
      av.userData.lantern.visible = snap.inventory.some((o) => o.name === 'brass lantern');
      av.visible = snap.lit;
      if (room !== this.lastRoom) {
        // arrive at the opening that leads back where we came from, a step inside the room
        const back = this.exits().find((e) => e.userData.exit.to === this.lastRoom && e.userData.exit.dir !== 'up' && e.userData.exit.dir !== 'down');
        if (back && this.lastRoom) {
          const p = back.position.clone();
          p.y = 0;
          const inward = p.clone().multiplyScalar(-1).normalize();
          av.position.copy(p.add(inward.clone().multiplyScalar(this.bounds().indoor ? 1.4 : 2.8)));
          av.rotation.y = Math.atan2(inward.x, inward.z);
          // look the way we're walking: into the room
          view.yaw = Math.atan2(-inward.x, -inward.z);
          view.pitch = 0;
        } else {
          av.position.set(0, 0, 0.6);
          av.rotation.y = Math.PI;
        }
        this.arrivedFrom = this.lastRoom;
        this.lastRoom = room;
      }
      this.armed = new Map();
      this.closeMenu();
    }

    // ---- per-frame --------------------------------------------------------------------------
    update(dt, t) {
      const view = this.view;
      const av = this.avatar;
      if (!av) return;
      const k = this.keys;
      const typing = document.activeElement === this.typeEl;
      let mx = 0, mz = 0;
      if (!typing && !this.menu) {
        mx = (k.d || k.arrowright ? 1 : 0) - (k.a || k.arrowleft ? 1 : 0);
        mz = (k.w || k.arrowup ? 1 : 0) - (k.s || k.arrowdown ? 1 : 0);
      }
      const moving = mx || mz;
      if (moving) {
        const yaw = view.yaw;
        const fx = -Math.sin(yaw), fz = -Math.cos(yaw); // camera forward on the ground
        const rx = -fz, rz = fx; // camera right
        let dx = fx * mz + rx * mx, dz = fz * mz + rz * mx;
        const len = Math.hypot(dx, dz) || 1;
        dx /= len;
        dz /= len;
        const speed = 3.3;
        av.position.x += dx * speed * dt;
        av.position.z += dz * speed * dt;
        // turn to face the way we're walking
        const target = Math.atan2(dx, dz);
        let diff = target - av.rotation.y;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        av.rotation.y += diff * Math.min(1, dt * 10);
        this.clamp();
        this.checkExits();
      }
      const u = av.userData;
      u.phase += (moving ? 9 : 0) * dt;
      const sw = moving ? Math.sin(u.phase) : 0;
      if (u.rig) this.animateHuman(u, sw, moving, t);
      else {
        // placeholder figure, shown until the human model has loaded
        u.legs[0].thigh.pivot.rotation.x = sw * 0.6;
        u.legs[1].thigh.pivot.rotation.x = -sw * 0.6;
        u.legs[0].shin.pivot.rotation.x = Math.max(0, -sw) * 0.8;
        u.legs[1].shin.pivot.rotation.x = Math.max(0, sw) * 0.8;
        u.arms[0].upper.pivot.rotation.x = -sw * 0.5;
        u.body.position.y = 0.9 + (moving ? Math.abs(Math.cos(u.phase)) * 0.03 : Math.sin(t * 1.5) * 0.004);
        u.cloak.rotation.x = moving ? 0.12 + sw * 0.03 : 0.02;
      }
      this.updatePrompt();
    }

    clamp() {
      const b = this.bounds(), p = this.avatar.position;
      if (b.r) {
        const d = Math.hypot(p.x, p.z);
        if (d > b.r) { p.x *= b.r / d; p.z *= b.r / d; }
      } else {
        p.x = Math.max(-b.x, Math.min(b.x, p.x));
        p.z = Math.max(-b.z, Math.min(b.z, p.z));
      }
    }

    dist(obj) {
      const p = this.avatar.position;
      return Math.hypot(obj.position.x - p.x, obj.position.z - p.z);
    }

    checkExits() {
      for (const e of this.exits()) {
        const ex = e.userData.exit;
        const d = this.dist(e);
        if (ex.dir === 'up' || ex.dir === 'down') continue; // those need E
        if (!this.armed.get(e)) {
          if (d > 1.7) this.armed.set(e, true);
          continue;
        }
        if (d < 1.0) {
          this.armed.set(e, false);
          const before = this.api.world.here();
          this.send(e.userData.cmd);
          if (this.api.world.here() === before) {
            // refused: step back from the opening
            const p = this.avatar.position;
            const away = p.clone().sub(e.position).setY(0).normalize();
            p.add(away.multiplyScalar(0.9));
          }
          return;
        }
      }
    }

    nearest() {
      let best = null, bd = 2.3;
      for (const c of this.things()) {
        const d = this.dist(c);
        if (d < bd) { bd = d; best = c; }
      }
      return best;
    }

    nearClimb() {
      return this.exits().find((e) => (e.userData.exit.dir === 'up' || e.userData.exit.dir === 'down') && this.dist(e) < 1.3);
    }

    updatePrompt() {
      if (this.menu) { this.promptEl.textContent = ''; return; }
      const climb = this.nearClimb();
      const near = this.nearest();
      const parts = [];
      if (climb) parts.push(`[E] ${DIR_LABEL[climb.userData.exit.dir]}`);
      else if (near) {
        const v = this.verbsFor(near.userData.obj, false);
        parts.push(`[E] ${v[0].label} ${near.userData.obj.name}`, '[F] more');
      }
      const txt = parts.join('    ');
      if (this.promptEl.textContent !== txt) this.promptEl.textContent = txt;
      if (this.view.setHover) this.view.setHover(near || null);
    }

    applyCamera(cam) {
      const THREE = G.THREE;
      const view = this.view, av = this.avatar, b = this.bounds();
      const yaw = view.yaw, pitch = Math.max(-0.5, Math.min(0.7, view.pitch));
      const fx = -Math.sin(yaw), fz = -Math.cos(yaw);
      const dist = b.indoor ? Math.min(3.0, Math.min(b.x, b.z) * 0.9 + 0.6) : 3.8;
      const target = new THREE.Vector3(av.position.x, 1.4, av.position.z);
      const pos = new THREE.Vector3(target.x - fx * dist, 1.9 - pitch * 2.2, target.z - fz * dist);
      if (b.indoor) {
        pos.x = Math.max(-b.x - 0.1, Math.min(b.x + 0.1, pos.x));
        pos.z = Math.max(-b.z - 0.1, Math.min(b.z + 0.1, pos.z));
        pos.y = Math.max(0.5, Math.min(b.h - 0.3, pos.y));
      } else {
        // outdoors: stay inside the clearing so the camera never ends up inside the house or a cliff
        const lim = b.r ? 6.7 : 6.5;
        const d = Math.hypot(pos.x, pos.z);
        if (d > lim) { pos.x *= lim / d; pos.z *= lim / d; }
        pos.y = Math.max(0.6, pos.y);
      }
      cam.position.copy(pos);
      cam.lookAt(target);
      // the lantern's light travels with the adventurer's hand
      if (view.lampLight) {
        cam.updateMatrixWorld();
        const hand = new THREE.Vector3(0.28, 1.0, 0.35).applyAxisAngle(new THREE.Vector3(0, 1, 0), av.rotation.y).add(av.position);
        view.lampLight.position.copy(view.handGroup.worldToLocal(hand));
      }
    }

    // ---- actions -----------------------------------------------------------------------------
    noun(o) {
      const zm = this.api.zm;
      let words = o.name.toLowerCase().split(/\s+/);
      if (words.includes('of')) words = [words[words.length - 1]];
      words = words.filter((w) => !/[-']/.test(w) && zm.lookup(w));
      if (!words.length) words = [o.name.toLowerCase().split(/[\s-]+/).pop()];
      return words.slice(-3).join(' ');
    }

    weapon(snap) {
      const order = ['sword', 'nasty knife', 'rusty knife', 'bloody axe', 'stiletto'];
      for (const n of order) {
        const w = snap.inventory.find((o) => o.name === n);
        if (w) return w;
      }
      return null;
    }

    verbsFor(o, held) {
      const snap = this.api.world.snapshot();
      const n = this.noun(o);
      const v = [];
      const add = (label, cmd, sub) => v.push({ label, cmd, sub });
      if (!held) {
        if (o.actor) {
          const w = this.weapon(snap);
          add(w ? `Attack with the ${w.name}` : 'Attack', w ? `kill ${n} with ${this.noun(w)}` : `attack ${n}`);
        }
        if (o.take) add('Take', 'take ' + n);
      }
      if (o.container || o.door) add(o.open ? 'Close' : 'Open', (o.open ? 'close ' : 'open ') + n);
      if (o.container && o.open) add('Look inside', 'look in ' + n);
      if (o.light && !/torch|candles/.test(o.name)) add(o.on ? 'Turn off' : 'Turn on', (o.on ? 'turn off ' : 'turn on ') + n);
      if (o.read) add('Read', 'read ' + n);
      if (o.food) add('Eat', 'eat ' + n);
      if (o.vehicle) add('Board', 'board ' + n);
      const special = SPECIAL[o.name] || (/button$/.test(o.name) ? [['Push', 'push ' + n]] : []);
      for (const [l, c] of special) add(l, c);
      if (held) {
        add('Drop', 'drop ' + n);
        const targets = [...snap.objects, ...snap.scenery, ...snap.inventory].filter((x) => x.id !== o.id && (x.container || x.surface || x.actor));
        if (targets.length) {
          add('Use on...', null, targets.map((x) => ({
            label: x.actor ? `Give to the ${x.name}` : `Put in the ${x.name}`,
            cmd: x.actor ? `give ${n} to ${this.noun(x)}` : `put ${n} in ${this.noun(x)}`,
          })));
        }
      }
      add('Examine', 'examine ' + n);
      return v;
    }

    send(cmd) {
      this.closeMenu();
      this.api.run(cmd);
    }

    onText(text) {
      if (this.active) this.showSubs(text);
    }

    showSubs(text) {
      const room = this.api.world.names[this.api.world.here()];
      const paras = text.replace(/\r/g, '').split('\n').map((s) => s.trim()).filter((s) => s && s !== '>' && s !== room);
      this.subs.innerHTML = '';
      for (const p of paras.slice(0, 6)) this.subs.appendChild(el('p', '', p));
      this.subs.classList.remove('fade');
      clearTimeout(this.subTimer);
      this.subTimer = setTimeout(() => this.subs.classList.add('fade'), 9000 + text.length * 25);
    }

    // ---- menus --------------------------------------------------------------------------------
    openMenu(title, items) {
      this.menu = { title, items };
      const m = this.menuEl;
      m.innerHTML = '';
      m.appendChild(el('div', 'rp-menu-title', title));
      items.slice(0, 18).forEach((it, i) => {
        const key = i < 9 ? String(i + 1) : String.fromCharCode(88 + i); // 1-9 then a, b, c...
        const row = el('button', 'rp-item', `${key}  ${it.label}`);
        row.type = 'button';
        row.addEventListener('click', () => this.choose(i));
        m.appendChild(row);
        it.key = key;
      });
      m.appendChild(el('div', 'rp-menu-foot', 'Esc to close'));
      m.hidden = false;
    }

    closeMenu() {
      this.menu = null;
      this.menuEl.hidden = true;
    }

    choose(i) {
      const it = this.menu && this.menu.items[i];
      if (!it) return;
      if (it.sub) return this.openMenu(it.label, it.sub);
      if (it.open) return it.open();
      this.send(it.cmd);
    }

    objectMenu(o, held) {
      this.openMenu(o.name, this.verbsFor(o, held));
    }

    thingsMenu() {
      const snap = this.api.world.snapshot();
      const seen = new Set();
      const items = [];
      const push = (o, held) => {
        if (HIDE.has(o.name) || seen.has(o.id)) return;
        seen.add(o.id);
        items.push({ label: (held ? 'carrying: ' : '') + o.name, open: () => this.objectMenu(o, held) });
      };
      snap.inventory.forEach((o) => push(o, true));
      snap.objects.forEach((o) => push(o, false));
      snap.scenery.forEach((o) => push(o, false));
      this.openMenu(items.length ? 'Things here and things you carry' : 'Nothing of note here', items);
    }

    onKey(e, down) {
      if (!this.active) return;
      if (document.activeElement === this.typeEl) return;
      const key = e.key.toLowerCase();
      if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(key)) {
        this.keys[key] = down;
        e.preventDefault();
        return;
      }
      if (!down || e.repeat || e.metaKey || e.ctrlKey) return;
      if (this.menu) {
        e.preventDefault();
        if (key === 'escape' || key === 'tab') return this.closeMenu();
        const i = this.menu.items.findIndex((it) => it.key === key);
        if (i >= 0) this.choose(i);
        return;
      }
      if (key === 'e') {
        const climb = this.nearClimb();
        if (climb) return this.send(climb.userData.cmd);
        const near = this.nearest();
        if (near) this.send(this.verbsFor(near.userData.obj, false)[0].cmd);
      } else if (key === 'f') {
        const near = this.nearest();
        if (near) this.objectMenu(near.userData.obj, false);
      } else if (key === 'tab') {
        e.preventDefault();
        this.thingsMenu();
      } else if (key === 'q') {
        this.openMenu('Say or do', SAY.map(([label, cmd]) => ({ label, cmd })));
      } else if (key === ' ') {
        e.preventDefault();
        const snap = this.api.world.snapshot();
        const foe = snap.objects.find((o) => o.actor && ['troll', 'thief', 'cyclops'].includes(o.name));
        if (foe) this.send(this.verbsFor(foe, false)[0].cmd);
        else this.showSubs('There is nothing here to fight.');
      } else if (key === 't') {
        e.preventDefault();
        this.typeEl.hidden = false;
        this.typeEl.focus();
      }
    }
  }

  POV.Roleplay = Roleplay;
})(globalThis);
