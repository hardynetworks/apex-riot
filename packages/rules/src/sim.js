// The race itself: driving, drifting, items, computer drivers, laps and points.
// No drawing here. The server runs it for real; each player's page runs the same code a few steps ahead
// (predict = true), so driving feels instant. In that mode nothing random or shared is decided locally:
// hits, item draws, laps and finishes always come from the server (see net.js).
import { mod } from './track.js';
import { CC, ITEMS, pickItem, BATTLE } from './data.js';

const clamp = (x, a, b) => x < a ? a : x > b ? b : x, wrap = a => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
export const TURBO = [0, 0.62, 1.67, 2.63]; // boost seconds for blue, orange, purple sparks
const LEVELS = { easy: { v: 0.87, drift: 0, aim: 0.35, use: 6 }, normal: { v: 0.935, drift: 1, aim: 0.6, use: 4 }, hard: { v: 0.975, drift: 2, aim: 0.85, use: 2.8 }, expert: { v: 1.0, drift: 3, aim: 1, use: 2 } };

export class Sim {
  // racers: [{name, stats, human, smart, auto}] in grid order
  constructor(track, racers, opt = {}) {
    this.t = track; this.L = track.L; this.opt = { cc: 150, laps: 3, level: 'normal', items: 'all', mode: 'race', ...opt };
    this.base = CC[this.opt.cc]; this.time = -4.2; this.ev = []; this.things = []; this.finished = []; this.rand = opt.rand || Math.random; this.blueCd = 20; this.boltCd = 30; this.over = false; this.nid = 1; this.predict = false; this.live = true; this.me = -1; this.trial = this.opt.mode === 'trial';
    if (this.trial) track.boxes.length = 0;
    track.boxes.forEach(b => b.off = 0); track.coins.forEach(c => c.off = 0);
    this.k = racers.map((r, i) => {
      const row = Math.floor(i / 2), battle = this.opt.mode === 'battle', prog = battle ? i * track.L / racers.length : -7 - row * 5.2 - (i % 2) * 2.4;
      return { i, name: r.name, human: r.human, bot: !r.human, smart: !!r.smart, st: r.stats, prog, s: mod(prog, track.L), d: battle ? (i % 2 ? 5 : -5) : (i % 2 ? 1 : -1) * 3.2, h: 0, vh: 0, v: 0, yaw: battle && i % 2 ? Math.PI : 0, look: 0, vd: 0, air: false, g0: 0,
        dir: battle && i % 2 ? -1 : 1, coins: 0, items: this.trial ? [{ id: 'nitro3', n: 3 }] : [], roll: 0, rollN: 0, drift: 0, charge: 0, tier: 0, hop: false, boost: 0, boostK: 1.3, trick: 0, pressT: -9, airT: 0, takeoff: -9, draft: 0, draftB: 0,
        spin: 0, spinA: 0, kind: '', inv: 0, star: 0, rail: 0, shrink: 0, ink: 0, ghost: 0, gold: 0, flare: 0, chomp: 0, bite: 0, spinB: 0, fall: 0, resc: 0, glide: false, wrong: 0, place: i + 1, lap: 1, best: 0, lapT: 0, laps: [], done: false, time: 0,
        trail: false, holdT: 0, away: false, auto: !!r.auto, ninp: {}, ramp: undefined, w: 0, safe: undefined, started: false, bumpT: -9, pressed: 0, off: 0, gasAt: null, stall: 0, balloons: 5, score: 0, orbit: this.nid * 0.7, inp: {}, last: {}, ai: { lane: (this.rand() - 0.5) * 5, think: this.rand() * 3, use: 3 + this.rand() * 4, wob: this.rand() * 9, v: 1 + (this.rand() - 0.5) * 0.035 } };
    });
  }
  emit(type, k, x = {}) { if (this.predict && (!this.live || !k || k.i !== this.me)) return; this.ev.push({ type, k: k ? k.i : -1, s: k?.s, d: k?.d, h: k?.h, ...x }); }
  events() { const e = this.ev; this.ev = []; return e; }

  step(dt, inputs) {
    this.time += dt; const T = this.t;
    if (this.blueCd > 0) this.blueCd -= dt; if (this.boltCd > 0) this.boltCd -= dt;
    for (const b of T.boxes) if (b.off > 0) b.off -= dt; for (const c of T.coins) if (c.off > 0) c.off -= dt;
    for (const k of this.k) { const mine = inputs[k.i] && !k.done && !k.auto, inp = mine ? inputs[k.i] : this.predict ? k.ninp : this.bot(k, dt); this.drive(k, inp, dt); }
    if (!this.trial) this.bumps(dt); this.move(dt); this.rank();
  }

  /* ---------------------------------------------------------------- driving */
  drive(k, inp, dt) {
    const T = this.t, L = this.L, st = k.st, go = this.time >= 0, last = k.last; k.last = inp;
    const press = n => inp[n] && !last[n], let_ = n => !inp[n] && last[n];
    for (const n of ['inv', 'star', 'shrink', 'ink', 'ghost', 'gold', 'flare', 'chomp', 'bite', 'spinB', 'draftB', 'stall', 'resc']) if (k[n] > 0) k[n] = Math.max(0, k[n] - dt);
    k.orbit += dt * 3.2;
    // starting line: press gas on "2" for the best launch, too early and you stall
    if (!go) {
      if (inp.gas && k.gasAt === null) k.gasAt = this.time; if (!inp.gas) k.gasAt = null; k.v = 0;
      k.rev = inp.gas ? 1 : 0; return;
    }
    if (!k.started) { k.started = true; const g = k.gasAt;
      if (g !== null) { if (g < -2.06) { k.stall = 1.3; this.emit('stall', k); } else { const b = g < -1.5 ? 1.7 : g < -0.7 ? 1 : 0.4; this.kick(k, b, 1.32); this.emit('launch', k, { b }); } } }
    // off the edge: the rescue drone brings you back, minus three coins
    if (k.fall > 0) { k.fall -= dt; k.vh -= 26 * dt; k.h += k.vh * dt; k.d += k.vd * dt; k.v *= 1 - dt;
      if (k.fall <= 0) { let s = k.safe ?? k.s; k.prog += T.delta(s, k.s); k.s = mod(s, L); k.d = clamp(k.d, -2, 2); k.h = 6; k.vh = 0; k.vd = 0; k.v = 0; k.yaw = k.dir < 0 ? Math.PI : 0; k.resc = 1.6; k.inv = 3.4; k.air = false; k.drift = 0; k.boost = 0; k.look = 0; k.glide = false; this.loseCoins(k, 3); this.emit('rescue', k); }
      return; }
    if (k.resc > 0) { k.h = Math.max(0, k.resc / 1.6 * 6); k.v = 0; if (press('drift')) k.pressT = this.time; if (k.resc <= 0.02) { k.h = 0; if (this.time - k.pressT < 0.4) this.kick(k, 0.8); } return; }

    const kap = T.i(T.k, k.s), w = T.i(T.w, k.s), sl = T.i(T.sl, k.s), sr = T.i(T.sr, k.s), ag = T.has(k.s, 1), ice = T.has(k.s, 8);
    k.ag = ag;
    let steer = clamp(inp.steer || 0, -1, 1);
    // railshot: autopilot missile
    if (k.rail > 0) { k.rail -= dt; k.inv = 0.4; const near = this.place(k) <= 2 && k.rail < 4.2; if (near) k.rail = Math.min(k.rail, 0.4);
      k.v += (this.base * 1.75 - k.v) * Math.min(1, dt * 5); k.d += -k.d * dt * 2.4; k.yaw += wrap((k.dir < 0 ? Math.PI : 0) - k.yaw) * dt * 8; this.advance(k, k.v * dt * k.dir); k.h = Math.max(0.5, T.ground(k.s, k.d)); k.look = 0; k.drift = 0; k.air = false; k.glide = false; k.spin = 0; k.safe = T.has(k.s, 4) ? k.safe : k.s; if (k.rail <= 0) { this.kick(k, 0.8); if (T.has(k.s, 4)) { k.air = true; k.glide = true; k.vh = 3; } } return; }

    const off = !k.air && Math.abs(k.d) > w; k.off = off ? 1 : 0;
    // smart steering: keeps you on the road (and blocks purple sparks, like the original)
    if (k.smart && !k.drift && !k.spin) { const ahead = k.d + Math.sin(k.yaw) * k.v * 0.45 - T.i(T.k, k.s + k.v * 0.35) * k.v * 9 * 0; const lim = w - 1.2; if (ahead > lim) steer = Math.min(steer, -clamp((ahead - lim) * 0.35, 0, 1)); if (ahead < -lim) steer = Math.max(steer, clamp((-lim - ahead) * 0.35, 0, 1)); }

    /* speed */
    const boosting = k.boost > 0 || k.star > 0;
    let max = this.base * (0.955 + st[0] * 0.015) * (1 + k.coins * 0.0065) * (k.ai && k.bot ? k.ai.pace || 1 : 1);
    if (k.boost > 0) max *= k.boostK; if (k.star > 0) max *= 1.18; if (k.draftB > 0) max *= 1.13; if (k.chomp > 0) max *= 1.03; if (k.spinB > 0) max *= 1.18;
    if (k.shrink > 0) max *= 0.68; if (off && !boosting) max *= 0.5 + st[4] * 0.055; if (k.trail) max *= 1;
    if (k.spin > 0) { k.spin -= dt; k.spinA += dt * 13; k.v *= Math.pow(k.kind === 'spin' ? 0.25 : 0.12, dt); if (k.spin <= 0) { k.spinA = 0; k.inv = 1.6; } steer = 0; k.drift = 0; }
    else if (k.stall > 0) { k.v = 0; }
    else {
      const acc = (9 + st[1] * 2.6) * (boosting ? 4 : 1), gas = inp.gas || k.boost > 0;
      if (inp.brake && !k.boost) { if (k.v > 0.5) k.v -= 42 * dt; else k.v = Math.max(-9, k.v - 12 * dt); }
      else if (gas) { if (k.v < max) k.v = Math.min(max, k.v + acc * dt * (k.v < 0 ? 3 : 1.25 - 0.75 * k.v / max)); else k.v += (max - k.v) * dt * 1.9; }
      else k.v += -k.v * dt * 0.75;
      if (off && k.v > max) k.v += (max - k.v) * dt * 4;
    }
    if (k.boost > 0) k.boost -= dt;

    /* hop, drift, sparks */
    if (press('drift')) { k.pressT = this.time;
      if (!k.air && !k.spin) { const r = T.onRamp(k.s, k.d); if (!r) { k.vh = 4.6; k.h += 0.02; k.air = true; k.hop = true; k.airT = 0; this.emit('hop', k); } }
      else if (k.air && !k.hop && this.time - k.takeoff < 0.45 && !k.trick) this.trick(k, steer); }
    if (k.drift) {
      if (!inp.drift || k.v < this.base * 0.38 || k.spin > 0) { if (!inp.drift && k.tier && !k.spin) { this.kick(k, TURBO[k.tier], 1.24 + k.tier * 0.02); this.emit('turbo', k, { tier: k.tier }); } k.drift = 0; k.charge = 0; k.tier = 0; }
      else { const inward = steer * k.drift; k.charge += dt * (0.85 + 0.55 * Math.max(0, inward) - 0.25 * Math.max(0, -inward)) * (0.82 + st[5] * 0.07); const c = k.charge, nt = c > 2.8 && !k.smart ? 3 : c > 1.6 ? 2 : c > 0.65 ? 1 : 0; if (nt > k.tier) this.emit('spark', k, { tier: nt }); k.tier = nt; }
    }
    /* steering. turn radius is what matters, so it feels the same at any speed */
    const sp = Math.abs(k.v), rmin = 27 - st[3] * 1.3; let rate;
    if (k.drift) { const inward = steer * k.drift; rate = k.drift * sp / (inward > 0 ? 27 - 11.5 * inward : 27 - 55 * inward); }
    else rate = steer * sp / (sp < 12 ? 9 + sp * (rmin - 9) / 12 : rmin);
    if (k.air) rate *= k.glide ? 0.8 : 0.45; if (k.v < 0) rate = -rate;
    k.w = (k.w || 0) + (rate - (k.w || 0)) * Math.min(1, dt * (ice ? 3.2 : k.drift ? 9 : 13));
    k.yaw = wrap(k.yaw + k.w * dt);
    const wantLook = k.drift ? k.drift * (0.42 + 0.16 * steer * k.drift) : steer * 0.07; k.look += (wantLook - k.look) * Math.min(1, dt * 8);

    /* move along the road */
    const ds = k.v * Math.cos(k.yaw) * dt / clamp(1 - k.d * kap, 0.35, 2);
    k.vd *= Math.pow(0.02, dt); k.d += (k.v * Math.sin(k.yaw) + k.vd) * dt;
    if (!k.air || !k.glide) k.yaw = wrap(k.yaw - T.i(T.k, k.s) * ds); else k.yaw = wrap(k.yaw - T.i(T.k, k.s) * ds * 0.75);
    this.advance(k, ds);

    /* walls and edges */
    const lim = k.d > 0 ? w + sr - 0.9 : w + sl - 0.9, open = T.has(k.s, 2), over = Math.abs(k.d) - lim;
    if (over > 0) {
      if (open) { if (over > 1.6 && k.h < 6) this.drop(k); else if (k.h >= 6 && over > 8) k.d = Math.sign(k.d) * (lim + 8); }
      else { const side = Math.sign(k.d), into = Math.sin(k.yaw) * side * Math.sign(k.v); k.d = side * lim;
        if (into > 0) { if (into > 0.25) { k.v *= 1 - into * 0.45; this.emit('wall', k, { side, hard: into }); } else { k.v *= 1 - dt * 0.7; if (this.rand() < dt * 12) this.emit('scrape', k, { side }); }
          const head = Math.cos(k.yaw) >= 0 ? 0 : Math.PI; k.yaw = wrap(head + wrap(k.yaw - head) * (into > 0.25 ? 0.15 : 0.6)); if (into > 0.5) { k.drift = 0; k.charge = 0; k.tier = 0; } } k.vd = -side * 2; }
    }
    /* height: ramps, jumps, gliding */
    if (k.fall > 0) return;
    const g = T.ground(k.s, k.d);
    if (!k.air) {
      const slope = (g - k.g0) / dt;
      if (g < k.h - 0.4) { const big = k.h > 1; k.air = true; k.hop = false; k.airT = 0; k.takeoff = this.time; k.vh = clamp(k.ramp ? k.h * 1.7 + 2.4 : 0, 0, 9); const r = k.ramp; k.glide = !!(r && r.glide); if (k.glide) { this.emit('glide', k); k.v = Math.max(k.v, 28); } else { if (T.has(k.s + 4, 4)) { k.v = Math.max(k.v, 31); k.vh = Math.max(k.vh, 7.5); } this.emit('jump', k); } k.trick = 0; if (big && this.time - k.pressT < 0.28) this.trick(k, steer); }
      else { k.h = g; k.ramp = T.onRamp(k.s, k.d); }
    } else {
      k.airT += dt;
      if (k.glide) { const p = clamp(inp.pitch || 0, -1, 1), inGap = T.has(k.s, 4) || T.has(k.s + 12, 4), sink = inGap ? -1.25 - (p < 0 ? 2.2 * -p : -0.7 * p) : -6.5; k.vh += (sink - k.vh) * dt * 1.7; const gv = this.base * (1.02 - p * 0.09); if (k.boost <= 0) k.v += (Math.max(gv, 28) - k.v) * dt; }
      else k.vh -= (k.vh > 0 ? 20 : 27) * dt;
      k.h += k.vh * dt;
      if (k.h <= g) { k.h = g; const wasHop = k.hop; k.air = false; k.hop = false;
        if (k.glide || k.trick) this.kick(k, k.trick ? 0.95 : 0.6, 1.27); this.emit('land', k, { hard: !wasHop, trick: k.trick }); k.glide = false; k.trick = 0; k.vh = 0;
        if (inp.drift && Math.abs(steer) > 0.2 && k.v > this.base * 0.42 && !k.spin) { k.drift = Math.sign(steer); k.charge = 0; k.tier = 0; } }
      else if (k.h < -3) this.drop(k);
    }
    if (inp.drift && !k.drift && !k.air && !k.spin && Math.abs(steer) > 0.5 && k.v > this.base * 0.5 && this.time - k.pressT < 0.7 && this.time - k.pressT > 0.3) { k.drift = Math.sign(steer); k.charge = 0; }
    k.g0 = k.h;
    if (!k.air && !T.has(k.s, 4) && !T.has(k.s + 25, 4) && Math.abs(k.d) < w) k.safe = k.s;

    /* pads, boxes, coins */
    if (!k.air) for (const p of T.pads) if (Math.abs(T.delta(k.s, p.s)) < 2.6 && Math.abs(k.d - p.d) < 2) { if (k.boost < 0.8) this.emit('pad', k); this.kick(k, 0.9, 1.3); }
    if (k.h < 2.6) {
      if (this.opt.items !== 'off') for (const b of T.boxes) if (b.off <= 0 && Math.abs(T.delta(k.s, b.s)) < 1.7 && Math.abs(k.d - b.d) < 1.65) { b.off = 2.2; this.emit('box', k, { bs: b.s, bd: b.d }); if (k.items.length + k.rollN < 2) { k.rollN = Math.min(2 - k.items.length, k.rollN + (b.dbl ? 2 : 1)); if (k.roll <= 0) k.roll = 2.4; } }
      if (this.opt.mode !== 'battle') for (const c of T.coins) if (c.off <= 0 && Math.abs(T.delta(k.s, c.s)) < 1.5 && Math.abs(k.d - c.d) < 1.5) { c.off = 8; if (k.coins < 10) k.coins++; k.boost = Math.max(k.boost, 0.12); this.emit('coin', k); }
    }
    if (k.roll > 0) { k.roll -= dt; if (press('item') && k.roll < 1.6) k.roll = Math.min(k.roll, 0.1); if (k.roll <= 0 && this.predict) k.roll = 0.001; else if (k.roll <= 0) { k.items.push(this.deal(k)); k.rollN--; k.roll = k.rollN > 0 && k.items.length < 2 ? 0.5 : 0; if (!k.roll) k.rollN = 0; this.emit('got', k); } }
    else if (k.items.length) {
      const it = k.items[0], canTrail = ['oil', 'puck', 'seek', 'bomb'].includes(it.id);
      if (inp.item) { k.holdT += dt; if (canTrail && k.holdT > 0.16) k.trail = true; }
      if (let_('item') && canTrail) this.use(k, inp.back); else if (press('item') && !canTrail) this.use(k, inp.back);
      if (!inp.item) { k.holdT = 0; k.trail = false; }
    }
    if (!k.items.length) k.trail = false;
    if (k.gold > 0 && press('item') && k.items[0]?.id === 'gold') { /* used in use() */ }
    if (k.chomp > 0) this.snap(k);
    /* slipstream */
    let near = false; if (!this.trial && !k.air && k.v > this.base * 0.7) for (const o of this.k) if (o !== k) { const x = T.delta(o.s, k.s) * k.dir; if (x > 3 && x < 14 && Math.abs(o.d - k.d) < 1.5 && !o.ghost) near = true; }
    k.draft = near ? k.draft + dt : Math.max(0, k.draft - dt * 2); if (k.draft > 1.5) { k.draft = 0; k.draftB = 1.4; this.emit('draft', k); }
    k.wrong = Math.cos(k.yaw) * k.dir < -0.3 && k.v > 4 && this.opt.mode !== 'battle' ? k.wrong + dt : 0;
  }
  advance(k, ds) { k.prog += ds; k.s = mod(k.prog, this.L); }
  trick(k, steer) { k.trick = steer > 0.3 ? 2 : steer < -0.3 ? 3 : 1; this.emit('trick', k, { n: k.trick }); }
  drop(k) { if (k.fall > 0) return; if (k.star > 0) k.star = 0; k.fall = 1; k.vd = Math.sign(k.d) * 4; k.glide = false; k.drift = 0; k.tier = 0; k.spin = 0; k.trail = false; this.emit('fall', k); }
  kick(k, t, f = 1.3) { k.boost = Math.max(k.boost, t); k.boostK = f; }
  loseCoins(k, n) { const m = Math.min(k.coins, n); k.coins -= m; if (m) this.emit('drop', k, { n: m }); }

  /* ---------------------------------------------------------------- bumping */
  bumps() {
    const T = this.t, K = this.k;
    for (let a = 0; a < K.length; a++) for (let b = a + 1; b < K.length; b++) {
      const p = K[a], q = K[b]; if (p.fall > 0 || q.fall > 0 || p.resc > 0 || q.resc > 0 || p.ghost > 0 || q.ghost > 0) continue;
      const x = T.delta(q.s, p.s), y = q.d - p.d; if (Math.abs(x) > 2.3 || Math.abs(y) > 1.6 || Math.abs(p.h - q.h) > 1.6) continue;
      const pw = p.star > 0 || p.rail > 0, qw = q.star > 0 || q.rail > 0;
      if (pw && !qw) { this.hurt(q, 'tumble', p); continue; } if (qw && !pw) { this.hurt(p, 'tumble', q); continue; }
      if (p.shrink > 0 !== q.shrink > 0) { const sm = p.shrink > 0 ? p : q; if (this.hurt(sm, 'spin', sm === p ? q : p)) continue; }
      const mp = 1 + p.st[2], mq = 1 + q.st[2], push = (1.6 - Math.abs(y)) * 0.5, sg = Math.sign(y) || 1; p.d -= sg * push * mq / (mp + mq); q.d += sg * push * mp / (mp + mq);
      p.vd = -sg * 7 * mq / (mp + mq); q.vd = sg * 7 * mp / (mp + mq);
      if (Math.abs(x) > 1.5) { const f = x > 0 ? [p, q] : [q, p], dv = (f[0].v - f[1].v) * 0.3; if (dv > 0) { f[0].v -= dv; f[1].v += dv; } }
      if (this.time - (p.bumpT || -9) > 0.5) { p.bumpT = this.time; const mag = p.ag && q.ag && this.time > 2; if (mag) { p.spinB = q.spinB = 0.9; this.kick(p, 0.5, 1.2); this.kick(q, 0.5, 1.2); } this.emit(mag ? 'spinboost' : 'bump', p, { o: q.i }); }
    }
  }

  /* ---------------------------------------------------------------- items */
  distBehind(k) { let top = -1e9; for (const o of this.k) if (o.prog > top) top = o.prog; return top - k.prog; }
  place(k) { return k.place; }
  deal(k) {
    if (this.opt.mode === 'battle') { const id = BATTLE[Math.floor(this.rand() * BATTLE.length)]; return { id, n: ITEMS[id].n || 1 }; }
    if (this.opt.mode === 'trial') return { id: 'nitro3', n: 3 };
    const ban = new Set(); if (this.blueCd > 0 || this.things.some(t => t.id === 'crown') || this.k.some(o => o.items.some(i => i.id === 'crown'))) ban.add('crown'); if (this.boltCd > 0 || this.k.some(o => o.items.some(i => i.id === 'bolt'))) ban.add('bolt'); if (k.items[0]) ban.add(k.items[0].id);
    if (this.opt.items === 'shells') { const o = ['puck', 'puck3', 'seek', 'seek3', 'puck', 'seek']; const id = o[Math.floor(this.rand() * o.length)]; return { id, n: ITEMS[id].n || 1 }; }
    if (this.opt.items === 'nitro') { const o = ['nitro', 'nitro3', 'nitro3', 'gold']; const id = o[Math.floor(this.rand() * o.length)]; return { id, n: ITEMS[id].n || 1 }; }
    const id = pickItem(k.place === 1 ? -0.5 : this.distBehind(k) + 0.1, this.rand(), ban), it = { id, n: ITEMS[id].n || 1 };
    if (id === 'rack8') it.list = ['coin', 'puck', 'seek', 'oil', 'nitro', 'bomb', 'star', 'ink'];
    return it;
  }
  give(k, id) { const it = { id, n: ITEMS[id].n || 1 }; if (id === 'rack8') it.list = ['coin', 'puck', 'seek', 'oil', 'nitro', 'bomb', 'star', 'ink']; k.items = [it, ...k.items].slice(0, 2); k.roll = 0; k.rollN = 0; }
  front(it, k) { return Math.floor(((k.orbit * 0.8) / (2 * Math.PI) * it.list.length)) % it.list.length; }
  use(k, back) {
    if (k.spin > 0 || k.fall > 0 || k.resc > 0 || k.rail > 0) return; const it = k.items[0]; if (!it) return; let id = it.id;
    if (id === 'rack8') { const f = this.front(it, k); id = it.list.splice(f, 1)[0]; if (!it.list.length) k.items.shift(); }
    else if (id === 'gold') { if (!it.on) { it.on = 1; k.gold = 7.5; } this.kick(k, 0.9, 1.4); this.emit('nitro', k); return; }
    else if (id === 'flare') { if (!it.on) { it.on = 1; k.flare = 10; } if ((it.cd || 0) > this.time) return; it.cd = this.time + 0.18; }
    else if (--it.n <= 0) k.items.shift();
    id = id.replace(/3$/, ''); this.emit('use', k, { id });
    const dir = (back ? -1 : 1) * k.dir, fwd = x => mod(k.s + x * k.dir, this.L), add = o => { const t = { n: this.nid++, own: k.i, s: k.s, d: k.d, h: Math.max(0.4, k.h), vs: 0, vd: 0, vh: 0, age: 0, life: 30, safe: 0.35, ...o }; this.things.push(t); return t; };
    if (id === 'coin') { k.coins = Math.min(10, k.coins + 2); this.emit('coin', k); }
    else if (id === 'oil') add(back ? { id, s: fwd(3), h: 1.2, vs: (k.v + 22) * k.dir, vh: 9, fly: 1, life: 60 } : { id, s: fwd(-2.4), h: 0.1, life: 60 });
    else if (id === 'puck') add({ id, s: fwd(back ? -2.6 : 2.6), vs: dir * this.base * 1.75, vd: Math.sin(k.yaw) * this.base * 1.6 * (back ? -1 : 1) * 1, bounce: 7, life: 9 });
    else if (id === 'seek') { let tgt = null, bd = 1e9; if (!back) for (const o of this.k) if (o !== k && !o.done) { const x = this.opt.mode === 'battle' ? Math.abs(this.t.delta(o.s, k.s)) : o.prog - k.prog; if (x > 0 && x < bd) { bd = x; tgt = o; } } add({ id, s: fwd(back ? -2.6 : 2.6), vs: dir * this.base * 1.6, tgt: tgt && bd < 220 ? tgt.i : -1, life: 9 }); }
    else if (id === 'crown') { add({ id, s: fwd(3), h: 4.5, vs: this.base * 2.5, life: 40, safe: 0 }); this.blueCd = 30; }
    else if (id === 'bomb') add(back ? { id, s: fwd(-2.6), h: 0.4, life: 3 } : { id, s: fwd(2.6), h: 1.4, vs: (k.v + 20) * k.dir, vh: 9, fly: 1, life: 3 });
    else if (id === 'nitro') { this.kick(k, 1.25, 1.4); this.emit('nitro', k); }
    else if (id === 'star') { k.star = 7.5; k.shrink = 0; k.spin = 0; this.emit('star', k); }
    else if (id === 'rail') { k.rail = 6; k.spin = 0; k.shrink = 0; k.drift = 0; this.emit('rail', k); }
    else if (id === 'ink') { for (const o of this.k) if (o !== k && (o.prog > k.prog || this.opt.mode === 'battle') && !o.star && !o.rail && !o.ghost) o.ink = 6.5; this.emit('ink', k); }
    else if (id === 'bolt') { this.boltCd = 40; if (!this.predict) for (const o of this.k) if (o !== k && !o.star && !o.rail && !o.ghost && o.fall <= 0) { this.hurt(o, 'spin', k, true); o.items = []; o.roll = 0; o.rollN = 0; o.trail = false; o.shrink = 3 + (this.k.length - o.place) * 0.5; } this.emit('bolt', k); }
    else if (id === 'flare') add({ id, s: fwd(back ? -2.4 : 2.4), h: 0.8, vs: dir * this.base * 1.45, vd: Math.sin(k.yaw) * this.base * 1.3 * (back ? -1 : 1), vh: 3, life: 2.2, bounce: 3 });
    else if (id === 'rang') add({ id, s: fwd(2), h: 0.8, vs: dir * this.base * 2.1, life: 3, back: 0, dir, safe: 0.5 });
    else if (id === 'chomp') { k.chomp = 8; k.bite = 0.3; }
    else if (id === 'horn') { this.emit('horn', k); for (const o of this.k) if (o !== k && this.near(k, o, 13)) this.hurt(o, 'tumble', k); this.things = this.things.filter(t => { if (this.near(k, t, 15) && t.h < 8) { this.emit('pop', null, { s: t.s, d: t.d, h: t.h }); return false; } return true; }); }
    else if (id === 'ghost') { k.ghost = 5.5; const v = this.predict ? [] : this.k.filter(o => o !== k && o.items.length); const o = v[Math.floor(this.rand() * v.length)]; if (o) { const x = o.items.pop(); o.trail = false; k.items.push(x); k.items = k.items.slice(0, 2); this.emit('steal', k, { o: o.i, id: x.id }); } }
  }
  near(a, b, r) { const x = this.t.delta(a.s, b.s), y = a.d - b.d; return x * x + y * y < r * r; }
  snap(k) { if (k.bite > 0) return; const T = this.t, ahead = o => { const x = T.delta(o.s, k.s) * k.dir; return x > -1 && x < 7.5 && Math.abs(o.d - k.d) < 3; };
    const o = this.k.find(o => o !== k && ahead(o) && o.inv <= 0 && !o.ghost), t = this.things.find(t => t.own !== k.i && ahead(t) && t.h < 3), c = T.coins.find(c => c.off <= 0 && ahead(c));
    if (o) this.hurt(o, 'spin', k); if (t) this.things.splice(this.things.indexOf(t), 1); if (c) { c.off = 8; k.coins = Math.min(10, k.coins + 1); this.emit('coin', k); }
    if (o || t || c || k.last.item) { k.bite = 0.75; this.kick(k, 0.4, 1.2); this.emit('chomp', k); } }
  // something circling or trailing the kart takes the hit instead
  guard(k) { const it = k.items[0]; if (!it) return false; if (/^(oil|puck|seek)3$/.test(it.id) || k.trail) { if (--it.n <= 0) k.items.shift(); k.trail = false; this.emit('pop', k); return true; } return false; }
  hurt(k, kind, by, force) {
    if (this.predict) return false; // only the server decides who got hit
    if (k.star > 0 || k.rail > 0 || k.ghost > 0 || k.fall > 0 || k.resc > 0 || (k.inv > 0 && !force) || k.spin > 0) return false;
    k.kind = kind; k.spin = kind === 'spin' ? 0.95 : kind === 'blast' ? 1.7 : 1.35; k.spinA = 0; k.drift = 0; k.charge = 0; k.tier = 0; k.boost = 0; k.draft = 0; k.glide = false; k.trail = false;
    if (kind !== 'spin') { k.vh = kind === 'blast' ? 10 : 7; k.air = true; k.hop = false; k.trick = 0; }
    this.loseCoins(k, 3); this.emit('hit', k, { kind, by: by ? by.i : -1 });
    if (this.opt.mode === 'battle') { k.balloons--; if (by && by !== k) by.score++; this.emit('balloon', k, { by: by ? by.i : -1 }); if (k.balloons <= 0) { k.balloons = 3; k.score = Math.floor(k.score / 2); k.inv = 5; this.emit('out', k); } }
    return true;
  }
  boom(t, r, kind = 'blast') { this.emit('boom', null, { s: t.s, d: t.d, h: t.h, r, id: t.id }); for (const o of this.k) if (this.near(o, t, r)) this.hurt(o, kind, this.k[t.own]); }
  move(dt) {
    if (this.predict) { this.glideThings(dt); return; }
    const T = this.t, out = [];
    for (const t of this.things) {
      t.age += dt; t.life -= dt; let dead = t.life <= 0; const w = T.i(T.w, t.s), lim = w + (t.d > 0 ? T.i(T.sr, t.s) : T.i(T.sl, t.s)) - 0.5;
      if (t.id === 'crown') { let lead = this.k.filter(k => !k.done).sort((a, b) => b.prog - a.prog)[0]; if (!lead) continue; const x = mod(lead.s - t.s, this.L);
        if (!t.lock && x < 9) { t.lock = 1; t.on = lead.i; t.life = 1.5; this.emit('crownlock', lead); }
        if (t.lock) { const k = this.k[t.on]; t.s = k.s; t.d = k.d + Math.cos(t.age * 9) * 1.6; t.h = k.h + (t.life > 0.45 ? 5 : Math.max(0.5, t.life * 11)); if (t.life <= 0.04) { t.d = k.d; this.boom(t, 8); continue; } }
        else { const step = Math.max(t.vs, lead.v + 30) * dt; t.s = mod(t.s + Math.min(step, x), this.L); t.d -= t.d * dt * 2; t.h += (4.5 - t.h) * dt * 2; for (const o of this.k) if (o !== lead && o.i !== t.own && Math.abs(T.delta(o.s, t.s)) < 2 && Math.abs(o.d - t.d) < 1.4) this.hurt(o, 'spin', this.k[t.own]); }
        out.push(t); continue; }
      const kap = T.i(T.k, t.s);
      if (t.id === 'seek' && t.tgt >= 0) { const o = this.k[t.tgt], x = T.delta(o.s, t.s), sg = Math.sign(t.vs); if (Math.abs(x) < 26) { const want = clamp((o.d - t.d) * 5, -22, 22); t.vd += (want - t.vd) * dt * 8; if (this.opt.mode === 'battle') t.vs = Math.sign(x || sg) * Math.abs(t.vs); } else t.vd += (clamp(-t.d, -8, 8) - t.vd) * dt * 5; if (o.done || o.ghost > 0) t.tgt = -1; }
      else if (t.id === 'puck' || t.id === 'flare') t.vd -= kap * t.vs * Math.abs(t.vs) * dt * 0.8;
      if (t.id === 'rang') { const o = this.k[t.own]; if (!t.back && t.age > 0.62) t.back = 1; if (t.back) { const x = T.delta(o.s, t.s); t.vs += (Math.sign(x) * this.base * 2 - t.vs) * dt * 7; t.vd += ((o.d - t.d) * 4 - t.vd) * dt * 8; if (Math.abs(x) < 2 && t.age > 0.8) dead = true; } }
      t.s = mod(t.s + t.vs * dt / clamp(1 - t.d * kap, 0.5, 1.6), this.L); t.d += t.vd * dt;
      if (t.fly || t.id === 'flare') { t.vh -= 24 * dt; t.h += t.vh * dt; const g = T.ground(t.s, t.d); if (t.h <= Math.max(g, 0) + 0.2) { t.h = Math.max(g, 0) + 0.2; if (t.id === 'flare') t.vh = 5; else { t.fly = 0; t.vs = 0; t.vh = 0; t.h = 0.1; } } }
      else if (t.vs) { const g = T.ground(t.s, t.d); t.h = g > -9 ? Math.max(g + 0.4, t.h - 14 * dt) : t.h - (t.id === 'seek' || t.id === 'rang' ? 0 : 9 * dt); if (t.h < -8) dead = true; }
      if (Math.abs(t.d) > lim) { if (t.id === 'puck' || t.id === 'flare') { t.d = Math.sign(t.d) * lim; t.vd *= -0.85; if (T.has(t.s, 2)) dead = true; if (--t.bounce < 0) dead = true; this.emit('ping', null, { s: t.s, d: t.d, h: t.h }); } else if (t.id === 'seek') dead = true; else t.d = Math.sign(t.d) * lim; }
      if (t.id === 'bomb') { if (dead) { this.boom(t, 7.5); continue; } if (!t.fly && t.age > 0.5 && this.k.some(o => this.near(o, t, 2.6) && o.fall <= 0)) { this.boom(t, 7.5); continue; } out.push(t); continue; }
      // projectile against things on the road
      if (!dead && t.vs && t.id !== 'rang') for (const u of this.things) if (u !== t && !u.gone && u.id !== 'crown' && u.own !== t.own | u.age > 0.6 && Math.abs(T.delta(u.s, t.s)) < 1.3 && Math.abs(u.d - t.d) < 1.1 && u !== t) { if (u.id === 'bomb') { this.boom(u, 7.5); } u.gone = 1; dead = true; this.emit('pop', null, { s: t.s, d: t.d, h: t.h }); break; }
      if (!dead) for (const o of this.k) { if (o.i === t.own && t.age < (t.id === 'oil' ? 0.7 : t.id === 'puck' ? 0.6 : 99)) continue; if (Math.abs(T.delta(o.s, t.s)) > 1.8 || Math.abs(o.d - t.d) > 1.45 || Math.abs(o.h - t.h) > 1.7 || o.ghost > 0 || o.fall > 0) continue;
        if (o.star > 0 || o.rail > 0) { dead = t.id !== 'rang'; this.emit('pop', null, { s: t.s, d: t.d, h: t.h }); break; }
        if (t.id !== 'oil' && this.guard(o)) { dead = t.id !== 'rang'; break; }
        if (o.inv > 0 && t.id === 'oil') continue;
        this.hurt(o, t.id === 'oil' || t.id === 'flare' ? 'spin' : 'tumble', this.k[t.own]); if (t.id !== 'rang') dead = true; break; }
      if (!dead) out.push(t); else if (t.id !== 'rang') this.emit('pop', null, { s: t.s, d: t.d, h: t.h });
    }
    this.things = out.filter(t => !t.gone);
    for (const k of this.k) { if (k.items[0]?.on && ((k.items[0].id === 'gold' && k.gold <= 0) || (k.items[0].id === 'flare' && k.flare <= 0))) k.items.shift(); }
  }

  // between server updates, items on the road just keep moving
  glideThings(dt) {
    const T = this.t;
    for (const t of this.things) { t.age += dt; t.life -= dt;
      if (t.id === 'crown') { if (t.lock) { const k = this.k[t.on]; t.s = k.s; t.d = k.d + Math.cos(t.age * 9) * 1.6; t.h = k.h + (t.life > 0.45 ? 5 : Math.max(0.5, t.life * 11)); } else { t.s = mod(t.s + t.vs * dt, this.L); t.d -= t.d * dt * 2; } continue; }
      const kap = T.i(T.k, t.s); if (t.id === 'puck' || t.id === 'flare') t.vd -= kap * t.vs * Math.abs(t.vs) * dt * 0.8;
      t.s = mod(t.s + t.vs * dt / clamp(1 - t.d * kap, 0.5, 1.6), this.L); t.d += t.vd * dt; const lim = T.i(T.w, t.s) + (t.d > 0 ? T.i(T.sr, t.s) : T.i(T.sl, t.s)) - 0.5; if (Math.abs(t.d) > lim) { t.d = Math.sign(t.d) * lim; t.vd *= -0.85; }
      if (t.fly || t.id === 'flare') { t.vh -= 24 * dt; t.h += t.vh * dt; const g = Math.max(T.ground(t.s, t.d), 0) + 0.2; if (t.h < g) { t.h = g; if (t.id === 'flare') t.vh = 5; else { t.fly = 0; t.vs = 0; t.vh = 0; } } } }
    this.things = this.things.filter(t => t.life > -0.2);
  }

  /* ---------------------------------------------------------------- places and laps */
  rank() {
    const o = this.opt, K = this.k;
    if (this.predict) return; // places, laps and finishes come with each server update
    if (o.mode === 'battle') { const r = [...K].sort((a, b) => b.score - a.score || b.balloons - a.balloons || a.i - b.i); r.forEach((k, i) => k.place = i + 1); if (this.time >= o.battleTime && !this.over) { this.over = true; this.finished = r.map(k => k.i); this.emit('over', null); } return; }
    for (const k of K) if (!k.done) { const lap = Math.max(1, Math.floor(k.prog / this.L) + 1);
      if (lap > k.lap) { const t = this.time - (k.laps.reduce((a, b) => a + b, 0)); k.laps.push(t); k.lap = lap; if (lap > o.laps) { k.done = true; k.time = this.time; k.lap = o.laps; this.finished.push(k.i); this.emit('finish', k, { place: this.finished.length }); } else this.emit('lap', k, { lap, t }); } }
    const live = K.filter(k => !k.done).sort((a, b) => b.prog - a.prog); [...this.finished.map(i => K[i]), ...live].forEach((k, i) => { k.place = i + 1; });
    const people = K.filter(k => k.human && !k.away), all = people.every(k => k.done);
    // once the first person is home, the rest have a minute to finish
    if (people.some(k => k.done) && !all) this.limit = this.limit ?? this.time + 60;
    if (!this.over && (all || this.time > (this.limit ?? 1e9))) { this.endT = this.endT ?? this.time + (all ? 6 : 0); if (this.time > this.endT || !live.length) { this.over = true; for (const k of live) { this.finished.push(k.i); k.done = true; const left = o.laps * this.L - k.prog; k.time = this.time + left / this.base; } this.emit('over', null); } }
  }

  /* ---------------------------------------------------------------- computer drivers */
  bot(k, dt) {
    const T = this.t, a = k.ai, lv = LEVELS[k.done || k.auto ? 'hard' : this.opt.level] || LEVELS.normal, battle = this.opt.mode === 'battle', out = { gas: true, steer: 0 };
    if (this.time < 0) { a.go ??= lv.aim > 0.8 ? -1.9 + this.rand() * 0.5 : -1.7 + this.rand() * 1.9; out.gas = this.time > a.go; return out; }
    // pace: a little catch-up help both ways, measured against the people in the race
    const ppl = this.k.filter(o => o.human && !o.done && !o.away), mid = ppl.length ? ppl.reduce((t, o) => t + o.prog, 0) / ppl.length : this.k[0].prog, gap = k.prog - mid; a.pace = lv.v * a.v * (battle ? 0.8 : clamp(1 - gap / 1500, 0.93, 1.07)); if (k.auto || k.done) a.pace = k.human ? 0.99 : a.pace;
    a.think -= dt; if (a.think <= 0) { a.think = 1.2 + this.rand() * 2; a.lane = (this.rand() - 0.5) * 7; if (battle && this.rand() < 0.16 && !T.onRamp(k.s, k.d)) k.dir *= -1; }
    const look = 9 + k.v * 0.42, w = T.i(T.w, k.s + look * k.dir), far = T.i(T.k, k.s + (look + 12) * k.dir) * k.dir, here = T.i(T.k, k.s) * k.dir;
    let tx = clamp(a.lane + far * 170 * k.dir, -w * 0.72, w * 0.72);
    // aim for boxes and coins, dodge hazards
    if (k.items.length < 2) { let best = 9; for (const b of T.boxes) if (b.off <= 0) { const x = T.delta(b.s, k.s) * k.dir; if (x > 4 && x < 42) { const c = Math.abs(b.d - k.d - 0.1 * ((k.i * 7) % 5)); if (c < best) { best = c; tx = b.d; } } } }
    if (k.items.length === 2 || k.coins < 10) for (const c of T.coins) if (c.off <= 0) { const x = T.delta(c.s, k.s) * k.dir; if (x > 3 && x < 24 && Math.abs(c.d - k.d) < 3.2) { tx = c.d; break; } }
    for (const p of T.pads) { const x = T.delta(p.s, k.s) * k.dir; if (x > 3 && x < 32 && Math.abs(p.d - k.d) < 5 && Math.abs(p.d) < w) tx = p.d; }
    for (const t of this.things) if (!t.vs && t.h < 2) { const x = T.delta(t.s, k.s) * k.dir; if (x > 0 && x < 22 && Math.abs(t.d - k.d) < 2 && lv.aim > 0.5) tx = t.d + (k.d > t.d ? 3 : -3); }
    for (const o of this.k) if (o !== k) { const x = T.delta(o.s, k.s) * k.dir; if (x > 0 && x < 7 && Math.abs(o.d - k.d) < 1.6 && k.v > o.v + 1) tx = o.d + (k.d >= o.d ? 2.6 : -2.6); }
    if (k.ink > 1) tx += Math.sin(this.time * 2 + a.wob) * 3;
    if (T.has(k.s + 10, 2)) tx = clamp(tx, -w + 3, w - 3);
    a.tx = (a.tx ?? tx) + (tx - (a.tx ?? tx)) * Math.min(1, dt * 5);
    const des = Math.atan2(a.tx - k.d, look * k.dir), rate = T.i(T.k, k.s) * k.v * Math.cos(k.yaw) + 3.4 * wrap(des - k.yaw);
    const full = Math.max(8, k.v) / (27 - k.st[3] * 1.3); out.steer = clamp(rate / full, -1, 1);
    if (Math.abs(wrap(des - k.yaw)) > 1.6) { out.gas = k.v < 14; out.brake = k.v > 16; }
    // drift through the longer corners
    const turn = Math.abs(here) > 0.013 && Math.abs(far) > 0.012 && here * far > 0, sg = Math.sign(rate);
    if (lv.drift && !k.air | k.hop && k.v > this.base * 0.6) {
      if (k.drift) { const need = Math.abs(rate) * (sg === k.drift ? 1 : -1), kk = need / k.v; out.steer = k.drift * clamp(kk > 1 / 27 ? (27 - 1 / kk) / 11.5 : kk > 0 ? -(1 / kk - 27) / 55 : -1, -1, 1); out.drift = k.tier < lv.drift && here * k.dir * k.drift > 0.006 && (turn || Math.abs(T.i(T.k, k.s + 10 * k.dir)) > 0.01); if (Math.abs(k.d) > w - 1 && Math.sign(k.d) === k.drift) out.drift = false; }
      else if (turn && !k.off && Math.sign(here * k.dir) === sg) { a.hold = a.hold || this.time; out.drift = this.time - a.hold > 0.05; if (this.time - a.hold > 0.8) a.hold = 0; if (out.drift) out.steer = sg; } else a.hold = 0;
    }
    if (k.air && !k.hop && this.time - k.takeoff < 0.2 && lv.aim > 0.5) out.drift = (this.time * 20 | 0) % 2 === 0;
    // items
    if (k.items.length && k.roll <= 0) { a.use -= dt; const it = k.items[0], id = it.id.replace(/3$/, ''), ahead = this.k.some(o => { const x = T.delta(o.s, k.s) * k.dir; return o !== k && x > 3 && x < 32 && Math.abs(o.d - k.d) < 2.2; }), behind = this.k.some(o => { const x = T.delta(k.s, o.s) * k.dir; return o !== k && x > 2 && x < 15; });
      const straight = Math.abs(far) < 0.012 && Math.abs(here) < 0.012; let go = false;
      if (id === 'puck' || id === 'flare') go = ahead || a.use < -8; else if (id === 'oil') { go = behind || a.use < -6; } else if (id === 'nitro' || id === 'gold') go = straight && !k.boost && !T.has(k.s + 25, 4); else if (id === 'horn') go = this.things.some(t => t.own !== k.i && t.vs && this.near(t, k, 14)) || (a.use < -6 && this.k.some(o => o !== k && this.near(o, k, 9))); else if (id === 'crown') go = k.place > 1; else if (id === 'bomb') go = ahead || a.use < -7; else go = k.place > 1 || id === 'coin' || a.use < -4 || battle;
      if (it.on) go = true; if (this.things.some(t => t.id === 'crown' && t.lock && t.on === k.i) && k.items.some(i => i.id === 'horn')) { if (id !== 'horn') k.items.reverse(); a.use = -1; go = true; }
      if (a.use <= 0 && go) { a.tap = !a.tap; out.item = a.tap; if (!a.tap) a.use = it.on ? 0.12 : lv.use * (0.5 + this.rand()); } else if (['oil', 'puck', 'seek'].includes(it.id) && a.use > -3 && behind) out.item = a.tap = true; else a.tap = false; }
    if (T.has(k.s, 4)) out.pitch = 0.2;
    return out;
  }
}
