import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Predictor, Sim, cleanLoad, freshTrack, loadoutStats, readState } from '@apexriot/rules';
import { Client, type Room } from 'colyseus.js';
import { createServer } from 'node:http';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { config } from '../src/config.js';

let port = 0, dir = '', shutdown: () => Promise<void>;
const hits: any[] = [], wait = (ms: number) => new Promise(r => setTimeout(r, ms));
const until = async (f: () => unknown, ms = 15000) => { const t = Date.now(); while (!f()) { if (Date.now() - t > ms) throw new Error('Timed out: ' + f); await wait(20); } };

beforeAll(async () => {
  dir = await fs.mkdtemp(path.join(os.tmpdir(), 'apex-'));
  const fake = createServer((req, res) => { let b = ''; req.on('data', c => (b += c)); req.on('end', () => { hits.push({ url: req.url, headers: req.headers, body: JSON.parse(b || '{}') }); res.writeHead(200, { 'content-type': 'application/json' }); res.end('{"ratings":[]}'); }); });
  await new Promise<void>(r => fake.listen(0, r));
  Object.assign(config, { devAuth: true, dataDir: dir, loadWaitMs: 1500, nextRaceMs: 150 });
  Object.assign(config.launcher, { apiUrl: `http://127.0.0.1:${(fake.address() as any).port}`, resultSecret: 'test-secret' });
  const ob = await import('../src/outbox.js');
  Object.assign((ob.outbox as any).opts, { dataDir: dir, apiUrl: config.launcher.apiUrl, secret: 'test-secret' }); (ob.outbox as any).dir = path.join(dir, 'outbox');
  await ob.outbox.start(200);
  const { gameServer } = (await import('../src/app.js')).createApp();
  port = 30000 + Math.floor(Math.random() * 20000); await gameServer.listen(port);
  shutdown = async () => { ob.outbox.stop(); await gameServer.gracefullyShutdown(false); fake.close(); };
});
afterAll(async () => { await shutdown?.(); });

const client = (name: string) => { const c = new Client(`ws://127.0.0.1:${port}`); c.auth.token = `dev:${name}`; return c; };
interface Seen { room: Room; t: any; ev: any[]; st: Uint8Array | null; n: number; errors: string[]; result: any; chat: any[] }
function watch(room: Room): Seen {
  const s: Seen = { room, t: null, ev: [], st: null, n: 0, errors: [], result: null, chat: [] };
  room.onMessage('table', (t: any) => { s.t = t; if (t.status === 'loading' && t.you) room.send('loaded', { race: t.race.no }); });
  room.onMessage('ev', (e: any[]) => s.ev.push(...e)); room.onMessage('st', (b: Uint8Array) => { s.st = b; s.n++; }); room.onMessage('error', (e: string) => s.errors.push(e));
  room.onMessage('result', (r: any) => (s.result = r)); room.onMessage('chat', (l: any) => s.chat.push(l)); for (const n of ['chatHistory', 'ratings', 'notice', 'pong']) room.onMessage(n, () => {}); return s;
}
const simFor = (t: any) => new Sim(freshTrack(t.race.track), t.race.racers.map((r: any) => ({ name: r.name, human: !r.bot, stats: loadoutStats(r.load) })), { cc: t.settings.cc, laps: 3, items: t.settings.items, mode: t.settings.mode === 'gp' ? 'race' : t.settings.mode });

describe('race room', () => {
  it('needs a sign-in', async () => { await expect(new Client(`ws://127.0.0.1:${port}`).create('table', {})).rejects.toBeTruthy(); });

  it('runs a ranked Grand Prix for two people, drives for whoever drops, and reports the result once', async () => {
    config.speed = 40;
    const a = watch(await client('Ana').create('table', { settings: { mode: 'gp', ranked: true, cc: 200, name: 'Cup night' }, load: { driver: 'tank' } }));
    const b = watch(await client('Ben').joinById(a.room.roomId, { load: { driver: 'nova' } })), c = watch(await client('Cy').joinById(a.room.roomId, { spectate: true }));
    await until(() => a.t?.seats.length === 2 && c.t); expect(a.t.hostId).toBe('dev-ana'); expect(c.t.you).toBeNull(); expect(a.t.ladder).toBe('gp');
    b.room.send('start'); await until(() => b.errors.length); expect(b.errors[0]).toBe('Only the host can do that'); expect(a.t.status).toBe('waiting');
    a.room.send('start'); await until(() => c.n > 3); expect(a.t.race.racers).toHaveLength(12); expect(a.t.race.racers.filter((r: any) => r.bot)).toHaveLength(10);
    const s = simFor(c.t); readState(s, c.st!); expect(s.k).toHaveLength(12);
    await b.room.leave(); await until(() => c.result, 50000);
    const r = c.result; expect(r).toMatchObject({ ranked: true, ladder: 'gp', rounds: 4, tableName: 'Cup night' }); expect(r.seats).toHaveLength(12); expect(new Set(r.seats.map((x: any) => x.place)).size).toBe(12);
    expect(r.seats.reduce((t: number, x: any) => t + x.finalCash, 0)).toBe(4 * 82); expect(r.seats.find((x: any) => x.playerId === 'dev-ben').leftEarly).toBe(true);
    await until(() => hits.some(h => h.url === '/v1/matches')); await wait(300); const m = hits.filter(h => h.url === '/v1/matches'); expect(m).toHaveLength(1); expect(m[0].body.matchId).toBe(r.matchId); expect(m[0].headers['x-game-signature']).toMatch(/^t=\d+,v1=[0-9a-f]{64}$/);
    a.room.send('lobby'); await until(() => a.t.status === 'waiting'); expect(a.t.seats.map((x: any) => x.name)).toEqual(['Ana']); expect(c.t.you).toBeNull();
    await a.room.leave(); await c.room.leave();
  }, 60000);

  it('people who arrive mid-race watch, then get a seat; computers fill in for quiet pages', async () => {
    config.speed = 1;
    const a = watch(await client('Dee').create('table', { settings: { mode: 'race' } })); await until(() => a.t); a.room.send('start'); await until(() => a.n > 2);
    const b = watch(await client('Eli').joinById(a.room.roomId, { load: { driver: 'croak' } })); await until(() => b.t && b.st); expect(b.t.you).toBeNull();
    a.room.send('lobby'); await until(() => b.t.status === 'waiting' && b.t.you); expect(b.t.you).toBe('dev-eli'); expect(b.t.seats[1].load.driver).toBe('croak');
    a.room.send('kick', { playerId: 'dev-eli' }); await until(() => a.t.seats.length === 1); await expect(client('Eli').joinById(a.room.roomId)).rejects.toBeTruthy(); await a.room.leave();
  }, 20000);

  it('your buttons drive your kart, and your page agrees with the server', async () => {
    config.speed = 1;
    const a = watch(await client('Fay').create('table', { settings: { mode: 'trial', track: 'harbor' } })); await until(() => a.t); a.room.send('start'); await until(() => a.st);
    const p = new Predictor(simFor(a.t), 0); let seen = -1, worst = 0, last = performance.now(); p.apply(a.st!);
    const t0 = Date.now(); while (Date.now() - t0 < 12500) { await wait(14); if (a.n !== seen) { seen = a.n; p.apply(a.st!); if (p.sim.time > 0.5) worst = Math.max(worst, Math.abs(p.v[0].e.p)); } const now = performance.now(); p.frame((now - last) / 1000, { gas: p.sim.time > -1.9 }); last = now; const o = p.flush(); if (o) a.room.send('in', [a.t.race.no, o]); }
    expect(p.sim.k[0].auto).toBe(false); expect(p.sim.k[0].prog).toBeGreaterThan(40); expect(a.ev.some(e => e.type === 'launch')).toBe(true); expect(worst).toBeLessThan(2.5);
    a.room.send('pause', { on: true }); await wait(200); const n = a.n; await wait(300); expect(a.n).toBe(n); a.room.send('pause', { on: false });
    await until(() => { const s = simFor(a.t); readState(s, a.st!); return s.k[0].auto; }, 5000); // no buttons any more: the computer drives
    config.speed = 40; await until(() => a.t.status === 'over', 20000); config.speed = 1;
    const times = async () => (await fetch(`http://127.0.0.1:${port}/api/records`, { headers: { authorization: 'Bearer dev:Fay' } })).json();
    expect(a.t.rows[0].helped).toBe(true); expect((await times())['harbor-150'] ?? []).toEqual([]); // the computer finished it, so it is not Fay's time
    (await import('../src/records.js')).records.add('harbor-150', { id: 'dev-fay', name: 'Fay', time: 99.5, lap: 32, load: cleanLoad() }); expect((await times())['harbor-150'][0]).toMatchObject({ id: 'dev-fay', time: 99.5 });
    await a.room.leave();
  }, 45000);

  it('strangers cannot get into the voice room', async () => {
    const r = await fetch(`http://127.0.0.1:${port}/api/voice-token`, { method: 'POST', headers: { authorization: 'Bearer dev:Zed', 'content-type': 'application/json' }, body: JSON.stringify({ room: 'table:nope' }) }); expect([403, 503]).toContain(r.status);
  });
});
