import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { CompletedRaceRecord } from './types.js';

/**
 * Persistence interface for completed multiplayer races and player records.
 * Uses a lightweight local JSON file when DATABASE_URL is not configured,
 * and stays cleanly swappable for PostgreSQL / Supabase in production.
 */
export interface RaceHistoryStore {
  recordRace(race: CompletedRaceRecord): Promise<void>;
  getRecentRaces(limit?: number): Promise<CompletedRaceRecord[]>;
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const HISTORY_FILE = path.join(DATA_DIR, 'race-history.json');

export class JsonRaceHistoryStore implements RaceHistoryStore {
  private cache: CompletedRaceRecord[] | null = null;

  private async ensureLoaded(): Promise<CompletedRaceRecord[]> {
    if (this.cache) return this.cache;
    try {
      const raw = await readFile(HISTORY_FILE, 'utf8');
      const parsed = JSON.parse(raw) as CompletedRaceRecord[];
      this.cache = Array.isArray(parsed) ? parsed : [];
    } catch {
      this.cache = [];
    }
    return this.cache;
  }

  public async recordRace(race: CompletedRaceRecord): Promise<void> {
    const list = await this.ensureLoaded();
    list.unshift(race);
    if (list.length > 250) list.length = 250;
    try {
      await mkdir(DATA_DIR, { recursive: true });
      await writeFile(HISTORY_FILE, JSON.stringify(list, null, 2), 'utf8');
    } catch (err) {
      console.warn('[store] Failed to persist race history:', err);
    }
  }

  public async getRecentRaces(limit = 20): Promise<CompletedRaceRecord[]> {
    const list = await this.ensureLoaded();
    return list.slice(0, limit);
  }
}
