// Lobby choices, who starts where, and points across a Grand Prix.
import { TRACKS } from './track.js';
import { BODIES, CC, DRIVERS, GLIDERS, POINTS, TIRES } from './data.js';

export const MAX_RACERS = 12;
export const MODES = {
  gp: { name: 'Grand Prix', text: 'All four tracks in a row. Points after every race: 15, 12, 10, 9, 8, down to 1.' },
  race: { name: 'Single race', text: 'One track, three laps, up to twelve karts.' },
  battle: { name: 'Balloon battle', text: 'Five balloons, three minutes. Pop a rival for a point. Lose all five and you come back with three and half your score.' },
  trial: { name: 'Time trial', text: 'Three nitros and the clock. No items, no bumping. Best times go on the board.' },
};
export const LADDERS = { gp: { label: 'Grand Prix' }, race: { label: 'Single race' }, battle: { label: 'Balloon battle' } };
export const LEVELS = { easy: 'Easy', normal: 'Normal', hard: 'Hard', expert: 'Expert' };
export const ITEM_SETS = { all: 'All', shells: 'Shells only', nitro: 'Nitros only', off: 'Off' };
export const COURSES = TRACKS.filter(t => !t.arena).map(t => t.id);
export const COLORS = ['#ff4a26', '#1fb6ff', '#ffd21f', '#c77bff', '#2fd26e', '#ff7ac0', '#ff9a1f', '#35e0d0', '#9fb4ff', '#c9ff3b', '#f5f5f5', '#d08a5a'];
export const BATTLE_TIME = 180, LAPS = 3;

const pick = (v, list, d) => (list.includes(v) ? v : d), has = (l, id) => l.some(x => x.id === id);
export function cleanSettings(s = {}) {
  const mode = pick(s.mode, Object.keys(MODES), 'gp'), o = {
    name: String(s.name ?? '').replace(/[\u0000-\u001f]/g, '').trim().slice(0, 40) || 'Race lobby', mode,
    cc: pick(Number(s.cc), Object.keys(CC).map(Number), 150), level: pick(s.level, Object.keys(LEVELS), 'normal'), items: pick(s.items, Object.keys(ITEM_SETS), 'all'),
    track: pick(s.track, COURSES, COURSES[0]), fill: s.fill !== false, ranked: s.ranked === true,
  };
  if (!ladderFor({ ...o, ranked: true })) o.ranked = false;
  return o;
}
/** Ranked games need the full item set; time trials are never ranked. */
export const ladderFor = s => (s.ranked && s.items === 'all' && s.mode in LADDERS ? s.mode : null);
export function cleanLoad(l = {}) { return { driver: has(DRIVERS, l?.driver) ? l.driver : 'vix', body: has(BODIES, l?.body) ? l.body : 'volt', tires: has(TIRES, l?.tires) ? l.tires : 'street', glider: has(GLIDERS, l?.glider) ? l.glider : 'wing' }; }
export const coursesFor = s => (s.mode === 'gp' ? COURSES : s.mode === 'battle' ? ['arena'] : [s.track]);
export function summary(s) {
  const out = [MODES[s.mode].name, `${s.cc}cc`]; if (s.mode === 'race' || s.mode === 'trial') out.push(TRACKS.find(t => t.id === s.track).name);
  if (s.mode !== 'trial') { if (s.items !== 'all') out.push(s.items === 'off' ? 'No items' : ITEM_SETS[s.items]); if (s.fill) out.push(`${LEVELS[s.level]} computer drivers`); } return out;
}
/** Computer drivers for the empty places, using drivers nobody picked. */
export function fillers(loads, n) {
  const used = new Set(loads.map(l => l.driver));
  return DRIVERS.filter(d => !used.has(d.id)).slice(0, Math.max(0, n)).map((d, i) => ({ name: d.name, load: { driver: d.id, body: BODIES[(i * 3 + 1) % 4].id, tires: TIRES[(i + 2) % 4].id, glider: GLIDERS[i % 4].id } }));
}
/** Starting order. First race: people spread through the pack. Later: lowest on points starts in front. */
export function gridOrder(entries, pts, rand = Math.random) {
  const mix = l => { l = [...l]; for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; };
  if (pts) return [...entries].sort((a, b) => (pts[a.key] || 0) - (pts[b.key] || 0));
  const bots = mix(entries.filter(e => e.bot)), ppl = mix(entries.filter(e => !e.bot)), front = Math.floor(bots.length / 2); return [...bots.slice(0, front), ...ppl, ...bots.slice(front)];
}
export const pointsFor = (mode, place, score) => (mode === 'battle' ? score : POINTS[place - 1] || 1);
/** Final order of a series. rows: [{key, last}] where last is the place in the last race (breaks ties). */
export function standings(rows, pts) {
  const l = [...rows].sort((a, b) => (pts[b.key] || 0) - (pts[a.key] || 0) || a.last - b.last); return l.map((r, i) => ({ ...r, points: pts[r.key] || 0, place: i + 1 }));
}
