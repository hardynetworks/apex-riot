import type { Load, Settings } from '@apexriot/rules';
import { Client, type Room } from 'colyseus.js';
import { getToken } from './auth.js';
import { SERVER_WS } from './config.js';

const client = new Client(SERVER_WS);
const authed = () => { client.auth.token = getToken(); return client; };
export interface RoomListing { roomId: string; clients: number; maxClients: number; metadata: any }
export interface Me { load: Load; smart: boolean }

const KEY = 'apexriot-reconnect';
const keep = (r: Room) => { try { sessionStorage.setItem(KEY, r.reconnectionToken); } catch { /* private mode */ } return r; };
export const forget = () => { try { sessionStorage.removeItem(KEY); } catch { /* private mode */ } };
export const net = {
  lobby: () => authed().joinOrCreate('lobby'),
  create: (settings: Partial<Settings>, me: Me) => authed().create('table', { settings, ...me }).then(keep),
  join: (id: string, me: Me, spectate = false) => authed().joinById(id, { spectate, ...me }).then(keep),
  /** Back into the same seat after a dropped connection or a page reload. */
  async back(token?: string): Promise<Room | null> {
    let t = token ?? null; try { t ??= sessionStorage.getItem(KEY); } catch { /* private mode */ }
    if (!t) return null;
    try { return keep(await authed().reconnect(t)); } catch { return null; }
  },
};
