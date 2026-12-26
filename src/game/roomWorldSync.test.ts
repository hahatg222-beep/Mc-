import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  applyRoomWorldSync,
  filterVisibleChatMessages,
  mergeContainerStates,
  parseDeltaKey,
  sanitizeRoomChatMessage,
  sanitizeRoomChatText,
  sanitizeWorldMeta,
  type RoomWorldSyncState,
  type WorldSyncAdapters,
} from './roomWorldSync';
import type { CampfireState, ChestState, DimensionId, FurnaceState, RoomChatMessage } from './types';

function createMockAdapters(initialSeed = 111) {
  const order: string[] = [];
  let seed = initialSeed;
  const overworldTiles = new Map<string, number>();
  const netherTiles = new Map<string, number>();
  const chests: Record<DimensionId, Record<string, ChestState>> = { overworld: {}, nether: {} };
  const furnaces: Record<DimensionId, Record<string, FurnaceState>> = { overworld: {}, nether: {} };
  const campfires: Record<DimensionId, Record<string, CampfireState>> = { overworld: {}, nether: {} };
  const furnitureStates: Record<DimensionId, Record<string, number>> = { overworld: {}, nether: {} };
  let envApplied: Record<string, unknown> = {};
  let spawnApplied: { x: number; y: number } | undefined = undefined;
  let rebuildCount = 0;

  const adapters: WorldSyncAdapters = {
    getCurrentSeed: () => seed,
    rebuildWorld: (nextSeed) => {
      order.push('seed');
      seed = nextSeed;
      rebuildCount += 1;
      overworldTiles.clear();
      netherTiles.clear();
    },
    applyOverworldTile: (x, y, block) => {
      order.push('tile:overworld');
      overworldTiles.set(`${x},${y}`, block);
    },
    applyNetherTile: (x, y, block) => {
      order.push('tile:nether');
      netherTiles.set(`${x},${y}`, block);
    },
    mergeChests: (dim, incoming) => {
      order.push(`container:chests:${dim}`);
      chests[dim] = mergeContainerStates(chests[dim], incoming);
    },
    mergeFurnaces: (dim, incoming) => {
      order.push(`container:furnaces:${dim}`);
      furnaces[dim] = mergeContainerStates(furnaces[dim], incoming);
    },
    mergeCampfires: (dim, incoming) => {
      order.push(`container:campfires:${dim}`);
      campfires[dim] = mergeContainerStates(campfires[dim], incoming);
    },
    mergeFurnitureStates: (dim, incoming) => {
      order.push(`container:furniture:${dim}`);
      furnitureStates[dim] = mergeContainerStates(furnitureStates[dim], incoming);
    },
    applyEnvironment: (env) => {
      order.push('env');
      envApplied = { ...envApplied, ...env };
    },
    applyPlayerSpawn: (spawn) => {
      order.push('spawn');
      spawnApplied = spawn;
    },
  };

  return {
    adapters,
    order,
    getSeed: () => seed,
    getRebuildCount: () => rebuildCount,
    overworldTiles,
    netherTiles,
    chests,
    furnaces,
    campfires,
    furnitureStates,
    getEnv: () => envApplied,
    getSpawn: () => spawnApplied,
  };
}

test('applyRoomWorldSync handles null, undefined, and empty roomState safely', () => {
  const m = createMockAdapters(777);
  const r1 = applyRoomWorldSync(null, false, m.adapters);
  const r2 = applyRoomWorldSync(undefined, false, m.adapters);
  const r3 = applyRoomWorldSync({}, false, m.adapters);
  assert.equal(r1.rebuiltWorld, false);
  assert.equal(r2.rebuiltWorld, false);
  assert.equal(r3.rebuiltWorld, false);
  assert.equal(m.getSeed(), 777);
  assert.equal(m.getRebuildCount(), 0);
});

test('Host never rebuilds world even when roomState seed differs', () => {
  const m = createMockAdapters(100);
  const result = applyRoomWorldSync({ seed: 999, mode: 'creative' }, true, m.adapters);
  assert.equal(result.rebuiltWorld, false);
  assert.equal(m.getSeed(), 100);
  assert.equal(m.getRebuildCount(), 0);
});

test('Client rebuilds world only when seed is valid and differs, and stays idempotent', () => {
  const m = createMockAdapters(100);
  const state: RoomWorldSyncState = {
    seed: 250,
    mode: 'survival',
    tileDeltas: { 'overworld:10,20': 4, 'nether:5,6': 67 },
    day: 3,
    season: 'autumn',
    weather: 'rain',
    timeOfDay: 0.45,
    peaceful: true,
    spawn: { x: 120, y: 60 },
  };
  const first = applyRoomWorldSync(state, false, m.adapters);
  assert.equal(first.rebuiltWorld, true);
  assert.equal(m.getRebuildCount(), 1);
  assert.equal(m.getSeed(), 250);

  // Calling again with same state must NOT rebuild again
  const second = applyRoomWorldSync(state, false, m.adapters);
  assert.equal(second.rebuiltWorld, false);
  assert.equal(m.getRebuildCount(), 1);
  assert.equal(m.overworldTiles.get('10,20'), 4);
  assert.equal(m.netherTiles.get('5,6'), 67);
});

test('applyRoomWorldSync enforces strict 5-step execution order and dimension split', () => {
  const m = createMockAdapters(1);
  const state: RoomWorldSyncState = {
    seed: 42,
    tileDeltas: {
      'overworld:1,2': 12,
      'nether:3,4': 67,
      'bad_dim:9,9': 5,
      'overworld:bad,coord': 5,
      'overworld:7,8': Number.NaN,
      'overworld:9,10': -2,
    },
    chests: {
      'overworld:1,2': { key: '1,2', items: [] },
      'nether:3,4': { key: '3,4', items: [] },
    },
    furnaces: {
      'overworld:5,5': {
        key: '5,5',
        input: null,
        fuel: null,
        output: null,
        burnTime: 0,
        maxBurnTime: 0,
        cookProgress: 0,
        cookTime: 5,
      },
    },
    campfires: {
      'overworld:6,6': { key: '6,6', cooking: true, progress: 1, cookTime: 5, ready: false, itemId: 'raw_fish' },
    },
    furnitureStates: {
      'overworld:7,7': 2,
      'nether:8,8': 1,
    },
    day: 4,
    season: 'winter',
    weather: 'snow',
    timeOfDay: 1.25,
    peaceful: false,
    spawn: { x: 50, y: 61 },
  };

  applyRoomWorldSync(state, false, m.adapters);

  const seedIdx = m.order.indexOf('seed');
  const lastTileIdx = Math.max(m.order.lastIndexOf('tile:overworld'), m.order.lastIndexOf('tile:nether'));
  const firstContainerIdx = m.order.findIndex((x) => x.startsWith('container:'));
  const envIdx = m.order.indexOf('env');
  const spawnIdx = m.order.indexOf('spawn');

  assert.ok(seedIdx === 0, 'seed step must run first');
  assert.ok(seedIdx < lastTileIdx && lastTileIdx < firstContainerIdx, 'tiles must run after seed and before containers');
  assert.ok(firstContainerIdx < envIdx && envIdx < spawnIdx, 'containers -> env -> spawn order violated');

  assert.equal(m.overworldTiles.size, 1);
  assert.equal(m.netherTiles.size, 1);
  assert.ok('1,2' in m.chests.overworld);
  assert.ok('3,4' in m.chests.nether);
  assert.equal(m.furnitureStates.overworld['7,7'], 2);
  assert.equal(m.furnitureStates.nether['8,8'], 1);
  assert.equal(m.getEnv().timeOfDay, 0.25);
  assert.deepEqual(m.getSpawn(), { x: 50, y: 61 });
});

test('mergeContainerStates preserves existing local entries missing in incoming payload', () => {
  const existing = { '1,1': { v: 1 }, '2,2': { v: 2 } };
  const merged = mergeContainerStates(existing, { '2,2': { v: 99 }, '3,3': { v: 3 } });
  assert.deepEqual(merged, { '1,1': { v: 1 }, '2,2': { v: 99 }, '3,3': { v: 3 } });
});

test('parseDeltaKey and sanitizeWorldMeta reject malformed values', () => {
  assert.deepEqual(parseDeltaKey('overworld:12,34'), { dim: 'overworld', x: 12, y: 34, localKey: '12,34' });
  assert.deepEqual(parseDeltaKey('nether:5,6'), { dim: 'nether', x: 5, y: 6, localKey: '5,6' });
  assert.deepEqual(parseDeltaKey('7,8'), { dim: 'overworld', x: 7, y: 8, localKey: '7,8' });
  assert.equal(parseDeltaKey('end:1,2'), null);
  assert.equal(parseDeltaKey('overworld:1.5,2'), null);

  const meta = sanitizeWorldMeta({
    timeOfDay: Number.NaN,
    day: -5,
    season: 'monsoon',
    weather: 'acid',
    peaceful: 'yes',
    mode: 'creative',
  });
  assert.deepEqual(meta, { day: 1, mode: 'creative' });
});

test('room chat sanitization and private DM visibility filter work properly', () => {
  assert.equal(sanitizeRoomChatText('   '), null);
  assert.equal(sanitizeRoomChatText('hello\u0007\nworld'), 'hello world');
  assert.equal(sanitizeRoomChatText('a'.repeat(400))?.length, 300);

  const pub = sanitizeRoomChatMessage({ senderId: 'p1', senderName: 'An', text: 'Chào cả phòng', isPrivate: false });
  const dmAB = sanitizeRoomChatMessage({
    senderId: 'p1',
    senderName: 'An',
    targetId: 'p2',
    targetName: 'Bình',
    text: 'Tin mật cho Bình',
    isPrivate: true,
  });
  assert.ok(pub && dmAB);
  const all: RoomChatMessage[] = [pub, dmAB];
  assert.equal(filterVisibleChatMessages(all, 'p1').length, 2);
  assert.equal(filterVisibleChatMessages(all, 'p2').length, 2);
  assert.equal(filterVisibleChatMessages(all, 'p3').length, 1);
  assert.equal(filterVisibleChatMessages(all, 'p3')[0].text, 'Chào cả phòng');
});
