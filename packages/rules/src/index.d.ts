export type ModeId = 'gp' | 'race' | 'battle' | 'trial';
export type LadderId = 'gp' | 'race' | 'battle';
export interface Load { driver: string; body: string; tires: string; glider: string }
export interface Settings { name: string; mode: ModeId; cc: number; level: string; items: string; track: string; fill: boolean; ranked: boolean }
export interface Input { steer?: number; gas?: boolean; brake?: boolean; drift?: boolean; item?: boolean; back?: boolean; pitch?: number }
export interface SimEvent { type: string; k: number; s?: number; d?: number; h?: number; [x: string]: any }
export interface Kart { i: number; name: string; human: boolean; auto: boolean; away: boolean; done: boolean; smart: boolean; prog: number; place: number; time: number; laps: number[]; score: number; balloons: number; coins: number; v: number; items: { id: string; n: number }[]; [x: string]: any }
export interface Track { L: number; boxes: any[]; coins: any[]; [x: string]: any }
export const TRACKS: { id: string; name: string; theme: string; arena?: boolean; blurb: string }[];
export const DRIVERS: { id: string; name: string; [x: string]: any }[];
export const BODIES: { id: string; name: string; [x: string]: any }[];
export const TIRES: { id: string; name: string; [x: string]: any }[];
export const GLIDERS: { id: string; name: string; [x: string]: any }[];
export const STAT_NAMES: string[];
export const ITEM_SETS: Record<string, string>;
export const LEVELS: Record<string, string>;
export function mod(a: number, n: number): number;
export const ITEMS: Record<string, { name: string }>;
export const POINTS: number[];
export const CC: Record<number, number>;
export function loadoutStats(l: Load): number[];
export function freshTrack(id: string): Track;
export class Sim {
  constructor(track: Track, racers: { name: string; human: boolean; stats: number[]; smart?: boolean; auto?: boolean }[], opt?: { cc?: number; laps?: number; level?: string; items?: string; mode?: string; battleTime?: number; rand?: () => number });
  k: Kart[]; time: number; over: boolean; finished: number[]; things: any[]; limit?: number; opt: any;
  step(dt: number, inputs: Record<number, Input>): void;
  events(): SimEvent[];
  give(k: Kart, id: string): void;
}
export const STEP: number;
export const SNAP_EVERY: number;
export const EARLY: Set<string>;
export function cleanInput(i: Input): Required<Input>;
export function packInputs(seq: number, list: Input[]): Uint8Array;
export function readInputs(b: unknown): { seq: number; list: Input[] } | null;
export function writeState(sim: Sim, tick: number, acks?: number[]): Uint8Array;
export function readState(sim: Sim, buf: Uint8Array): { tick: number; acks: number[] };
export class InputQueue { ack: number; readonly quiet: number; push(m: { seq: number; list: Input[] }): void; next(): Input }
export class Predictor { constructor(sim: Sim, me: number); apply(b: Uint8Array): void; frame(dt: number, input: Input): SimEvent[]; flush(): Uint8Array | null; view(): Kart[]; sim: Sim; wait: any[]; ready: boolean; v: Kart[]; [x: string]: any }
export const MAX_RACERS: number;
export const MODES: Record<ModeId, { name: string; text: string }>;
export const LADDERS: Record<LadderId, { label: string }>;
export const COLORS: string[];
export const COURSES: string[];
export const BATTLE_TIME: number;
export const LAPS: number;
export function cleanSettings(s?: Partial<Settings>): Settings;
export function ladderFor(s: Settings): LadderId | null;
export function cleanLoad(l?: Partial<Load>): Load;
export function coursesFor(s: Settings): string[];
export function summary(s: Settings): string[];
export function fillers(loads: Load[], n: number): { name: string; load: Load }[];
export function gridOrder<T extends { key: string; bot: boolean }>(entries: T[], pts?: Record<string, number> | null, rand?: () => number): T[];
export function pointsFor(mode: string, place: number, score: number): number;
export function standings<T extends { key: string; last: number }>(rows: T[], pts: Record<string, number>): (T & { points: number; place: number })[];
