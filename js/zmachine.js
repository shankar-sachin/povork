// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Sachin Shankar. Part of POVork; see LICENSE and NOTICE.
// A small Z-machine (version 3) interpreter. DOM-free: runs in the browser and in Node.
//
// Usage:
//   const zm = new ZMachine(storyBytes, { seed });
//   zm.run();                // runs until the game asks for input (zm.waiting) or quits (zm.halted)
//   zm.takeOutput();         // text printed since the last call
//   zm.input('open mailbox'); zm.run(); ...
//
// Save/restore: the game's SAVE/RESTORE commands call opts.onSave(snapshot) / opts.onRestore() -> snapshot.
(function (G) {
  'use strict';

  const A0 = 'abcdefghijklmnopqrstuvwxyz';
  const A1 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const A2 = ' \n0123456789.,!?_#\'"/\\-:()'; // index 0 is the escape slot, 1 is newline

  function toSigned(v) { return v & 0x8000 ? v - 0x10000 : v; }

  // mulberry32: small seedable PRNG so runs are reproducible and saveable.
  function nextRandom(state) {
    let t = (state.s = (state.s + 0x6d2b79f5) | 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  class ZMachine {
    constructor(story, opts = {}) {
      this.original = new Uint8Array(story);
      this.opts = opts;
      if (this.original[0] !== 3) throw new Error('Only version 3 story files are supported (got v' + this.original[0] + ').');
      this.reset();
    }

    // ---- setup --------------------------------------------------------------
    reset() {
      this.mem = new Uint8Array(this.original);
      const m = this.mem;
      this.staticBase = this.rw(0x0e);
      this.globals = this.rw(0x0c);
      this.objTable = this.rw(0x0a);
      this.abbrevs = this.rw(0x18);
      this.dictAddr = this.rw(0x08);
      this.pc = this.rw(0x06);
      this.stack = [];
      this.frames = []; // { retPC, locals, base, store }
      this.locals = [];
      this.out = [];
      this.waiting = null;
      this.halted = false;
      this.rng = { s: (this.opts.seed ?? (Date.now() ^ 0x5bd1e995)) | 0 };
      // Interpreter header fields: screen 255 lines x 80 columns, status line available.
      m[0x01] = (m[0x01] & ~0x10) | 0x20;
      m[0x1e] = 6; // interpreter number (IBM PC)
      m[0x1f] = 'A'.charCodeAt(0);
      m[0x20] = 255;
      m[0x21] = 80;
      this.status = { room: '', score: 0, moves: 0 };
      this.readDictionary();
    }

    // ---- memory -------------------------------------------------------------
    rb(a) { return this.mem[a]; }
    rw(a) { return (this.mem[a] << 8) | this.mem[a + 1]; }
    wb(a, v) {
      if (a >= this.staticBase) throw new Error('Write to static memory at ' + a.toString(16));
      this.mem[a] = v & 0xff;
    }
    ww(a, v) {
      if (a + 1 >= this.staticBase) throw new Error('Write to static memory at ' + a.toString(16));
      this.mem[a] = (v >> 8) & 0xff;
      this.mem[a + 1] = v & 0xff;
    }

    // ---- variables -----------------------------------------------------------
    getVar(n) {
      if (n === 0) {
        if (!this.stack.length) throw new Error('Stack underflow');
        return this.stack.pop();
      }
      if (n < 16) return this.locals[n - 1];
      return this.rw(this.globals + 2 * (n - 16));
    }
    setVar(n, v) {
      v &= 0xffff;
      if (n === 0) this.stack.push(v);
      else if (n < 16) this.locals[n - 1] = v;
      else this.ww(this.globals + 2 * (n - 16), v);
    }
    // Indirect variable references (inc, dec, store, load, pull) touch the stack top in place.
    peekVar(n) {
      if (n === 0) return this.stack[this.stack.length - 1];
      return this.getVar(n);
    }
    pokeVar(n, v) {
      if (n === 0) this.stack[this.stack.length - 1] = v & 0xffff;
      else this.setVar(n, v);
    }
    global(i) { return this.rw(this.globals + 2 * i); }
    setGlobal(i, v) { this.ww(this.globals + 2 * i, v); }

    // ---- text -----------------------------------------------------------------
    decode(addr, maxWords = Infinity) {
      const zchars = [];
      let words = 0;
      for (;;) {
        const w = this.rw(addr);
        addr += 2;
        words++;
        zchars.push((w >> 10) & 31, (w >> 5) & 31, w & 31);
        if (w & 0x8000 || words >= maxWords) break;
      }
      return { text: this.zcharsToText(zchars), end: addr };
    }

    zcharsToText(zc) {
      let s = '';
      let alpha = 0;
      for (let i = 0; i < zc.length; i++) {
        const c = zc[i];
        if (c === 0) { s += ' '; alpha = 0; continue; }
        if (c >= 1 && c <= 3) {
          const x = zc[++i];
          if (x === undefined) break;
          const addr = this.rw(this.abbrevs + 2 * (32 * (c - 1) + x)) * 2;
          s += this.decode(addr).text;
          alpha = 0;
          continue;
        }
        if (c === 4) { alpha = 1; continue; }
        if (c === 5) { alpha = 2; continue; }
        if (alpha === 2 && c === 6) {
          const hi = zc[++i], lo = zc[++i];
          if (hi === undefined || lo === undefined) break;
          s += this.zscii((hi << 5) | lo);
        } else if (alpha === 2 && c === 7) {
          s += '\n';
        } else {
          s += (alpha === 0 ? A0 : alpha === 1 ? A1 : A2)[c - 6];
        }
        alpha = 0;
      }
      return s;
    }

    zscii(c) {
      if (c === 13) return '\n';
      if (c >= 32 && c <= 126) return String.fromCharCode(c);
      return '';
    }

    // Encode a word into the 4-byte v3 dictionary form.
    encodeWord(word) {
      const zc = [];
      for (const ch of word.toLowerCase()) {
        let i = A0.indexOf(ch);
        if (i >= 0) { zc.push(i + 6); continue; }
        i = A2.indexOf(ch);
        if (i >= 2) { zc.push(5, i + 6); continue; }
        const code = ch.charCodeAt(0);
        zc.push(5, 6, (code >> 5) & 31, code & 31);
      }
      while (zc.length < 6) zc.push(5);
      zc.length = 6;
      const w1 = (zc[0] << 10) | (zc[1] << 5) | zc[2];
      const w2 = (zc[3] << 10) | (zc[4] << 5) | zc[5] | 0x8000;
      return [w1 >> 8, w1 & 0xff, w2 >> 8, w2 & 0xff];
    }

    readDictionary() {
      let a = this.dictAddr;
      const n = this.rb(a++);
      this.separators = [];
      for (let i = 0; i < n; i++) this.separators.push(String.fromCharCode(this.rb(a++)));
      this.dictEntryLen = this.rb(a++);
      this.dictCount = toSigned(this.rw(a));
      this.dictStart = a + 2;
    }

    lookup(word) {
      const key = this.encodeWord(word);
      let lo = 0, hi = Math.abs(this.dictCount) - 1;
      while (lo <= hi) {
        const mid = (lo + hi) >> 1;
        const addr = this.dictStart + mid * this.dictEntryLen;
        let cmp = 0;
        for (let i = 0; i < 4 && !cmp; i++) cmp = key[i] - this.mem[addr + i];
        if (!cmp) return addr;
        if (cmp < 0) hi = mid - 1;
        else lo = mid + 1;
      }
      return 0;
    }

    // Every dictionary word (used by the UI for tab completion and tests).
    dictionaryWords() {
      const words = [];
      for (let i = 0; i < Math.abs(this.dictCount); i++) {
        words.push(this.decode(this.dictStart + i * this.dictEntryLen, 2).text);
      }
      return words;
    }

    // ---- objects ---------------------------------------------------------------
    objAddr(o) { return this.objTable + 62 + (o - 1) * 9; }
    parent(o) { return o ? this.mem[this.objAddr(o) + 4] : 0; }
    sibling(o) { return o ? this.mem[this.objAddr(o) + 5] : 0; }
    child(o) { return o ? this.mem[this.objAddr(o) + 6] : 0; }
    setParent(o, v) { this.mem[this.objAddr(o) + 4] = v; }
    setSibling(o, v) { this.mem[this.objAddr(o) + 5] = v; }
    setChild(o, v) { this.mem[this.objAddr(o) + 6] = v; }
    propTable(o) { return this.rw(this.objAddr(o) + 7); }

    attr(o, n) {
      if (!o) return false;
      return !!(this.mem[this.objAddr(o) + (n >> 3)] & (0x80 >> (n & 7)));
    }
    setAttr(o, n, on) {
      if (!o) return;
      const a = this.objAddr(o) + (n >> 3);
      if (on) this.mem[a] |= 0x80 >> (n & 7);
      else this.mem[a] &= ~(0x80 >> (n & 7));
    }

    objName(o) {
      if (!o) return '';
      const p = this.propTable(o);
      return this.mem[p] ? this.decode(p + 1).text : '';
    }

    objectCount() {
      // The first property table follows the last object entry.
      let lowest = Infinity;
      for (let o = 1; o <= 255; o++) {
        const entry = this.objAddr(o);
        if (entry >= lowest) return o - 1;
        const p = this.propTable(o);
        if (p && p < lowest) lowest = p;
      }
      return 255;
    }

    firstProp(o) {
      const p = this.propTable(o);
      return p + 1 + 2 * this.mem[p];
    }

    // Returns { addr, len } for property n of o, or null.
    findProp(o, n) {
      let a = this.firstProp(o);
      for (;;) {
        const sz = this.mem[a];
        if (!sz) return null;
        const num = sz & 31;
        const len = (sz >> 5) + 1;
        if (num === n) return { addr: a + 1, len };
        if (num < n) return null;
        a += len + 1;
      }
    }

    // All properties of o as { num: { addr, len } }.
    props(o) {
      const out = {};
      let a = this.firstProp(o);
      for (;;) {
        const sz = this.mem[a];
        if (!sz) return out;
        out[sz & 31] = { addr: a + 1, len: (sz >> 5) + 1 };
        a += (sz >> 5) + 2;
      }
    }

    getProp(o, n) {
      const p = this.findProp(o, n);
      if (!p) return this.rw(this.objTable + 2 * (n - 1));
      return p.len === 1 ? this.mem[p.addr] : this.rw(p.addr);
    }

    removeObj(o) {
      const p = this.parent(o);
      if (!p) return;
      if (this.child(p) === o) {
        this.setChild(p, this.sibling(o));
      } else {
        let c = this.child(p);
        while (c && this.sibling(c) !== o) c = this.sibling(c);
        if (c) this.setSibling(c, this.sibling(o));
      }
      this.setParent(o, 0);
      this.setSibling(o, 0);
    }

    insertObj(o, dest) {
      this.removeObj(o);
      this.setSibling(o, this.child(dest));
      this.setChild(dest, o);
      this.setParent(o, dest);
    }

    // ---- output -----------------------------------------------------------------
    print(s) { if (s) this.out.push(s); }
    takeOutput() {
      const s = this.out.join('');
      this.out = [];
      return s;
    }

    updateStatus() {
      const room = this.global(0);
      this.status = {
        room: this.objName(room),
        score: toSigned(this.global(1)),
        moves: this.global(2),
      };
    }

    // ---- input ------------------------------------------------------------------
    input(line) {
      if (!this.waiting) throw new Error('The game is not waiting for input.');
      const { text, parse } = this.waiting;
      this.waiting = null;
      const max = this.mem[text];
      const s = line.toLowerCase().replace(/[^\x20-\x7e]/g, '').slice(0, max - 1);
      for (let i = 0; i < s.length; i++) this.wb(text + 1 + i, s.charCodeAt(i));
      this.wb(text + 1 + s.length, 0);
      this.tokenize(text, parse, s);
    }

    tokenize(text, parse, s) {
      const maxWords = this.mem[parse];
      const tokens = [];
      let i = 0;
      while (i < s.length) {
        const ch = s[i];
        if (ch === ' ') { i++; continue; }
        if (this.separators.includes(ch)) {
          tokens.push({ word: ch, pos: i });
          i++;
          continue;
        }
        let j = i;
        while (j < s.length && s[j] !== ' ' && !this.separators.includes(s[j])) j++;
        tokens.push({ word: s.slice(i, j), pos: i });
        i = j;
      }
      const n = Math.min(tokens.length, maxWords);
      this.wb(parse + 1, n);
      for (let k = 0; k < n; k++) {
        const t = tokens[k];
        const a = parse + 2 + 4 * k;
        this.ww(a, this.lookup(t.word));
        this.wb(a + 2, t.word.length);
        this.wb(a + 3, t.pos + 1);
      }
    }

    // ---- save / restore ------------------------------------------------------------
    snapshot(resumePC) {
      return {
        format: 'empire-below-zm/1',
        release: this.rw(0x02),
        serial: String.fromCharCode(...this.mem.slice(0x12, 0x18)),
        dynamic: Array.from(this.mem.slice(0, this.staticBase)),
        stack: this.stack.slice(),
        frames: this.frames.map((f) => ({ retPC: f.retPC, locals: f.locals.slice(), base: f.base, store: f.store })),
        locals: this.locals.slice(),
        pc: resumePC,
        rng: this.rng.s,
      };
    }

    // A save taken while the game waits at its prompt (autosaves, the Saves panel). Unlike the
    // SAVE command it does not pass through the parser, so it costs no turn and AGAIN is untouched.
    checkpoint() {
      if (!this.waiting) return null;
      const snap = this.snapshot(this.pc);
      snap.waiting = { text: this.waiting.text, parse: this.waiting.parse };
      return snap;
    }

    // Load a checkpoint() save: the game is back at the prompt it was saved at.
    resume(snap) {
      if (!snap || !snap.waiting) throw new Error('That save can only be loaded with the RESTORE command.');
      this.loadSnapshot(snap);
      this.waiting = { text: snap.waiting.text, parse: snap.waiting.parse };
      this.halted = false;
      this.takeOutput();
    }

    loadSnapshot(snap) {
      if (!snap || snap.format !== 'empire-below-zm/1') throw new Error('Not a save file for this game.');
      if (snap.release !== this.rw(0x02)) throw new Error('That save is from a different release of the game.');
      const dyn = snap.dynamic;
      const keepFlags = this.mem[0x10] & 3;
      for (let i = 0; i < dyn.length; i++) this.mem[i] = dyn[i];
      this.mem[0x10] = (this.mem[0x10] & ~3) | keepFlags;
      this.stack = snap.stack.slice();
      this.frames = snap.frames.map((f) => ({ retPC: f.retPC, locals: f.locals.slice(), base: f.base, store: f.store }));
      this.locals = snap.locals.slice();
      this.pc = snap.pc;
      this.rng.s = snap.rng | 0;
    }

    // ---- execution ---------------------------------------------------------------------
    run(maxSteps = 5_000_000) {
      let steps = 0;
      while (!this.waiting && !this.halted) {
        if (++steps > maxSteps) throw new Error('Runaway execution at pc ' + this.pc.toString(16));
        this.step();
      }
    }

    fetchByte() { return this.mem[this.pc++]; }
    fetchWord() {
      const w = this.rw(this.pc);
      this.pc += 2;
      return w;
    }

    readOperand(type) {
      if (type === 0) return this.fetchWord();
      if (type === 1) return this.fetchByte();
      if (type === 2) return this.getVar(this.fetchByte());
      return undefined;
    }

    branch(cond) {
      const b = this.fetchByte();
      let offset;
      if (b & 0x40) offset = b & 0x3f;
      else {
        offset = ((b & 0x3f) << 8) | this.fetchByte();
        if (offset & 0x2000) offset -= 0x4000;
      }
      if (!!(b & 0x80) !== !!cond) return;
      if (offset === 0) return this.ret(0);
      if (offset === 1) return this.ret(1);
      this.pc += offset - 2;
    }

    store(v) { this.setVar(this.fetchByte(), v); }

    call(addr, args, store) {
      if (addr === 0) {
        if (store !== -1) this.setVar(store, 0);
        return;
      }
      const a = addr * 2;
      const n = this.mem[a];
      const locals = [];
      for (let i = 0; i < n; i++) locals.push(this.rw(a + 1 + 2 * i));
      for (let i = 0; i < args.length && i < n; i++) locals[i] = args[i] & 0xffff;
      this.frames.push({ retPC: this.pc, locals: this.locals, base: this.stack.length, store });
      this.locals = locals;
      this.pc = a + 1 + 2 * n;
    }

    ret(v) {
      const f = this.frames.pop();
      if (!f) throw new Error('Return from main routine');
      this.stack.length = f.base;
      this.locals = f.locals;
      this.pc = f.retPC;
      if (f.store !== -1) this.setVar(f.store, v);
    }

    step() {
      const start = this.pc;
      const op = this.fetchByte();
      let ops = [];
      let kind, num;
      if (op < 0x80) {
        // Long form 2OP
        kind = 2;
        num = op & 0x1f;
        ops.push(op & 0x40 ? this.getVar(this.fetchByte()) : this.fetchByte());
        ops.push(op & 0x20 ? this.getVar(this.fetchByte()) : this.fetchByte());
      } else if (op < 0xc0) {
        const type = (op >> 4) & 3;
        num = op & 0x0f;
        if (type === 3) kind = 0;
        else {
          kind = 1;
          ops.push(this.readOperand(type));
        }
      } else {
        kind = op & 0x20 ? 3 : 2;
        num = op & 0x1f;
        const types = this.fetchByte();
        for (let s = 6; s >= 0; s -= 2) {
          const t = (types >> s) & 3;
          if (t === 3) break;
          ops.push(this.readOperand(t));
        }
      }
      try {
        if (kind === 0) this.op0(num, start);
        else if (kind === 1) this.op1(num, ops[0]);
        else if (kind === 2) this.op2(num, ops);
        else this.opVar(num, ops);
      } catch (e) {
        e.message += ` (opcode ${op.toString(16)} kind ${kind} num ${num} at ${start.toString(16)})`;
        throw e;
      }
    }

    op0(n, start) {
      switch (n) {
        case 0: return this.ret(1); // rtrue
        case 1: return this.ret(0); // rfalse
        case 2: { // print
          const r = this.decode(this.pc);
          this.pc = r.end;
          return this.print(r.text);
        }
        case 3: { // print_ret
          const r = this.decode(this.pc);
          this.pc = r.end;
          this.print(r.text + '\n');
          return this.ret(1);
        }
        case 4: return; // nop
        case 5: { // save (branch)
          const branchPC = this.pc;
          let ok = false;
          if (this.opts.onSave) {
            try { ok = !!this.opts.onSave(this.snapshot(branchPC)); } catch (e) { ok = false; }
          }
          return this.branch(ok);
        }
        case 6: { // restore (branch)
          let snap = null;
          if (this.opts.onRestore) {
            try { snap = this.opts.onRestore(); } catch (e) { snap = null; }
          }
          if (!snap) return this.branch(false);
          try {
            this.loadSnapshot(snap);
          } catch (e) {
            this.print('[' + e.message + ']\n');
            return this.branch(false);
          }
          // Resume as if the SAVE instruction had just succeeded.
          return this.branch(true);
        }
        case 7: { // restart
          const seed = this.rng.s;
          this.reset();
          this.rng.s = seed;
          if (this.opts.onRestart) this.opts.onRestart();
          return;
        }
        case 8: return this.ret(this.stack.pop()); // ret_popped
        case 9: this.stack.pop(); return; // pop
        case 10: this.halted = true; this.updateStatus(); return; // quit
        case 11: return this.print('\n'); // new_line
        case 12: return this.updateStatus(); // show_status
        case 13: return this.branch(true); // verify
        case 15: return this.branch(true); // piracy
        default: throw new Error('Unknown 0OP ' + n);
      }
    }

    op1(n, a) {
      switch (n) {
        case 0: return this.branch(a === 0); // jz
        case 1: { const s = this.sibling(a); this.store(s); return this.branch(s !== 0); }
        case 2: { const c = this.child(a); this.store(c); return this.branch(c !== 0); }
        case 3: return this.store(this.parent(a));
        case 4: { // get_prop_len
          if (a === 0) return this.store(0);
          return this.store((this.mem[a - 1] >> 5) + 1);
        }
        case 5: return this.pokeVar(a, this.peekVar(a) + 1); // inc
        case 6: return this.pokeVar(a, this.peekVar(a) - 1); // dec
        case 7: return this.print(this.decode(a).text); // print_addr
        case 9: return this.removeObj(a);
        case 10: return this.print(this.objName(a)); // print_obj
        case 11: return this.ret(a);
        case 12: this.pc += toSigned(a) - 2; return; // jump
        case 13: return this.print(this.decode(a * 2).text); // print_paddr
        case 14: return this.store(this.peekVar(a)); // load
        case 15: return this.store(~a & 0xffff); // not
        default: throw new Error('Unknown 1OP ' + n);
      }
    }

    op2(n, o) {
      const [a, b] = o;
      switch (n) {
        case 1: return this.branch(o.slice(1).some((x) => x === a)); // je
        case 2: return this.branch(toSigned(a) < toSigned(b)); // jl
        case 3: return this.branch(toSigned(a) > toSigned(b)); // jg
        case 4: { // dec_chk
          const v = toSigned((this.peekVar(a) - 1) & 0xffff);
          this.pokeVar(a, v);
          return this.branch(v < toSigned(b));
        }
        case 5: { // inc_chk
          const v = toSigned((this.peekVar(a) + 1) & 0xffff);
          this.pokeVar(a, v);
          return this.branch(v > toSigned(b));
        }
        case 6: return this.branch(this.parent(a) === b); // jin
        case 7: return this.branch((a & b) === b); // test
        case 8: return this.store(a | b);
        case 9: return this.store(a & b);
        case 10: return this.branch(this.attr(a, b)); // test_attr
        case 11: return this.setAttr(a, b, true);
        case 12: return this.setAttr(a, b, false);
        case 13: return this.pokeVar(a, b); // store
        case 14: return this.insertObj(a, b);
        case 15: return this.store(this.rw((a + 2 * toSigned(b)) & 0xffff)); // loadw
        case 16: return this.store(this.mem[(a + toSigned(b)) & 0xffff]); // loadb
        case 17: return this.store(this.getProp(a, b)); // get_prop
        case 18: { const p = this.findProp(a, b); return this.store(p ? p.addr : 0); }
        case 19: { // get_next_prop
          if (b === 0) {
            const sz = this.mem[this.firstProp(a)];
            return this.store(sz & 31);
          }
          const p = this.findProp(a, b);
          if (!p) throw new Error('get_next_prop on missing property');
          return this.store(this.mem[p.addr + p.len] & 31);
        }
        case 20: return this.store(toSigned(a) + toSigned(b));
        case 21: return this.store(toSigned(a) - toSigned(b));
        case 22: return this.store(Math.imul(toSigned(a), toSigned(b)));
        case 23: {
          if (toSigned(b) === 0) throw new Error('Division by zero');
          return this.store(Math.trunc(toSigned(a) / toSigned(b)));
        }
        case 24: {
          if (toSigned(b) === 0) throw new Error('Division by zero');
          return this.store(toSigned(a) % toSigned(b));
        }
        default: throw new Error('Unknown 2OP ' + n);
      }
    }

    opVar(n, o) {
      switch (n) {
        case 0: return this.call(o[0], o.slice(1), this.fetchByte()); // call
        case 1: return this.ww((o[0] + 2 * toSigned(o[1])) & 0xffff, o[2]); // storew
        case 2: return this.wb((o[0] + toSigned(o[1])) & 0xffff, o[2]); // storeb
        case 3: { // put_prop
          const p = this.findProp(o[0], o[1]);
          if (!p) throw new Error('put_prop on missing property ' + o[1] + ' of object ' + o[0]);
          if (p.len === 1) this.wb(p.addr, o[2]);
          else this.ww(p.addr, o[2]);
          return;
        }
        case 4: // sread
          this.updateStatus();
          this.waiting = { text: o[0], parse: o[1] };
          return;
        case 5: return this.print(this.zscii(o[0])); // print_char
        case 6: return this.print(String(toSigned(o[0]))); // print_num
        case 7: { // random
          const r = toSigned(o[0]);
          if (r > 0) return this.store(1 + Math.floor(nextRandom(this.rng) * r));
          this.rng.s = r === 0 ? Date.now() | 0 : r;
          return this.store(0);
        }
        case 8: return this.stack.push(o[0]); // push
        case 9: { // pull
          const v = this.stack.pop();
          return this.pokeVar(o[0], v);
        }
        case 10: case 11: return; // split_window / set_window: single-window display
        case 19: case 20: case 21: return; // output_stream / input_stream / sound_effect: ignored
        default: throw new Error('Unknown VAR ' + n);
      }
    }
  }

  G.ZMachine = ZMachine;
  if (typeof module !== 'undefined' && module.exports) module.exports = ZMachine;
})(typeof globalThis !== 'undefined' ? globalThis : this);
