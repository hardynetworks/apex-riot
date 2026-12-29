import { Room, updateLobby, type AuthContext, type Client } from '@colyseus/core';
import {
  BATTLE_TIME, COLORS, InputQueue, LAPS, MAX_RACERS, SNAP_EVERY, STEP, Sim, cleanLoad, cleanSettings, coursesFor, fillers, freshTrack,
  gridOrder, ladderFor, loadoutStats, pointsFor, readInputs, standings, summary, writeState,
  type Input, type Load, type Settings, type SimEvent,
} from '@apexriot/rules';
import { randomUUID } from 'node:crypto';
import { verifyPlayerToken, type Player } from '../auth.js';
import { config } from '../config.js';
import { outbox, type DeliveryReply } from '../outbox.js';
import { records } from '../records.js';
import { seatRegistry } from '../registry.js';
import { reportToLauncher } from '../reports.js';
import { buildResult, emptyStats, type RaceStats } from '../results.js';

const MAX_SPECTATORS = 24;
// A dropped player's seat waits 5 minutes (Game-Launcher docs/COUCH.md). A computer drives for them meanwhile.
const RECONNECT_SECONDS = 300;
/** Nothing from a page for this long (closed laptop, other tab): the computer takes the wheel until it is back. */
const QUIET_SECONDS = 1.2, HELP_SECONDS = 2;
/** Seconds from the first picture to "go": course fly-over, then the countdown. */
const LEAD_IN = 8.8;

interface Seat {
  id: string; name: string; color: string; load: Load; ready: boolean; smart: boolean; demo: boolean;
  /** Seconds the computer drove for this person in the race so far. */
  helped: number;
  sessionId: string | null; connected: boolean; left: boolean; loaded: boolean;
}
/** One kart in this series: a person's or the computer's. */
interface Entry { key: string; name: string; bot: boolean; load: Load; color: string | null; last: number; stats: RaceStats }
interface ChatLine { at: number; id: string; name: string; text: string; spectator?: boolean; sys?: boolean }
type Status = 'waiting' | 'loading' | 'racing' | 'results' | 'over';

export interface TableMeta {
  name: string; ladder: string | null; ranked: boolean; status: 'waiting' | 'playing' | 'over'; players: number;
  seated: { name: string; bot: boolean; color?: string }[]; host: string; summary: string[]; round: number; mode: string;
}
export interface CreateOptions { settings?: Partial<Settings>; load?: Partial<Load>; smart?: boolean }
export interface JoinOptions { spectate?: boolean; load?: Partial<Load>; smart?: boolean }

export class RaceRoom extends Room {
  settings!: Settings;
  seats: Seat[] = [];
  hostId = '';
  status: Status = 'waiting';
  chat: ChatLine[] = [];
  spectators = new Map<string, Player & { load?: Partial<Load>; smart?: boolean; tv?: boolean }>();
  kicked = new Set<string>();
  sim: Sim | null = null;
  matchId = '';
  entries: Entry[] = [];
  /** Karts in the current race, in starting order. */
  grid: Entry[] = [];
  pts: Record<string, number> = {};
  courses: string[] = [];
  n = 0;
  raceNo = 0;
  rows: object[] = [];
  nextAt = 0;
  paused = false;
  private tick = 0;
  private owed = 0;
  private lastRun = 0;
  private queues = new Map<string, InputQueue>();
  private events: SimEvent[] = [];
  private startedAt = 0;
  private lastMeta = '';
  // Plain timers: Colyseus' room clock stands still while no race is running.
  private timer: NodeJS.Timeout | undefined;
  private lastChat = new Map<string, number>();
  private onDelivered = (r: DeliveryReply) => { if (r.matchId === this.matchId) this.broadcast('ratings', r); };

  onCreate(options: CreateOptions) {
    this.settings = cleanSettings(options?.settings);
    this.maxClients = MAX_RACERS + MAX_SPECTATORS;
    outbox.on('delivered', this.onDelivered);
    // [race number, packed button steps]: steps left over from the last race are ignored
    this.onMessage('in', (client, m0: unknown) => { const s = this.seatOf(client), m = s && Array.isArray(m0) && m0[0] === this.raceNo && readInputs(m0[1]); if (m) this.queues.get(s.id)?.push(m); });
    this.onMessage('settings', (client, m: Partial<Settings>) => this.hostOnly(client, () => this.change(m)));
    this.onMessage('load', (client, m: Partial<Load>) => this.mine(client, s => { if (this.status === 'waiting' || this.status === 'over') { s.load = cleanLoad(m); this.push(); } }));
    this.onMessage('ready', (client, m: { ready?: boolean }) => this.mine(client, s => { s.ready = !!m?.ready; this.push(); }));
    this.onMessage('drive', (client, m: { smart?: boolean; demo?: boolean }) => this.mine(client, s => { if (typeof m?.smart === 'boolean') s.smart = m.smart; if (typeof m?.demo === 'boolean') s.demo = m.demo; const k = this.kartOf(s.id); if (k) k.smart = s.smart; }));
    this.onMessage('start', client => this.hostOnly(client, () => this.start()));
    this.onMessage('next', client => this.hostOnly(client, () => { if (this.status === 'results') this.nextRace(); }));
    this.onMessage('lobby', client => this.hostOnly(client, () => this.toLobby()));
    this.onMessage('restart', client => this.hostOnly(client, () => { if (this.alone() && (this.status === 'racing' || this.status === 'results')) this.beginRace(); }));
    this.onMessage('pause', (client, m: { on?: boolean }) => this.mine(client, () => { this.paused = !!m?.on && this.alone(); }));
    this.onMessage('loaded', (client, m: { race?: number }) => this.mine(client, s => { if (m?.race === this.raceNo) { s.loaded = true; this.checkLoaded(); } }));
    this.onMessage('kick', (client, m: { playerId: string }) => this.hostOnly(client, () => this.kick(String(m?.playerId))));
    this.onMessage('chat', (client, m: { text: string }) => this.say(client, m?.text));
    this.onMessage('report', (client, m: { playerId: string; reason?: string }) => this.report(client, m));
    this.onMessage('ping', (client, m) => client.send('pong', m));
    void this.publishMeta();
  }

  async onAuth(_client: Client, _options: unknown, context: AuthContext): Promise<Player> {
    const player = await verifyPlayerToken(context.token);
    if (this.kicked.has(player.id)) throw new Error('The host removed you from this lobby');
    return player;
  }

  onJoin(client: Client, options: JoinOptions, player: Player) {
    const old = this.seats.find(s => s.id === player.id);
    if (old) {
      // Same person in a new tab, or back after a drop.
      old.sessionId = client.sessionId; old.connected = true; old.left = false;
      this.queues.set(old.id, new InputQueue()); const k = this.kartOf(old.id); if (k) k.away = false;
      this.system(`${old.name} is back.`);
    } else if (options?.spectate || this.status !== 'waiting' || this.seats.length >= MAX_RACERS) {
      if (this.spectators.size >= MAX_SPECTATORS) throw new Error('Too many people are watching');
      // Someone who came to race gets a seat as soon as everyone is back in the lobby.
      this.spectators.set(client.sessionId, { ...player, tv: !!options?.spectate, load: options?.load, smart: options?.smart });
    } else this.sit(client, player, options);
    client.send('chatHistory', this.chat.slice(-100));
    this.push();
  }

  private sit(client: Client, player: Player, o: { load?: Partial<Load>; smart?: boolean }) {
    let name = player.name, n = 2; while (this.seats.some(s => s.name === name)) name = `${player.name} ${n++}`;
    this.seats.push({ id: player.id, name, color: COLORS.find(c => !this.seats.some(s => s.color === c)) ?? COLORS[0], load: cleanLoad(o?.load), ready: false, smart: !!o?.smart, demo: false, helped: 0, sessionId: client.sessionId, connected: true, left: false, loaded: false });
    if (!this.seats.some(s => s.id === this.hostId)) this.hostId = player.id;
    this.system(`${name} joined.`);
  }

  async onLeave(client: Client, consented: boolean) {
    this.lastChat.delete(client.sessionId);
    if (this.spectators.delete(client.sessionId)) return this.push();
    const seat = this.seatOf(client); if (!seat) return;
    seat.connected = false; seat.ready = false; this.paused = false;
    const mid = () => this.status !== 'waiting' && this.status !== 'over';
    if (mid() && !consented) {
      this.system(`${seat.name} lost connection. The computer drives until they are back.`);
      this.passHost(); this.checkLoaded(); this.push();
      try {
        const back = await this.allowReconnection(client, RECONNECT_SECONDS);
        if (seat.sessionId !== client.sessionId) return; // already back in another tab
        seat.sessionId = back.sessionId; seat.connected = true; this.queues.set(seat.id, new InputQueue());
        this.system(`${seat.name} is back.`); return this.push();
      } catch { if (seat.sessionId !== client.sessionId || seat.connected) return; }
    }
    if (mid()) { seat.left = true; const k = this.kartOf(seat.id); if (k) k.away = true; this.system(`${seat.name} left. The computer finishes for them.`); this.checkLoaded(); }
    else { this.seats = this.seats.filter(s => s !== seat); this.system(`${seat.name} left.`); }
    this.passHost(); this.push();
  }

  private passHost() { const h = this.seats.find(s => s.id === this.hostId); if (!h || !h.connected) this.hostId = this.seats.find(s => s.connected)?.id ?? h?.id ?? ''; }

  onDispose() { outbox.off('delivered', this.onDelivered); seatRegistry.remove(this.roomId); clearTimeout(this.timer); }

  /* ---------------------------------------------------------------- lobby */

  private seatOf(client: Client) { return this.seats.find(s => s.sessionId === client.sessionId); }
  private mine(client: Client, fn: (s: Seat) => void) { const s = this.seatOf(client); if (s) fn(s); }
  private hostOnly(client: Client, fn: () => void) { if (this.seatOf(client)?.id !== this.hostId || !this.hostId) return client.send('error', 'Only the host can do that'); fn(); }
  private kartOf(id: string) { const i = this.grid.findIndex(e => e.key === id); return i < 0 ? null : this.sim?.k[i] ?? null; }
  /** One person and nobody watching: pausing and restarting bother no one. */
  private alone() { return this.clients.length === 1 && this.seats.filter(s => !s.left).length === 1; }

  private change(m: Partial<Settings>) {
    if (this.status !== 'waiting') return;
    this.settings = cleanSettings({ ...this.settings, ...(m && typeof m === 'object' ? m : {}) }); this.push();
  }

  private kick(id: string) {
    const seat = this.seats.find(s => s.id === id); if (!seat || id === this.hostId) return;
    this.kicked.add(id); const c = this.clients.find(x => x.sessionId === seat.sessionId); seat.sessionId = null; seat.connected = false;
    if (this.status === 'waiting' || this.status === 'over') this.seats = this.seats.filter(s => s !== seat); else { seat.left = true; const k = this.kartOf(id); if (k) k.away = true; }
    this.system(`The host removed ${seat.name}.`); c?.leave(4001, 'The host removed you from this lobby'); this.checkLoaded(); this.push();
  }

  /** Back to the lobby: people who left go, people who were waiting to play get a seat. */
  private toLobby() {
    if (this.status === 'waiting') return;
    // Ending a series early (the host's choice) records nothing.
    clearTimeout(this.timer); this.status = 'waiting'; this.stopSim(); this.nextAt = 0; this.rows = []; this.paused = false; this.grid = []; this.entries = [];
    this.seats = this.seats.filter(s => s.connected && !s.left); this.seats.forEach(s => { s.ready = false; s.demo = false; });
    for (const [sid, p] of [...this.spectators]) { const c = this.clients.find(x => x.sessionId === sid); if (c && !p.tv && this.seats.length < MAX_RACERS && !this.seats.some(s => s.id === p.id)) { this.spectators.delete(sid); this.sit(c, p, p); } }
    this.passHost(); this.push();
  }

  /* ---------------------------------------------------------------- series and races */

  private start() {
    if (this.status !== 'waiting' && this.status !== 'over') return;
    if (this.status === 'over') this.toLobby();
    const s = this.settings, trial = s.mode === 'trial';
    this.entries = this.seats.map(p => ({ key: p.id, name: p.name, bot: false, load: p.load, color: p.color, last: 0, stats: emptyStats() }));
    if (s.fill && !trial) for (const f of fillers(this.entries.map(e => e.load), MAX_RACERS - this.entries.length)) this.entries.push({ key: `bot-${f.load.driver}`, name: f.name, bot: true, load: f.load, color: null, last: 0, stats: emptyStats() });
    this.pts = {}; this.courses = coursesFor(s); this.n = 0; this.matchId = randomUUID(); this.startedAt = Date.now();
    this.beginRace();
  }

  private beginRace() {
    clearTimeout(this.timer); this.stopSim(); const s = this.settings;
    this.raceNo++; this.rows = []; this.nextAt = 0; this.paused = false; this.status = 'loading'; this.tick = 0; this.owed = 0; this.events = []; this.queues.clear();
    this.grid = gridOrder(this.entries, this.n > 0 ? this.pts : null);
    this.sim = new Sim(freshTrack(this.courses[this.n]), this.grid.map(e => { const p = this.seats.find(x => x.id === e.key); return { name: e.name, human: !e.bot, stats: loadoutStats(e.load), smart: p?.smart }; }), { cc: s.cc, laps: LAPS, level: s.level, items: s.items, mode: s.mode === 'gp' ? 'race' : s.mode, battleTime: BATTLE_TIME });
    this.sim.time = -LEAD_IN;
    for (const p of this.seats) { p.loaded = false; p.demo = false; p.helped = 0; this.queues.set(p.id, new InputQueue()); const k = this.kartOf(p.id); if (k) k.away = p.left; }
    // Slow phones get 25 seconds to build the course, then the race starts without them (the computer drives until they are in).
    this.timer = setTimeout(() => this.go(), config.loadWaitMs);
    this.push(); this.checkLoaded();
  }

  private checkLoaded() { if (this.status === 'loading' && this.seats.every(s => s.loaded || !s.connected)) this.go(); }

  private go() {
    if (this.status !== 'loading' || !this.sim) return;
    clearTimeout(this.timer); this.status = 'racing'; this.push(); this.snapshot();
    this.lastRun = performance.now(); this.setSimulationInterval(() => this.run(), 1000 * STEP);
  }

  private stopSim() { this.setSimulationInterval(undefined as unknown as () => void); this.sim = null; }

  private run() {
    // Colyseus' own clock also ticks for other timers, so measure the time between steps here.
    const now = performance.now(), ms = now - this.lastRun; this.lastRun = now;
    const sim = this.sim; if (!sim || this.status !== 'racing') return;
    if (this.paused) { this.owed = 0; return; }
    this.owed = Math.min(this.owed + (ms / 1000) * config.speed, 0.25 * config.speed);
    while (this.owed >= STEP) { this.owed -= STEP; this.step(sim); if (sim.over) return this.endRace(); }
  }

  private step(sim: Sim) {
    const inputs: Record<number, Input> = {};
    this.grid.forEach((e, i) => { if (e.bot) return; const p = this.seats.find(s => s.id === e.key), q = this.queues.get(e.key), k = sim.k[i]; if (q) inputs[i] = q.next(); k.auto = !p || !p.connected || p.left || p.demo || !q || q.quiet > QUIET_SECONDS; if (p && k.auto && sim.time > 0 && !k.done) p.helped += STEP; });
    sim.step(STEP, inputs); this.tick++;
    for (const e of sim.events()) { this.count(e); if (e.type !== 'scrape') this.events.push(tidy(e)); }
    if (this.tick % SNAP_EVERY === 0 || sim.over) this.snapshot();
  }

  private snapshot() {
    const sim = this.sim; if (!sim) return;
    if (this.events.length) { this.broadcast('ev', this.events); this.events = []; }
    this.broadcast('st', writeState(sim, this.tick, this.grid.map(e => this.queues.get(e.key)?.ack ?? 0)));
  }

  private count(e: SimEvent) {
    const of = (i: unknown) => (typeof i === 'number' && i >= 0 ? this.grid[i]?.stats : undefined), s = of(e.k); if (!s) return;
    if (e.type === 'hit') { s.hitsTaken++; const by = of(e.by); if (by && by !== s) by.hits++; } else if (e.type === 'coin') s.coins++;
    else if (e.type === 'turbo') { s.turbos++; if (e.tier === 3) s.purple++; } else if (e.type === 'use') s.items++; else if (e.type === 'fall') s.falls++; else if (e.type === 'trick') s.tricks++;
    else if (e.type === 'lap' && (!s.bestLap || e.t < s.bestLap)) s.bestLap = e.t;
  }

  private endRace() {
    const sim = this.sim!, s = this.settings, battle = s.mode === 'battle';
    const rows = sim.finished.map((i, p) => { const e = this.grid[i], k = sim.k[i], add = s.mode === 'trial' ? 0 : pointsFor(s.mode, p + 1, k.score); e.last = p + 1; this.pts[e.key] = (this.pts[e.key] ?? 0) + add; if (p === 0) e.stats.raceWins++; if (!e.stats.bestTime || k.time < e.stats.bestTime) e.stats.bestTime = battle ? 0 : k.time; return { i, key: e.key, place: p + 1, time: battle ? 0 : round(k.time), laps: k.laps.map(round), add, score: k.score, balloons: k.balloons, total: 0, helped: (this.seats.find(x => x.id === e.key)?.helped ?? 0) > HELP_SECONDS }; });
    rows.forEach(r => { r.total = this.pts[r.key]; }); this.rows = rows;
    // A time the computer drove more than a moment of never goes on the board.
    if (s.mode === 'trial') for (const r of rows) { const p = this.seats.find(x => x.id === r.key), k = sim.k[r.i]; if (p && !r.helped && k.done && k.laps.length === LAPS) records.add(`${s.track}-${s.cc}`, { id: p.id, name: p.name, time: r.time, lap: Math.min(...r.laps), load: p.load }); }
    this.setSimulationInterval(undefined as unknown as () => void);
    if (this.n + 1 < this.courses.length) { this.status = 'results'; this.nextAt = Date.now() + config.nextRaceMs; this.timer = setTimeout(() => this.nextRace(), config.nextRaceMs); }
    else this.finish();
    this.push();
  }

  private nextRace() { this.n++; this.beginRace(); }

  private finish() {
    this.status = 'over'; const s = this.settings;
    const order = standings(this.entries.map(e => ({ key: e.key, last: e.last, e })), s.mode === 'gp' ? this.pts : {});
    const result = buildResult({ matchId: this.matchId, game: config.gameId, settings: s, ladder: ladderFor(s), startedAt: this.startedAt, races: this.courses.length, order: order.map(o => ({ ...o.e, points: this.pts[o.key] ?? 0, place: o.place, leftEarly: this.seats.find(p => p.id === o.key)?.left ?? false })) });
    // Time trials live on this game's own board, not in wins and losses.
    if (s.mode !== 'trial') void outbox.enqueue(result).catch(err => console.error('[outbox] enqueue failed', err));
    this.broadcast('result', result);
  }

  /* ---------------------------------------------------------------- what pages see */

  private info() {
    const s = this.settings;
    return {
      roomId: this.roomId, matchId: this.matchId, status: this.status, hostId: this.hostId, settings: s, ladder: ladderFor(s), summary: summary(s), watching: this.spectators.size,
      seats: this.seats.filter(p => !p.left).map(p => ({ id: p.id, name: p.name, color: p.color, load: p.load, ready: p.ready, connected: p.connected, host: p.id === this.hostId })),
      race: this.status === 'waiting' ? null : { no: this.raceNo, n: this.n, of: this.courses.length, track: this.courses[this.n], racers: this.grid.map(e => ({ key: e.key, name: e.name, bot: e.bot, load: e.load, color: e.color })) },
      rows: this.rows, nextIn: this.nextAt ? Math.max(0, this.nextAt - Date.now()) : 0,
    };
  }

  private push() {
    const info = this.info();
    for (const c of this.clients) { const seat = this.seatOf(c); c.send('table', { ...info, you: seat?.id ?? null, solo: this.alone() }); }
    if (this.sim && this.status !== 'loading') for (const c of this.clients) if (!this.seatOf(c)?.loaded) c.send('st', writeState(this.sim, this.tick, this.grid.map(e => this.queues.get(e.key)?.ack ?? 0)));
    // Everyone in the lobby can talk, from the moment they sit down.
    seatRegistry.set(this.roomId, this.seats.filter(p => !p.left).map(p => p.id));
    void this.publishMeta();
  }

  private async publishMeta() {
    const s = this.settings, meta: TableMeta = {
      name: s.name, ladder: ladderFor(s), ranked: s.ranked, status: this.status === 'waiting' ? 'waiting' : this.status === 'over' ? 'over' : 'playing', players: MAX_RACERS,
      seated: this.seats.filter(p => !p.left).map(p => ({ name: p.name, bot: false, color: p.color })), host: this.seats.find(p => p.id === this.hostId)?.name ?? '', summary: summary(s), round: this.n + 1, mode: s.mode,
    };
    const key = JSON.stringify(meta); if (key === this.lastMeta) return; this.lastMeta = key;
    await this.setMetadata(meta); updateLobby(this); // setMetadata alone does not refresh the lobby list
  }

  /* ---------------------------------------------------------------- chat and safety */

  private line(l: ChatLine) { this.chat.push(l); if (this.chat.length > 300) this.chat.shift(); this.broadcast('chat', l); }
  private system(text: string) { this.line({ at: Date.now(), id: '', name: '', text, sys: true }); }

  private say(client: Client, raw: unknown) {
    const text = String(raw ?? '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, 300), now = Date.now(); if (!text) return;
    if (now - (this.lastChat.get(client.sessionId) ?? 0) < 700) return client.send('error', 'Slow down a little');
    this.lastChat.set(client.sessionId, now); const seat = this.seatOf(client), who = seat ?? this.spectators.get(client.sessionId); if (!who) return;
    this.line({ at: now, id: who.id, name: who.name, text, spectator: !seat || undefined });
  }

  private report(client: Client, m: { playerId: string; reason?: string }) {
    const from = this.seatOf(client) ?? this.spectators.get(client.sessionId); if (!from || !m?.playerId) return;
    const entry = { at: new Date().toISOString(), room: this.roomId, matchId: this.matchId, from: from.id, about: String(m.playerId), reason: String(m.reason ?? '').slice(0, 500), recentChat: this.chat.filter(c => c.id === m.playerId).slice(-20) };
    void reportToLauncher(entry).catch(err => console.error('[report]', err)); client.send('notice', 'Thanks. The report was sent to the family admins.');
  }
}

const round = (n: number) => Math.round(n * 1000) / 1000;
/** Fewer digits on the wire. */
function tidy(e: SimEvent): SimEvent { const o = { ...e }; for (const n of Object.keys(o)) if (typeof o[n] === 'number') o[n] = round(o[n]); return o; }
