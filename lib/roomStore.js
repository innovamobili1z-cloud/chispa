import { createRoom, randomCode } from './gameEngine.js';

export const ROOM_TTL_SECONDS = 14400; // 4 hours
const ROOM_TTL_MS = ROOM_TTL_SECONDS * 1000;
const MAX_CAS_RETRIES = 5;

export const CAS_LUA_SCRIPT = `
local current = redis.call("GET", KEYS[1])
if not current then
  return {0, "NOT_FOUND"}
end
if tonumber(cjson.decode(current).version) ~= tonumber(ARGV[1]) then
  return {0, "CONFLICT"}
end
redis.call("SET", KEYS[1], ARGV[2], "EX", tonumber(ARGV[3]))
return {1, "OK"}
`.trim();

function getRedisCredentials() {
  const upstashUrl = process.env.UPSTASH_REDIS_REST_URL?.trim();
  const upstashToken = process.env.UPSTASH_REDIS_REST_TOKEN?.trim();
  if (upstashUrl && upstashToken) {
    return { url: upstashUrl.replace(/\/+$/, ''), token: upstashToken };
  }

  const kvUrl = process.env.KV_REST_API_URL?.trim();
  const kvToken = process.env.KV_REST_API_TOKEN?.trim();
  if (kvUrl && kvToken) {
    return { url: kvUrl.replace(/\/+$/, ''), token: kvToken };
  }

  return null;
}

export function getStorageStatus() {
  const creds = getRedisCredentials();
  const storageConfigured = Boolean(creds);
  const vercelMisconfigured = process.env.VERCEL === '1' && !storageConfigured;

  return {
    mode: storageConfigured ? 'upstash' : 'memory',
    storageConfigured,
    vercelMisconfigured,
    warning: vercelMisconfigured
      ? 'Almacenamiento persistente no configurado en Vercel. Conecta Upstash Redis (gratis) en Vercel Dashboard -> Storage -> Upstash Redis -> Connect -> Redeploy para sincronizar salas entre instancias.'
      : null,
  };
}

function getMemoryMap() {
  if (!globalThis.__chispaRooms) {
    globalThis.__chispaRooms = new Map();
  }
  const map = globalThis.__chispaRooms;
  const now = Date.now();
  for (const [key, entry] of map.entries()) {
    if (!entry || entry.expiresAt <= now) {
      map.delete(key);
    }
  }
  return map;
}

function roomKey(code) {
  return `chispa:room:${String(code || '').trim().toUpperCase()}`;
}

async function redisCommand(creds, commandArgs) {
  const res = await fetch(creds.url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${creds.token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(commandArgs),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Upstash REST error (${res.status}): ${errText}`);
  }

  const data = await res.json();
  if (data && data.error) {
    throw new Error(`Upstash command error: ${data.error}`);
  }
  return data ? data.result : null;
}

export async function getRoomCount() {
  const creds = getRedisCredentials();
  if (!creds) {
    return getMemoryMap().size;
  }
  try {
    const scanRes = await redisCommand(creds, ['SCAN', '0', 'MATCH', 'chispa:room:*', 'COUNT', '200']);
    if (Array.isArray(scanRes) && Array.isArray(scanRes[1])) {
      return scanRes[1].length;
    }
    return 0;
  } catch {
    return 0;
  }
}

export async function getRoom(code) {
  const normalized = String(code || '').trim().toUpperCase();
  if (!normalized) return null;

  const creds = getRedisCredentials();
  if (!creds) {
    const entry = getMemoryMap().get(normalized);
    return entry ? JSON.parse(JSON.stringify(entry.room)) : null;
  }

  const raw = await redisCommand(creds, ['GET', roomKey(normalized)]);
  if (!raw) return null;
  try {
    return typeof raw === 'string' ? JSON.parse(raw) : raw;
  } catch {
    return null;
  }
}

export async function createRoomInStore(playerInfo, now = Date.now()) {
  const creds = getRedisCredentials();

  for (let attempt = 0; attempt < 8; attempt++) {
    const code = randomCode();
    const room = createRoom({ ...playerInfo, code }, now);

    if (!creds) {
      const map = getMemoryMap();
      if (map.has(code)) continue;
      map.set(code, {
        room: JSON.parse(JSON.stringify(room)),
        expiresAt: now + ROOM_TTL_MS,
      });
      return room;
    }

    const setRes = await redisCommand(creds, [
      'SET',
      roomKey(code),
      JSON.stringify(room),
      'EX',
      String(ROOM_TTL_SECONDS),
      'NX',
    ]);
    if (setRes === 'OK') {
      return room;
    }
  }

  throw new Error('No se pudo generar un código de sala único. Intenta de nuevo.');
}

export async function rehydrateRoomInStore(snapshot, playerInfo, now = Date.now()) {
  const code = String(snapshot?.code || '').trim().toUpperCase().slice(0, 4);
  if (code.length < 4) {
    throw new Error('Código de sala inválido para restaurar.');
  }

  const existing = await getRoom(code);
  if (existing) {
    return { room: existing, existed: true };
  }

  const rawPlayers = Array.isArray(snapshot?.players) && snapshot.players.length > 0
    ? snapshot.players
    : [
        {
          id: playerInfo.playerId,
          name: playerInfo.name || 'Host',
          avatar: playerInfo.avatar || '🥂',
          color: playerInfo.color || '#e4c17a',
          score: 0,
          streak: 0,
        },
      ];

  const players = rawPlayers.map((p) => ({
    id: String(p.id || playerInfo.playerId),
    name: String(p.name || 'Invitado').slice(0, 18),
    avatar: p.avatar || '🥂',
    color: p.color || '#e4c17a',
    score: Number(p.score || 0),
    streak: Number(p.streak || 0),
    lastSeenAt: p.id === playerInfo.playerId ? now : now - 5000,
    connected: true,
    manuallyLeft: false,
  }));

  if (!players.some((p) => p.id === playerInfo.playerId)) {
    players.push({
      id: playerInfo.playerId,
      name: String(playerInfo.name || 'Invitado').slice(0, 18),
      avatar: playerInfo.avatar || '🥂',
      color: playerInfo.color || '#e4c17a',
      score: 0,
      streak: 0,
      lastSeenAt: now,
      connected: true,
      manuallyLeft: false,
    });
  }

  const hostId = players.some((p) => p.id === snapshot?.hostId)
    ? snapshot.hostId
    : players[0].id;

  // Restore public-state games (bottle) seamlessly; for deck/secret games, restart or keep lobby safe
  let restoredGame = null;
  if (snapshot?.game?.type === 'bottle') {
    restoredGame = {
      type: 'bottle',
      level: snapshot.game.level || 'previa',
      phase: snapshot.game.phase === 'challenge' && snapshot.game.prompts ? 'challenge' : 'ready',
      seatIds: players.map((p) => p.id),
      spinnerId: snapshot.game.spinnerId || hostId,
      targetId: snapshot.game.targetId || null,
      spinId: Number(snapshot.game.spinId || 0),
      spinStartedAt: snapshot.game.spinStartedAt || null,
      rotationDeg: Number(snapshot.game.rotationDeg || 0),
      choice: snapshot.game.choice || null,
      prompts: snapshot.game.prompts || null,
      round: Number(snapshot.game.round || 1),
      skips: Number(snapshot.game.skips || 0),
      streak: Number(snapshot.game.streak || 0),
    };
  }

  const room = {
    code,
    version: Math.max(1, Number(snapshot?.version || 1)) + 1,
    hostId,
    players,
    reactions: [],
    game: restoredGame,
    createdAt: now,
    updatedAt: now,
  };

  const creds = getRedisCredentials();
  if (!creds) {
    const map = getMemoryMap();
    if (!map.has(code)) {
      map.set(code, {
        room: JSON.parse(JSON.stringify(room)),
        expiresAt: now + ROOM_TTL_MS,
      });
    }
    return { room: map.get(code).room, existed: false };
  }

  await redisCommand(creds, [
    'SET',
    roomKey(code),
    JSON.stringify(room),
    'EX',
    String(ROOM_TTL_SECONDS),
    'NX',
  ]);
  const latest = (await getRoom(code)) || room;
  return { room: latest, existed: false };
}

export async function mutateRoom(code, updater, now = Date.now()) {
  const normalized = String(code || '').trim().toUpperCase();
  if (!normalized) {
    return { room: null, error: 'Código de sala requerido.', status: 400 };
  }

  const creds = getRedisCredentials();

  for (let attempt = 0; attempt < MAX_CAS_RETRIES; attempt++) {
    const current = await getRoom(normalized);
    if (!current) {
      return { room: null, error: 'Sala no encontrada. Revisa el código.', status: 404 };
    }

    const expectedVersion = Number(current.version || 1);
    const draft = JSON.parse(JSON.stringify(current));
    const outcome = await updater(draft, now);

    if (outcome && outcome.error) {
      return { room: null, error: outcome.error, status: outcome.status || 400 };
    }
    if (outcome && outcome.changed === false) {
      return { room: current, changed: false };
    }

    const nextRoom = outcome?.room || draft;
    const serialized = JSON.stringify(nextRoom);

    if (!creds) {
      const map = getMemoryMap();
      const latestEntry = map.get(normalized);
      if (!latestEntry) {
        return { room: null, error: 'Sala no encontrada. Revisa el código.', status: 404 };
      }
      if (Number(latestEntry.room.version || 1) !== expectedVersion) {
        continue;
      }
      map.set(normalized, {
        room: JSON.parse(serialized),
        expiresAt: Date.now() + ROOM_TTL_MS,
      });
      return { room: nextRoom, changed: true };
    }

    const evalRes = await redisCommand(creds, [
      'EVAL',
      CAS_LUA_SCRIPT,
      '1',
      roomKey(normalized),
      String(expectedVersion),
      serialized,
      String(ROOM_TTL_SECONDS),
    ]);

    if (Array.isArray(evalRes) && Number(evalRes[0]) === 1) {
      return { room: nextRoom, changed: true };
    }
    if (Array.isArray(evalRes) && evalRes[1] === 'NOT_FOUND') {
      return { room: null, error: 'Sala no encontrada. Revisa el código.', status: 404 };
    }
    // Otherwise CONFLICT -> retry CAS loop
  }

  return {
    room: null,
    error: 'Demasiados cambios simultáneos en la sala. Intenta de nuevo.',
    status: 409,
  };
}
