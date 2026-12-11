const ACTIVE_POLL_MS = 650;
const HIDDEN_POLL_MS = 3000;
const MAX_SEEN_REACTIONS = 100;

let clockOffsetMs = 0;

function updateClockOffset(serverNow) {
  if (typeof serverNow === 'number' && Number.isFinite(serverNow)) {
    clockOffsetMs = serverNow - Date.now();
  }
}

export function getClockOffset() {
  return clockOffsetMs;
}

export function getServerNow() {
  return Date.now() + clockOffsetMs;
}

async function requestJson(url, options = {}) {
  const res = await fetch(url, {
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
    ...options,
  });

  let data = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }

  if (data?.serverNow) {
    updateClockOffset(data.serverNow);
  }

  if (!res.ok) {
    const err = new Error(data?.error || `Error de conexión (${res.status})`);
    err.status = res.status;
    err.data = data;
    throw err;
  }

  return data;
}

export async function checkHealth() {
  try {
    return await requestJson('/api/health', { method: 'GET' });
  } catch {
    return null;
  }
}

export async function createRoom({ playerId, name, avatar, color }) {
  return requestJson('/api/room', {
    method: 'POST',
    body: JSON.stringify({
      op: 'create',
      playerId,
      name,
      avatar,
      color,
    }),
  });
}

export async function joinRoom({ code, playerId, name, avatar, color }) {
  return requestJson('/api/room', {
    method: 'POST',
    body: JSON.stringify({
      op: 'join',
      code: String(code || '').trim().toUpperCase(),
      playerId,
      name,
      avatar,
      color,
    }),
  });
}

export async function rehydrateRoom({ snapshot, playerId, name, avatar, color }) {
  return requestJson('/api/room', {
    method: 'POST',
    body: JSON.stringify({
      op: 'rehydrate',
      snapshot,
      playerId,
      name,
      avatar,
      color,
    }),
  });
}

export async function leaveRoom({ code, playerId }) {
  return requestJson('/api/room', {
    method: 'POST',
    body: JSON.stringify({
      op: 'leave',
      code: String(code || '').trim().toUpperCase(),
      playerId,
    }),
  });
}

export async function sendReaction({ code, playerId, emoji }) {
  return requestJson('/api/room', {
    method: 'POST',
    body: JSON.stringify({
      op: 'react',
      code: String(code || '').trim().toUpperCase(),
      playerId,
      emoji,
    }),
  });
}

export async function sendGameAction({ code, playerId, type, payload = {} }) {
  return requestJson('/api/room', {
    method: 'POST',
    body: JSON.stringify({
      op: 'action',
      code: String(code || '').trim().toUpperCase(),
      playerId,
      type,
      payload,
    }),
  });
}

export async function pollRoom({ code, playerId, version }) {
  const params = new URLSearchParams({
    code: String(code || '').trim().toUpperCase(),
    playerId: String(playerId || ''),
  });
  if (typeof version === 'number' && Number.isFinite(version)) {
    params.set('v', String(version));
  }
  return requestJson(`/api/room?${params.toString()}`, {
    method: 'GET',
    cache: 'no-store',
  });
}

export function createRoomPoller({
  code,
  playerId,
  initialVersion = null,
  onRoom,
  onReactions,
  onError,
}) {
  let stopped = false;
  let timerId = null;
  let inFlight = false;
  let queuedImmediate = false;
  let lastVersion = initialVersion;
  const seenReactionIds = new Set();

  const rememberReaction = (id) => {
    if (!id || seenReactionIds.has(id)) return false;
    seenReactionIds.add(id);
    while (seenReactionIds.size > MAX_SEEN_REACTIONS) {
      const oldest = seenReactionIds.values().next().value;
      if (oldest === undefined) break;
      seenReactionIds.delete(oldest);
    }
    return true;
  };

  const getDelay = () => (typeof document !== 'undefined' && document.hidden ? HIDDEN_POLL_MS : ACTIVE_POLL_MS);

  const scheduleNext = () => {
    if (stopped) return;
    if (timerId) clearTimeout(timerId);
    timerId = setTimeout(runPoll, getDelay());
  };

  const runPoll = async () => {
    if (stopped) return;
    if (inFlight) {
      queuedImmediate = true;
      return;
    }

    inFlight = true;
    try {
      const data = await pollRoom({ code, playerId, version: lastVersion });
      if (stopped) return;

      if (data?.unchanged) {
        if (typeof data.version === 'number') {
          lastVersion = data.version;
        }
      } else if (data?.room) {
        lastVersion = data.room.version;
        onRoom?.(data.room);

        if (Array.isArray(data.reactions) && data.reactions.length > 0) {
          const fresh = data.reactions.filter((r) => rememberReaction(r.id));
          if (fresh.length > 0) {
            onReactions?.(fresh);
          }
        }
      }
    } catch (err) {
      if (!stopped) {
        onError?.(err);
      }
    } finally {
      inFlight = false;
      if (!stopped) {
        if (queuedImmediate) {
          queuedImmediate = false;
          runPoll();
        } else {
          scheduleNext();
        }
      }
    }
  };

  const handleVisibility = () => {
    if (stopped) return;
    if (!document.hidden) {
      if (timerId) clearTimeout(timerId);
      runPoll();
    } else {
      scheduleNext();
    }
  };

  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', handleVisibility);
  }

  scheduleNext();

  return {
    triggerNow() {
      if (stopped) return;
      if (timerId) clearTimeout(timerId);
      runPoll();
    },
    setVersion(v) {
      if (typeof v === 'number' && Number.isFinite(v)) {
        lastVersion = v;
      }
    },
    stop() {
      stopped = true;
      if (timerId) clearTimeout(timerId);
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', handleVisibility);
      }
    },
  };
}
