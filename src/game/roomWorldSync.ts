import type {
  CampfireState,
  ChestState,
  DimensionId,
  FurnaceState,
  GameMode,
  RoomChatMessage,
  Season,
  WeatherType,
} from './types';

export interface RoomWorldSyncState {
  code?: string;
  seed?: number;
  mode?: GameMode;
  peaceful?: boolean;
  timeOfDay?: number;
  day?: number;
  season?: Season;
  weather?: WeatherType;
  tileDeltas?: Record<string, number>;
  chests?: Record<string, unknown>;
  furnaces?: Record<string, unknown>;
  furnitureStates?: Record<string, number>;
  campfires?: Record<string, unknown>;
  spawn?: { x: number; y: number };
}

export interface SanitizedWorldMeta {
  timeOfDay?: number;
  day?: number;
  season?: Season;
  weather?: WeatherType;
  peaceful?: boolean;
  mode?: GameMode;
}

export interface ParsedDeltaKey {
  dim: DimensionId;
  x: number;
  y: number;
  localKey: string;
}

export interface WorldSyncAdapters {
  getCurrentSeed: () => number;
  rebuildWorld: (seed: number, mode: GameMode) => void;
  applyOverworldTile: (x: number, y: number, block: number) => void;
  applyNetherTile: (x: number, y: number, block: number) => void;
  mergeChests: (dim: DimensionId, incoming: Record<string, ChestState>) => void;
  mergeFurnaces: (dim: DimensionId, incoming: Record<string, FurnaceState>) => void;
  mergeCampfires: (dim: DimensionId, incoming: Record<string, CampfireState>) => void;
  mergeFurnitureStates: (dim: DimensionId, incoming: Record<string, number>) => void;
  applyEnvironment: (env: SanitizedWorldMeta) => void;
  applyPlayerSpawn?: (spawn?: { x: number; y: number }) => void;
}

export interface ApplyRoomWorldSyncResult {
  rebuiltWorld: boolean;
  appliedOverworldTiles: number;
  appliedNetherTiles: number;
  mergedContainerCount: number;
  appliedEnvFields: number;
}

const VALID_SEASONS: readonly Season[] = ['spring', 'summer', 'autumn', 'winter'];
const VALID_WEATHERS: readonly WeatherType[] = [
  'clear',
  'rain',
  'thunder',
  'snow',
  'meteor_shower',
  'golden_mist',
  'petal_storm',
  'diamond_frost',
];

export function isValidSeason(val: unknown): val is Season {
  return typeof val === 'string' && VALID_SEASONS.includes(val as Season);
}

export function isValidWeather(val: unknown): val is WeatherType {
  return typeof val === 'string' && VALID_WEATHERS.includes(val as WeatherType);
}

export function isValidGameMode(val: unknown): val is GameMode {
  return val === 'survival' || val === 'creative';
}

export function sanitizeWorldMeta(raw: unknown): SanitizedWorldMeta {
  if (!raw || typeof raw !== 'object') return {};
  const obj = raw as Record<string, unknown>;
  const out: SanitizedWorldMeta = {};
  if (typeof obj.timeOfDay === 'number' && Number.isFinite(obj.timeOfDay)) {
    const wrapped = ((obj.timeOfDay % 1) + 1) % 1;
    out.timeOfDay = wrapped;
  }
  if (typeof obj.day === 'number' && Number.isFinite(obj.day)) {
    out.day = Math.max(1, Math.floor(obj.day));
  }
  if (isValidSeason(obj.season)) {
    out.season = obj.season;
  }
  if (isValidWeather(obj.weather)) {
    out.weather = obj.weather;
  }
  if (typeof obj.peaceful === 'boolean') {
    out.peaceful = obj.peaceful;
  }
  if (isValidGameMode(obj.mode)) {
    out.mode = obj.mode;
  }
  return out;
}

/**
 * Parse keys formatted as either "overworld:123,60", "nether:45,20", or bare "123,60"
 * (defaults bare keys to overworld). Returns null for malformed keys.
 */
export function parseDeltaKey(rawKey: string): ParsedDeltaKey | null {
  if (typeof rawKey !== 'string' || !rawKey.trim()) return null;
  let dim: DimensionId = 'overworld';
  let coordPart = rawKey.trim();

  const colonIdx = coordPart.indexOf(':');
  if (colonIdx !== -1) {
    const dimRaw = coordPart.slice(0, colonIdx);
    if (dimRaw !== 'overworld' && dimRaw !== 'nether') {
      return null;
    }
    dim = dimRaw;
    coordPart = coordPart.slice(colonIdx + 1);
  }

  const parts = coordPart.split(',');
  if (parts.length !== 2) return null;
  const x = Number(parts[0]);
  const y = Number(parts[1]);
  if (!Number.isInteger(x) || !Number.isInteger(y)) return null;
  return { dim, x, y, localKey: `${x},${y}` };
}

/**
 * Safely merge incoming container records into an existing dictionary without
 * wiping local entries that are missing from the incoming payload.
 */
export function mergeContainerStates<T>(
  existing: Record<string, T> | undefined | null,
  incoming: Record<string, T> | undefined | null
): Record<string, T> {
  const result: Record<string, T> = existing ? { ...existing } : {};
  if (!incoming || typeof incoming !== 'object') return result;
  for (const [key, val] of Object.entries(incoming)) {
    if (val === undefined || val === null) continue;
    result[key] = val;
  }
  return result;
}

function splitDimensionObjects<T>(
  raw: Record<string, unknown> | undefined | null,
  validator: (val: unknown) => val is T
): { overworld: Record<string, T>; nether: Record<string, T> } {
  const overworld: Record<string, T> = {};
  const nether: Record<string, T> = {};
  if (!raw || typeof raw !== 'object') return { overworld, nether };
  for (const [rawKey, val] of Object.entries(raw)) {
    const parsed = parseDeltaKey(rawKey);
    if (!parsed || !validator(val)) continue;
    if (parsed.dim === 'nether') {
      nether[parsed.localKey] = val;
    } else {
      overworld[parsed.localKey] = val;
    }
  }
  return { overworld, nether };
}

function isObjectRecord(val: unknown): val is Record<string, unknown> {
  return Boolean(val) && typeof val === 'object' && !Array.isArray(val);
}

function isFiniteNumber(val: unknown): val is number {
  return typeof val === 'number' && Number.isFinite(val);
}

/**
 * Idempotent, defensive Host<->Client room world synchronizer.
 * Strict order:
 *  1. seed / world (Client only, only if seed is finite and differs from current)
 *  2. tileDeltas (strictly separated into overworld / nether)
 *  3. container states (chests, furnaces, campfires, furnitureStates — safe merge)
 *  4. environment (day, season, weather, timeOfDay, peaceful, mode)
 *  5. player spawn
 */
export function applyRoomWorldSync(
  roomState: RoomWorldSyncState | null | undefined,
  isHost: boolean,
  adapters: WorldSyncAdapters
): ApplyRoomWorldSyncResult {
  const result: ApplyRoomWorldSyncResult = {
    rebuiltWorld: false,
    appliedOverworldTiles: 0,
    appliedNetherTiles: 0,
    mergedContainerCount: 0,
    appliedEnvFields: 0,
  };

  if (!roomState || typeof roomState !== 'object') {
    return result;
  }

  // 1. Seed / World (Client only)
  const targetMode: GameMode = isValidGameMode(roomState.mode) ? roomState.mode : 'survival';
  if (!isHost && typeof roomState.seed === 'number' && Number.isFinite(roomState.seed)) {
    const normalizedSeed = Math.floor(Math.abs(roomState.seed));
    const currentSeed = adapters.getCurrentSeed();
    if (!Number.isFinite(currentSeed) || normalizedSeed !== Math.floor(Math.abs(currentSeed))) {
      adapters.rebuildWorld(normalizedSeed, targetMode);
      result.rebuiltWorld = true;
    }
  }

  // 2. Tile Deltas (strictly split by overworld / nether)
  if (roomState.tileDeltas && typeof roomState.tileDeltas === 'object') {
    for (const [rawKey, rawBlock] of Object.entries(roomState.tileDeltas)) {
      const parsed = parseDeltaKey(rawKey);
      if (!parsed) continue;
      if (typeof rawBlock !== 'number' || !Number.isFinite(rawBlock)) continue;
      const blockId = Math.floor(rawBlock);
      if (blockId < 0) continue;
      if (parsed.dim === 'nether') {
        adapters.applyNetherTile(parsed.x, parsed.y, blockId);
        result.appliedNetherTiles += 1;
      } else {
        adapters.applyOverworldTile(parsed.x, parsed.y, blockId);
        result.appliedOverworldTiles += 1;
      }
    }
  }

  // 3. Container States (safe merge, never wipe existing keys missing from payload)
  const chests = splitDimensionObjects(roomState.chests, (v): v is ChestState => isObjectRecord(v));
  const ovChestCount = Object.keys(chests.overworld).length;
  const ntChestCount = Object.keys(chests.nether).length;
  if (ovChestCount > 0) {
    adapters.mergeChests('overworld', chests.overworld);
    result.mergedContainerCount += ovChestCount;
  }
  if (ntChestCount > 0) {
    adapters.mergeChests('nether', chests.nether);
    result.mergedContainerCount += ntChestCount;
  }

  const furnaces = splitDimensionObjects(roomState.furnaces, (v): v is FurnaceState => isObjectRecord(v));
  const ovFurnaceCount = Object.keys(furnaces.overworld).length;
  const ntFurnaceCount = Object.keys(furnaces.nether).length;
  if (ovFurnaceCount > 0) {
    adapters.mergeFurnaces('overworld', furnaces.overworld);
    result.mergedContainerCount += ovFurnaceCount;
  }
  if (ntFurnaceCount > 0) {
    adapters.mergeFurnaces('nether', furnaces.nether);
    result.mergedContainerCount += ntFurnaceCount;
  }

  const campfires = splitDimensionObjects(roomState.campfires, (v): v is CampfireState => isObjectRecord(v));
  const ovCampfireCount = Object.keys(campfires.overworld).length;
  const ntCampfireCount = Object.keys(campfires.nether).length;
  if (ovCampfireCount > 0) {
    adapters.mergeCampfires('overworld', campfires.overworld);
    result.mergedContainerCount += ovCampfireCount;
  }
  if (ntCampfireCount > 0) {
    adapters.mergeCampfires('nether', campfires.nether);
    result.mergedContainerCount += ntCampfireCount;
  }

  const furniture = splitDimensionObjects(roomState.furnitureStates, isFiniteNumber);
  const ovFurnitureCount = Object.keys(furniture.overworld).length;
  const ntFurnitureCount = Object.keys(furniture.nether).length;
  if (ovFurnitureCount > 0) {
    adapters.mergeFurnitureStates('overworld', furniture.overworld);
    result.mergedContainerCount += ovFurnitureCount;
  }
  if (ntFurnitureCount > 0) {
    adapters.mergeFurnitureStates('nether', furniture.nether);
    result.mergedContainerCount += ntFurnitureCount;
  }

  // 4. Environment (type-checked)
  const env = sanitizeWorldMeta(roomState);
  const envKeys = Object.keys(env);
  if (envKeys.length > 0) {
    adapters.applyEnvironment(env);
    result.appliedEnvFields = envKeys.length;
  }

  // 5. Player spawn
  if (adapters.applyPlayerSpawn) {
    const validSpawn =
      roomState.spawn &&
      typeof roomState.spawn.x === 'number' &&
      Number.isFinite(roomState.spawn.x) &&
      typeof roomState.spawn.y === 'number' &&
      Number.isFinite(roomState.spawn.y)
        ? { x: roomState.spawn.x, y: roomState.spawn.y }
        : undefined;
    adapters.applyPlayerSpawn(validSpawn);
  }

  return result;
}

export const MAX_CHAT_TEXT_LENGTH = 300;
export const MAX_CHAT_HISTORY = 80;

export function sanitizeRoomChatText(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.replace(/\r\n?|\n/g, ' ').replace(/[\u0000-\u0008\u000B-\u001F\u007F]/g, '').trim();
  if (!trimmed) return null;
  return trimmed.slice(0, MAX_CHAT_TEXT_LENGTH);
}

export function sanitizeRoomChatMessage(raw: unknown): RoomChatMessage | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const text = sanitizeRoomChatText(obj.text);
  if (!text) return null;
  const senderId = typeof obj.senderId === 'string' && obj.senderId.trim() ? obj.senderId.trim().slice(0, 48) : '';
  if (!senderId) return null;
  const senderName =
    typeof obj.senderName === 'string' && obj.senderName.trim()
      ? obj.senderName.trim().slice(0, 24)
      : 'Người chơi';
  const targetId =
    typeof obj.targetId === 'string' && obj.targetId.trim() ? obj.targetId.trim().slice(0, 48) : null;
  const targetName =
    targetId && typeof obj.targetName === 'string' && obj.targetName.trim()
      ? obj.targetName.trim().slice(0, 24)
      : null;
  const isPrivate = Boolean(obj.isPrivate && targetId);
  const ts = typeof obj.ts === 'number' && Number.isFinite(obj.ts) ? obj.ts : Date.now();
  const id =
    typeof obj.id === 'string' && obj.id.trim()
      ? obj.id.trim().slice(0, 64)
      : `m_${ts}_${Math.random().toString(36).slice(2, 7)}`;
  return { id, senderId, senderName, targetId, targetName, text, ts, isPrivate };
}

export function filterVisibleChatMessages(
  messages: readonly RoomChatMessage[],
  myPlayerId: string | null
): RoomChatMessage[] {
  return messages.filter((msg) => {
    if (!msg.isPrivate) return true;
    if (!myPlayerId) return false;
    return msg.senderId === myPlayerId || msg.targetId === myPlayerId;
  });
}
