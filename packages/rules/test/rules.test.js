import { describe, expect, it } from 'vitest';
import { DRIVERS, InputQueue, POINTS, Predictor, SNAP_EVERY, STEP, Sim, TRACKS, cleanSettings, cleanInput, coursesFor, fillers, freshTrack, gridOrder, ladderFor, loadoutStats, packInputs, readInputs, readState, standings, writeState } from '../src/index.js';

const seeded = s => () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
const load = { driver: 'vix', body: 'volt', tires: 'street', glider: 'wing' };
const grid = people => DRIVERS.map((d, i) => ({ name: d.name, human: i < people, auto: i < people, stats: loadoutStats({ ...load, driver: d.id }) }));
const make = (track, people, opt) => new Sim(freshTrack(track), grid(people), { cc: 150, laps: 3, level: 'normal', items: 'all', mode: 'race', rand: seeded(7), ...opt });
// a simple person: steers for the middle, holds gas, taps the item key
const drive = (sim, i, n) => { const k = sim.k[i], T = sim.t, turn = T.i(T.k, k.s) * k.v * Math.cos(k.yaw) + 3.2 * (Math.atan2(-k.d, 14) - k.yaw); return cleanInput({ steer: turn / (Math.max(8, k.v) / 24), gas: sim.time > -1.9, item: n % 40 < 4, drift: false }); };

describe('races', () => {
  for (const t of TRACKS.filter(t => !t.arena)) it(`${t.name}: everyone finishes once`, () => {
    const s = make(t.id, 2, { cc: t.id === 'summit' ? 200 : 150 }); let n = 0; while (!s.over && n++ < 60 * 400) { s.step(STEP, {}); s.events(); }
    expect(s.over).toBe(true); expect(new Set(s.finished).size).toBe(12); expect(s.finished).toHaveLength(12);
    for (const k of s.k) { expect(Number.isFinite(k.prog + k.d + k.h + k.time)).toBe(true); expect(k.time).toBeGreaterThan(40); }
  });
  it('a balloon battle ends on the clock with everyone placed', () => {
    const s = make('arena', 3, { mode: 'battle', battleTime: 40 }); let n = 0; while (!s.over && n++ < 60 * 60) s.step(STEP, {});
    expect(s.over).toBe(true); expect(new Set(s.finished).size).toBe(12); expect(s.k.reduce((t, k) => t + k.score, 0)).toBeGreaterThan(0);
  });
  it('people who left do not hold up the finish, and slow people get a minute', () => {
    const s = make('harbor', 2); s.k[1].auto = false; let n = 0; while (!s.over && n++ < 60 * 400) s.step(STEP, { 1: { steer: 0 } });
    expect(s.over).toBe(true); expect(s.time).toBeLessThan(s.k[0].time + 62); expect(s.k[1].place).toBe(12);
    const q = make('harbor', 2); q.k[1].auto = false; q.k[1].away = true; n = 0; while (!q.over && n++ < 60 * 400) q.step(STEP, { 1: { steer: 0 } }); expect(q.time).toBeLessThan(q.k[0].time + 7);
  });
  it('time trials have three nitros, no boxes and no bumping', () => {
    const s = new Sim(freshTrack('harbor'), grid(2).slice(0, 2), { mode: 'trial', cc: 150, laps: 3, items: 'all' }); expect(s.t.boxes).toHaveLength(0); expect(s.k[0].items[0]).toEqual({ id: 'nitro3', n: 3 }); expect(freshTrack('harbor').boxes.length).toBeGreaterThan(5);
  });
});

describe('network', () => {
  it('buttons survive the trip', () => {
    const list = [{ steer: -1, gas: true, drift: true, pitch: -1 }, { steer: 0.5, item: true, back: true, brake: true, pitch: 1 }].map(cleanInput), r = readInputs(packInputs(70000, list));
    expect(r.seq).toBe(70000); expect(r.list.map(cleanInput)).toEqual(list); expect(readInputs(new Uint8Array(3))).toBeNull(); expect(readInputs('x')).toBeNull();
  });
  it('the whole race survives the trip and stays small', () => {
    const a = make('midnight', 2), b = make('midnight', 2); for (let i = 0; i < 60 * 40; i++) a.step(STEP, {});
    const buf = writeState(a, 9, [5]); expect(buf.length).toBeLessThan(3500); const r = readState(b, buf); expect(r.tick).toBe(9); expect(r.acks[0]).toBe(5);
    a.k.forEach((k, i) => { const q = b.k[i]; expect(q.prog).toBeCloseTo(k.prog, 2); expect(q.d).toBeCloseTo(k.d, 1); expect(q.items.map(x => x.id)).toEqual(k.items.map(x => x.id)); expect(q.lap).toBe(k.lap); });
    expect(b.things.map(t => t.id)).toEqual(a.things.map(t => t.id));
  });
  for (const lag of [2, 9]) it(`driving on the page matches the server with ${lag * 2 * 17} ms of delay`, () => {
    const s = make('harbor', 1, { rand: seeded(3) }); s.k[0].auto = false; const p = new Predictor(new Sim(freshTrack('harbor'), grid(1), s.opt), 0), up = [], down = [], q = new InputQueue(); let worst = 0, sum = 0, m = 0, hits = 0;
    down.push([0, writeState(s, 0, [0])]);
    for (let t = 1; t < 60 * 60; t++) {
      while (down.length && down[0][0] <= t) { const was = p.ready ? { ...p.v[0] } : null; p.apply(down.shift()[1]); p.view(); if (was) expect(Math.abs(p.v[0].prog - was.prog) < 0.6 || Math.abs(p.v[0].e.p) === 0).toBe(true);
        const hit = s.ev.length; void hit; const e = Math.abs(p.v[0].e.p) + Math.abs(p.v[0].e.d); if (s.k[0].spin > 0 || s.k[0].fall > 0) hits++; else { worst = Math.max(worst, e); sum += e; m++; } }
      p.frame(STEP + 1e-9, drive(p.sim, 0, t)); if (t % 2 === 0) { const o = p.flush(); if (o) up.push([t + lag, o]); }
      while (up.length && up[0][0] <= t) q.push(readInputs(up.shift()[1]));
      s.step(STEP, { 0: q.next() }); s.events(); if (t % SNAP_EVERY === 0) down.push([t + lag, writeState(s, t, [q.ack])]);
    }
    expect(s.k[0].prog).toBeGreaterThan(900); expect(p.sim.k[0].prog).toBeGreaterThan(s.k[0].prog - 1); expect(sum / m).toBeLessThan(0.35); expect(p.wait.length).toBeLessThan(lag * 2 + 8);
  });
  it('a queue that keeps growing is trimmed without losing a press', () => {
    const q = new InputQueue(); q.push({ seq: 1, list: Array.from({ length: 30 }, (_, i) => ({ item: i === 3 })) }); let pressed = 0; for (let i = 0; i < 30; i++) if (q.next().item) pressed++; expect(pressed).toBe(1); expect(q.ack).toBe(30); expect(q.quiet).toBeGreaterThan(0);
  });
});

describe('lobby and points', () => {
  it('cleans up anything a page sends', () => {
    const s = cleanSettings({ mode: 'nope', cc: 999, name: ' \u0001 ', items: 'off', ranked: true }); expect(s).toMatchObject({ mode: 'gp', cc: 150, name: 'Race lobby', items: 'off', ranked: false });
    expect(ladderFor(cleanSettings({ mode: 'battle', ranked: true }))).toBe('battle'); expect(ladderFor(cleanSettings({ mode: 'trial', ranked: true }))).toBeNull(); expect(coursesFor(cleanSettings({ mode: 'gp' }))).toHaveLength(4);
  });
  it('computer drivers never copy a person', () => { const f = fillers([{ ...load, driver: 'tank' }, { ...load, driver: 'tank' }], 10); expect(f).toHaveLength(10); expect(f.some(x => x.load.driver === 'tank')).toBe(false); });
  it('grid and standings', () => {
    const e = ['a', 'b', 'c'].map(key => ({ key, bot: key !== 'a', last: 1 })); expect(gridOrder(e, { a: 15, b: 12, c: 10 }).map(x => x.key)).toEqual(['c', 'b', 'a']); expect(gridOrder(e, null, seeded(1))).toHaveLength(3);
    expect(standings([{ key: 'a', last: 2 }, { key: 'b', last: 1 }], { a: 20, b: 20 }).map(x => x.key)).toEqual(['b', 'a']); expect(POINTS[0]).toBe(15);
  });
});
