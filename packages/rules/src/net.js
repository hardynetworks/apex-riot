// How a race travels between the server and the players' pages.
// Server -> page, 20 times a second: one packed picture of the whole race (writeState).
// Page -> server: numbered button presses, one per 1/60 s step (packInputs).
// Predictor runs the same Sim on the page a few steps ahead of the server, then lines up with each picture.
import { ITEMS } from './data.js';
import { mod } from './track.js';

export const STEP = 1 / 60, SNAP_EVERY = 3;
const IDS = Object.keys(ITEMS), KINDS = ['', 'spin', 'blast', 'tumble'], BITS = ['gas', 'brake', 'drift', 'item', 'back'];
const cl = (v, a, b) => (v < a ? a : v > b ? b : v);

/* ---------------------------------------------------------------- one step of buttons in two bytes */
export const cleanInput = i => ({ steer: Math.round(cl(+i.steer || 0, -1, 1) * 127) / 127, gas: !!i.gas, brake: !!i.brake, drift: !!i.drift, item: !!i.item, back: !!i.back, pitch: Math.sign(Math.round(+i.pitch || 0)) });
const bits = i => BITS.reduce((a, n, j) => a | (i[n] ? 1 << j : 0), 0) | ((i.pitch || 0) + 1 << 5);
const unbits = (s, b) => { const o = { steer: s / 127, pitch: (b >> 5 & 3) - 1 }; BITS.forEach((n, j) => { o[n] = !!(b >> j & 1); }); return o; };
export function packInputs(seq, list) { const b = new Uint8Array(4 + list.length * 2), v = new DataView(b.buffer); v.setUint32(0, seq); list.forEach((i, n) => { v.setInt8(4 + n * 2, Math.round((i.steer || 0) * 127)); b[5 + n * 2] = bits(i); }); return b; }
export function readInputs(b) {
  if (!(b instanceof Uint8Array) || b.length < 6 || b.length > 4 + 2 * 60 || b.length % 2) return null;
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength), out = [], seq = v.getUint32(0);
  for (let p = 4; p < b.length; p += 2) { const i = unbits(Math.max(-127, v.getInt8(p)), v.getUint8(p + 1)); i.pitch = Math.min(1, i.pitch); out.push(i); }
  return { seq, list: out };
}

/* ---------------------------------------------------------------- the picture */
class W { constructor(n = 8192) { this.b = new Uint8Array(n); this.v = new DataView(this.b.buffer); this.p = 0; }
  u8(x) { this.v.setUint8(this.p++, cl(Math.round(x) || 0, 0, 255)); } i8(x) { this.v.setInt8(this.p++, cl(Math.round(x) || 0, -128, 127)); }
  u16(x) { this.v.setUint16(this.p, cl(Math.round(x) || 0, 0, 65535)); this.p += 2; } i16(x) { this.v.setInt16(this.p, cl(Math.round(x) || 0, -32768, 32767)); this.p += 2; }
  u32(x) { this.v.setUint32(this.p, x >>> 0); this.p += 4; } f(x) { this.v.setFloat32(this.p, x); this.p += 4; } }
class Rd { constructor(b) { this.v = new DataView(b.buffer, b.byteOffset, b.byteLength); this.p = 0; }
  u8() { return this.v.getUint8(this.p++); } i8() { return this.v.getInt8(this.p++); } u16() { this.p += 2; return this.v.getUint16(this.p - 2); } i16() { this.p += 2; return this.v.getInt16(this.p - 2); } u32() { this.p += 4; return this.v.getUint32(this.p - 4); } f() { this.p += 4; return this.v.getFloat32(this.p - 4); } }
// [name, kind]: f float, c hundredths, a angle, t seconds, b small whole number, s signed small number
const F = Object.entries({ prog: 'f', safe: 'f', pressT: 'f', takeoff: 'f', orbit: 'f', time: 'f', bumpT: 'f', d: 'c', h: 'c', vh: 'c', v: 'c', vd: 'c', g0: 'c', yaw: 'a', look: 'a', w: 'a',
  roll: 't', charge: 't', boost: 't', boostK: 't', airT: 't', draft: 't', draftB: 't', spin: 't', spinA: 't', inv: 't', star: 't', rail: 't', shrink: 't', ink: 't', ghost: 't', gold: 't', flare: 't', chomp: 't', bite: 't', spinB: 't', fall: 't', resc: 't', stall: 't', holdT: 't', wrong: 't',
  coins: 'b', rollN: 'b', tier: 'b', trick: 'b', place: 'b', lap: 'b', balloons: 'b', score: 'b', drift: 's', dir: 's' });
const FLAGS = ['air', 'hop', 'glide', 'started', 'done', 'trail', 'auto', 'smart', 'off', 'ag', 'away', 'rev'];

// acks: for each kart, the number of the last button step the server has used
export function writeState(sim, tick, acks = []) {
  const w = new W(); w.u32(tick); w.f(sim.time); w.u32(sim.nid); w.f(sim.limit ?? -1); w.u8(sim.over ? 1 : 0); w.u8(sim.k.length);
  for (const k of sim.k) {
    w.u32(acks[k.i] || 0); let fl = 0; FLAGS.forEach((n, j) => { if (k[n]) fl |= 1 << j; }); w.u16(fl);
    for (const [n, t] of F) { const x = n === 'safe' ? k.safe ?? -1 : k[n]; if (t === 'f') w.f(x || 0); else if (t === 'c') w.i16((x || 0) * 100); else if (t === 'a') w.i16((x || 0) * 4000); else if (t === 't') w.u16(x > 0 ? Math.max(1, x * 500) : 0); else if (t === 'b') w.u8(x); else w.i8(x); }
    w.f(k.gasAt ?? 99); w.u8(KINDS.indexOf(k.kind || '')); w.i8(k.ramp ? sim.t.ramps.indexOf(k.ramp) : -1); w.f(k.human && !k.auto && !k.done ? 1 : k.ai.pace || 1);
    const l = k.last || {}; w.i8((l.steer || 0) * 127); w.u8(bits({ ...l, pitch: Math.sign(Math.round((l.pitch || 0) * 2)) }));
    w.u8(k.items.length); for (const it of k.items) { w.u8(IDS.indexOf(it.id)); w.u8(it.n); w.u8(it.on ? 1 : 0); w.u8(it.list ? it.list.length : 0); for (const x of it.list || []) w.u8(IDS.indexOf(x)); }
  }
  const th = sim.things.slice(0, 120); w.u8(th.length);
  for (const t of th) { w.u32(t.n); w.u8(IDS.indexOf(t.id)); w.u8((t.fly ? 1 : 0) | (t.lock ? 2 : 0) | (t.back ? 4 : 0)); w.i8(t.own); w.i8(t.on ?? -1); w.i8(t.tgt ?? -1); w.f(t.s); w.i16(t.d * 100); w.i16(t.h * 100); w.i16(t.vs * 100); w.i16(t.vd * 100); w.i16(t.vh * 100); w.u16(t.age * 500); w.u16(Math.max(0, t.life) * 500); }
  for (const a of [sim.t.boxes, sim.t.coins]) { const off = []; a.forEach((b, i) => { if (b.off > 0) off.push([i, b.off]); }); w.u8(off.length); for (const [i, o] of off) { w.u8(i); w.u8(o * 25); } }
  return w.b.slice(0, w.p);
}
export function readState(sim, buf) {
  const r = new Rd(buf), T = sim.t, tick = r.u32(), acks = []; sim.time = r.f(); sim.nid = r.u32(); const lim = r.f(); sim.limit = lim < 0 ? undefined : lim; sim.over = !!r.u8(); const n = r.u8();
  if (n !== sim.k.length) throw new Error('This update is for another race');
  for (const k of sim.k) {
    acks.push(r.u32()); const fl = r.u16(); FLAGS.forEach((m, j) => { k[m] = !!(fl >> j & 1); });
    for (const [m, t] of F) k[m] = t === 'f' ? r.f() : t === 'c' ? r.i16() / 100 : t === 'a' ? r.i16() / 4000 : t === 't' ? r.u16() / 500 : t === 'b' ? r.u8() : r.i8();
    if (k.safe < 0) k.safe = undefined; k.s = mod(k.prog, sim.L); const g = r.f(); k.gasAt = g > 90 ? null : g; k.kind = KINDS[r.u8()]; const ri = r.i8(); k.ramp = ri < 0 ? undefined : T.ramps[ri]; k.ai.pace = r.f(); k.bot = true;
    const s = r.i8(), b = r.u8(); k.last = k.ninp = unbits(s, b); k.items = [];
    for (let i = r.u8(); i > 0; i--) { const it = { id: IDS[r.u8()], n: r.u8() }; if (r.u8()) it.on = 1; const m = r.u8(); if (m) { it.list = []; for (let j = 0; j < m; j++) it.list.push(IDS[r.u8()]); } k.items.push(it); }
  }
  sim.things = []; for (let i = r.u8(); i > 0; i--) { const t = { n: r.u32(), id: IDS[r.u8()] }, f = r.u8(); t.fly = f & 1; t.lock = f & 2; t.back = f & 4; t.own = r.i8(); t.on = r.i8(); t.tgt = r.i8(); t.s = r.f(); t.d = r.i16() / 100; t.h = r.i16() / 100; t.vs = r.i16() / 100; t.vd = r.i16() / 100; t.vh = r.i16() / 100; t.age = r.u16() / 500; t.life = r.u16() / 500; sim.things.push(t); }
  for (const a of [T.boxes, T.coins]) { for (const b of a) b.off = 0; for (let i = r.u8(); i > 0; i--) { const j = r.u8(), o = r.u8() / 25; if (a[j]) a[j].off = o; } }
  return { tick, acks };
}

/* ---------------------------------------------------------------- on the server: one player's button queue */
export class InputQueue {
  constructor() { this.q = []; this.ack = 0; this.last = {}; this.dry = 0; this.low = 99; this.n = 0; }
  push(m) { let s = m.seq; for (const i of m.list) { if (s > this.ack && (!this.q.length || s > this.q[this.q.length - 1].s)) this.q.push({ s, i }); s++; } if (this.q.length > 40) this.q.splice(0, this.q.length - 40); }
  next() {
    if (++this.n >= 60) { this.n = 0; if (this.low > 1 && this.low < 99 && this.q.length > 1) this.skip(); this.low = 99; } this.low = Math.min(this.low, this.q.length);
    if (this.q.length > 14) this.skip();
    const x = this.q.shift(); if (x) { this.ack = x.s; this.last = x.i; this.dry = 0; } else this.dry++; return this.last;
  }
  // a queue that never empties is only delay: fold two steps into one without losing a press
  skip() { const [a, b] = this.q; for (const n of ['drift', 'item']) if (a.i[n] && !this.last[n]) b.i = { ...b.i, [n]: true }; this.q.shift(); }
  get quiet() { return this.dry * STEP; }
}

/* ---------------------------------------------------------------- on the page */
const wrap = a => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
export class Predictor {
  constructor(sim, me) { this.sim = sim; this.me = sim.me = me; sim.predict = true; this.seq = 0; this.wait = []; this.out = []; this.acc = 0; this.ready = false; this.a = 1;
    this.v = sim.k.map(k => Object.assign(Object.create(k), { e: { p: 0, d: 0, h: 0, y: 0 }, p0: null })); this.view(); }
  // where each kart should be drawn: between the last two steps, plus a correction that fades out
  spot(v, k) { const f = v.p0, a = this.a; return f ? { p: f.p + (k.prog - f.p) * a, d: f.d + (k.d - f.d) * a, h: f.h + (k.h - f.h) * a, y: f.y + wrap(k.yaw - f.y) * a } : { p: k.prog, d: k.d, h: k.h, y: k.yaw }; }
  mark() { this.sim.k.forEach((k, i) => { this.v[i].p0 = { p: k.prog, d: k.d, h: k.h, y: k.yaw }; }); }
  view() { this.sim.k.forEach((k, i) => { const v = this.v[i], x = this.spot(v, k), e = v.e; v.prog = x.p + e.p; v.s = mod(v.prog, this.sim.L); v.d = x.d + e.d; v.h = x.h + e.h; v.yaw = x.y + e.y; }); return this.v; }
  apply(buf) {
    const s = this.sim, before = this.ready ? s.k.map((k, i) => this.spot(this.v[i], k)) : null, r = readState(s, buf); this.tick = r.tick;
    if (this.me >= 0) { const a = r.acks[this.me]; while (this.wait.length && this.wait[0].s <= a) this.wait.shift(); }
    s.live = false; this.mark(); for (const w of this.wait) { this.mark(); s.step(STEP, { [this.me]: w.i }); } s.live = true; s.ev.length = 0;
    if (before) s.k.forEach((k, i) => { const v = this.v[i], x = this.spot(v, k), b = before[i], e = v.e; e.p += b.p - x.p; e.d += b.d - x.d; e.h += b.h - x.h; e.y = wrap(e.y + b.y - x.y); if (Math.abs(e.p) > 9 || Math.abs(e.d) > 5 || Math.abs(e.h) > 5) e.p = e.d = e.h = e.y = 0; });
    this.ready = true;
  }
  // returns the events this page is allowed to show early (your own driving)
  frame(dt, input) {
    if (!this.ready) return []; const ev = []; this.acc = Math.min(this.acc + dt, 0.12);
    while (this.acc >= STEP) { this.acc -= STEP; if (this.me >= 0 && this.wait.length > 45) continue; // the connection is stuck: hold still
      const i = cleanInput(input); this.mark(); if (this.me >= 0) { this.wait.push({ s: ++this.seq, i }); this.out.push(i); } this.sim.step(STEP, { [this.me]: i }); ev.push(...this.sim.events()); }
    this.a = this.acc / STEP; const q = Math.exp(-9 * dt); for (const v of this.v) for (const n in v.e) v.e[n] *= q; this.view(); return ev;
  }
  // button steps not sent yet
  flush() { if (!this.out.length) return null; const m = packInputs(this.seq - this.out.length + 1, this.out.slice(-60)); this.out = []; return m; }
}
// things you see at once on your own kart; the server's copy of these is skipped
export const EARLY = new Set(['hop', 'launch', 'stall', 'spark', 'turbo', 'pad', 'coin', 'box', 'trick', 'glide', 'jump', 'land', 'wall', 'scrape', 'use', 'nitro', 'star', 'rail', 'draft', 'horn', 'fall', 'rescue', 'drop', 'chomp', 'bump', 'spinboost', 'ink', 'bolt']);
