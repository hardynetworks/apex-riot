import type { LadderId, Settings } from '@apexriot/rules';

/** One finished series (a Grand Prix, one race or one battle), as sent to the launcher. Schema in docs/launcher-sync.md. */
export interface MatchResult {
  schema: 1; matchId: string; game: string; ranked: boolean; ladder: LadderId | null; tableName: string; rules: Settings;
  startedAt: string; endedAt: string; endReason: string; rounds: number; seed: number; seats: SeatResult[];
}
export interface SeatResult {
  seat: number;
  /** Launcher player id, or null for a computer driver. */
  playerId: string | null; displayName: string; bot: boolean; botLevel: number | null;
  /** 1 = winner. */
  place: number;
  /** Points. Named finalCash because that is the launcher's shared score field. */
  finalCash: number;
  /** Always 0: there is no turn timer. Kept for the launcher's shared schema. */
  timedOutTurns: number; leftEarly: boolean; stats: Record<string, number>;
}
export interface RaceStats { hits: number; hitsTaken: number; coins: number; turbos: number; purple: number; items: number; falls: number; tricks: number; raceWins: number; bestLap: number; bestTime: number }
export const emptyStats = (): RaceStats => ({ hits: 0, hitsTaken: 0, coins: 0, turbos: 0, purple: 0, items: 0, falls: 0, tricks: 0, raceWins: 0, bestLap: 0, bestTime: 0 });

const LEVEL: Record<string, number> = { easy: 0, normal: 1, hard: 2, expert: 3 };
export interface Placed { key: string; name: string; bot: boolean; place: number; points: number; leftEarly: boolean; stats: RaceStats }

export function buildResult(o: { matchId: string; game: string; settings: Settings; ladder: LadderId | null; startedAt: number; races: number; order: Placed[] }): MatchResult {
  const people = o.order.filter(p => !p.bot).length, trial = o.settings.mode === 'trial';
  return {
    schema: 1, matchId: o.matchId, game: o.game, ranked: o.ladder !== null && people > 1, ladder: people > 1 ? o.ladder : null, tableName: o.settings.name, rules: o.settings,
    startedAt: new Date(o.startedAt).toISOString(), endedAt: new Date().toISOString(), endReason: 'finished', rounds: o.races, seed: 0,
    seats: o.order.map((p, seat) => {
      const { bestLap, bestTime: _t, ...rest } = p.stats, stats: Record<string, number> = { ...rest, races: o.races, points: p.points, finalScore: p.points, won: p.place === 1 && !trial ? 1 : 0, cups: p.place === 1 && o.settings.mode === 'gp' ? 1 : 0 };
      if (bestLap) stats.bestLap = Math.round(bestLap * 100) / 100;
      return { seat, playerId: p.bot ? null : p.key, displayName: p.name, bot: p.bot, botLevel: p.bot ? LEVEL[o.settings.level] ?? 1 : null, place: p.place, finalCash: p.points, timedOutTurns: 0, leftEarly: p.leftEarly, stats };
    }),
  };
}
