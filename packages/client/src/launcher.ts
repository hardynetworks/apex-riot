import { getToken } from './auth.js';
import { GAME_ID, LAUNCHER_API, SERVER_HTTP } from './config.js';

async function call<T>(base: string, path: string, init: RequestInit = {}): Promise<T> {
  const r = await fetch(base + path, { ...init, headers: { 'content-type': 'application/json', authorization: `Bearer ${getToken()}`, ...(init.headers ?? {}) } });
  if (!r.ok) throw new Error(`${path}: ${r.status}`);
  return r.json();
}
export interface LadderStat { rating: number; games: number; wins: number; losses: number }
export interface Stats { ladders: Record<string, LadderStat>; casual: { wins: number; losses: number }; recent: { ladder: string | null; place: number; players: number; cash: number; delta: number | null; at: string }[] }
export interface BoardRow { playerId: string; displayName: string; rating: number; games: number; wins: number; losses: number }
/** One person's best time trial on one course and engine size. */
export interface BestTime { id: string; name: string; time: number; lap: number; load: { driver: string } }

/** Garage pick, driving helpers and camera layout follow the player to every device. */
export const loadPrefs = () => call<{ shared?: unknown; game?: Record<string, unknown> }>(LAUNCHER_API, `/v1/me/settings?game=${GAME_ID}`);
let timer = 0;
export function savePrefs(game: Record<string, unknown>) { clearTimeout(timer); timer = window.setTimeout(() => { call(LAUNCHER_API, `/v1/me/settings?game=${GAME_ID}`, { method: 'PUT', body: JSON.stringify({ game }) }).catch(() => {}); }, 1200); }
export const loadStats = () => call<Stats>(LAUNCHER_API, `/v1/me/stats?game=${GAME_ID}`);
export const loadBoard = (ladder: string) => call<BoardRow[]>(LAUNCHER_API, `/v1/leaderboards/${GAME_ID}/${ladder}`);
export const loadTimes = () => call<Record<string, BestTime[]>>(SERVER_HTTP, '/api/records');
