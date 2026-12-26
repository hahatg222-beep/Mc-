import { GameServerEntry } from './types';
import { DEFAULT_WS_URL } from './multiplayer';

const SERVERS_STORAGE_KEY = 'mc_cibi_servers_v1';
const ACTIVE_SERVER_KEY = 'mc_cibi_active_server_v1';

export interface ServerStatusSnapshot {
  online: boolean;
  latencyMs?: number;
  totalRooms?: number;
  totalPlayers?: number;
  persistentRooms?: number;
  uptimeSec?: number;
  rooms?: {
    code: string;
    name: string;
    mode: 'survival' | 'creative';
    playerCount: number;
    day: number;
    season: string;
    persistent247: boolean;
  }[];
}

export function getBuiltinServers(): GameServerEntry[] {
  const list: GameServerEntry[] = [];
  if (typeof window !== 'undefined' && window.location.host && window.location.protocol !== 'capacitor:') {
    const isLocal = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    list.push({
      id: 'srv_current_host',
      name: isLocal ? 'Máy chủ nội bộ (Host hiện tại)' : 'Server 24/7 Chính (Tự động)',
      wsUrl: `${proto}//${window.location.host}/ws`,
      description: isLocal ? 'Chạy trực tiếp trên cổng 3000 (hỗ trợ nhiều phòng 24/7)' : 'Server chính cùng tên miền web',
      builtin: true,
    });
  }
  list.push({
    id: 'srv_render_main',
    name: 'Server 24/7 Cloud (Render)',
    wsUrl: DEFAULT_WS_URL,
    description: 'Máy chủ đám mây công cộng chơi qua Wi-Fi / 4G / 5G',
    builtin: true,
  });
  return list;
}

export function loadServerList(): GameServerEntry[] {
  const builtins = getBuiltinServers();
  const seen = new Set(builtins.map((s) => s.wsUrl));
  let customs: GameServerEntry[] = [];
  try {
    const raw = localStorage.getItem(SERVERS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as unknown;
      if (Array.isArray(parsed)) {
        customs = parsed
          .filter(
            (x): x is GameServerEntry =>
              Boolean(x) &&
              typeof x === 'object' &&
              typeof (x as GameServerEntry).id === 'string' &&
              typeof (x as GameServerEntry).name === 'string' &&
              typeof (x as GameServerEntry).wsUrl === 'string' &&
              /^wss?:\/\//i.test((x as GameServerEntry).wsUrl.trim())
          )
          .map((x) => ({ ...x, wsUrl: x.wsUrl.trim(), builtin: false }))
          .filter((x) => !seen.has(x.wsUrl));
      }
    }
  } catch {
    // ignore corrupted storage
  }
  return [...builtins, ...customs];
}

export function saveCustomServers(servers: GameServerEntry[]) {
  try {
    const customs = servers.filter((s) => !s.builtin);
    localStorage.setItem(SERVERS_STORAGE_KEY, JSON.stringify(customs));
  } catch {
    // ignore storage errors
  }
}

export function loadActiveServerUrl(): string {
  try {
    const saved = localStorage.getItem(ACTIVE_SERVER_KEY)?.trim();
    if (saved && /^wss?:\/\//i.test(saved)) return saved;
  } catch {
    // ignore storage errors
  }
  const list = getBuiltinServers();
  return list[0]?.wsUrl || DEFAULT_WS_URL;
}

export function saveActiveServerUrl(wsUrl: string) {
  try {
    localStorage.setItem(ACTIVE_SERVER_KEY, wsUrl.trim());
  } catch {
    // ignore storage errors
  }
}

export function wsUrlToHttpBase(wsUrl: string): string {
  return wsUrl
    .trim()
    .replace(/^wss:\/\//i, 'https://')
    .replace(/^ws:\/\//i, 'http://')
    .replace(/\/ws\/?$/i, '');
}

export async function probeGameServer(wsUrl: string, timeoutMs = 4500): Promise<ServerStatusSnapshot> {
  const base = wsUrlToHttpBase(wsUrl);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const start = performance.now();
  try {
    const res = await fetch(`${base}/api/server-status`, { signal: controller.signal });
    const latencyMs = Math.max(1, Math.round(performance.now() - start));
    if (res.ok) {
      const data = (await res.json()) as {
        ok?: boolean;
        totalRooms?: number;
        totalPlayers?: number;
        persistentRooms?: number;
        uptimeSec?: number;
        rooms?: ServerStatusSnapshot['rooms'];
      };
      return {
        online: Boolean(data.ok !== false),
        latencyMs,
        totalRooms: Number(data.totalRooms ?? 0),
        totalPlayers: Number(data.totalPlayers ?? 0),
        persistentRooms: Number(data.persistentRooms ?? 0),
        uptimeSec: Number(data.uptimeSec ?? 0),
        rooms: Array.isArray(data.rooms) ? data.rooms : [],
      };
    }
    // Fallback ping to /api/health
    const healthRes = await fetch(`${base}/api/health`, { signal: controller.signal });
    if (healthRes.ok) {
      const h = (await healthRes.json()) as { ok?: boolean; rooms?: number };
      return {
        online: Boolean(h.ok !== false),
        latencyMs: Math.max(1, Math.round(performance.now() - start)),
        totalRooms: Number(h.rooms ?? 0),
        rooms: [],
      };
    }
    return { online: false };
  } catch {
    return { online: false };
  } finally {
    clearTimeout(timer);
  }
}
