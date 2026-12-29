import fs from 'node:fs';
import path from 'node:path';
import type { Load } from '@apexriot/rules';
import { config } from './config.js';

export interface Record_ { id: string; name: string; time: number; lap: number; load: Load; at?: string }

/** Best time trial times, one per person for each course and engine size ("harbor-150"). Kept in DATA_DIR/records.json. */
class Records {
  private data: Record<string, Record_[]> | null = null;
  private file() { return path.join(config.dataDir, 'records.json'); }
  private load() {
    if (this.data) return this.data;
    try { this.data = JSON.parse(fs.readFileSync(this.file(), 'utf8')); } catch (err: any) { if (err.code !== 'ENOENT') console.error('[records] could not read, starting fresh', err.message); }
    return (this.data ??= {});
  }
  all() { return this.load(); }
  add(key: string, r: Record_) {
    const all = this.load(), list = (all[key] ??= []), mine = list.find(x => x.id === r.id);
    if (mine && mine.time <= r.time && mine.lap <= r.lap) return false;
    const best = mine && mine.time <= r.time ? { ...mine, lap: Math.min(mine.lap, r.lap), name: r.name } : { ...r, lap: Math.min(r.lap, mine?.lap ?? r.lap), at: new Date().toISOString() };
    all[key] = [...list.filter(x => x.id !== r.id), best].sort((a, b) => a.time - b.time).slice(0, 50);
    fs.mkdirSync(config.dataDir, { recursive: true }); fs.writeFileSync(this.file() + '.tmp', JSON.stringify(all)); fs.renameSync(this.file() + '.tmp', this.file());
    return true;
  }
  /** For tests. */
  forget() { this.data = null; }
}
export const records = new Records();
