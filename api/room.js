import { getQuery, readJsonBody, sendJson } from './_utils.js';
import {
  addReaction,
  executeAction,
  getActiveReactions,
  getPlayerView,
  joinRoom,
  leaveRoom,
  needsPresenceSync,
  refreshRoomPresence,
} from '../lib/gameEngine.js';
import {
  createRoomInStore,
  getRoom,
  mutateRoom,
  rehydrateRoomInStore,
} from '../lib/roomStore.js';

export default async function handler(req, res) {
  try {
    const now = Date.now();

    if (req.method === 'GET') {
      const query = getQuery(req);
      const code = String(query.code || '').trim().toUpperCase();
      const playerId = String(query.playerId || '').trim();
      const v = query.v;

      if (!code) {
        return sendJson(res, 400, { error: 'Código de sala requerido.' });
      }

      let room = await getRoom(code);
      if (!room) {
        return sendJson(res, 404, { error: 'Sala no encontrada. Revisa el código.' });
      }

      if (needsPresenceSync(room, playerId, now)) {
        const updated = await mutateRoom(
          code,
          (draft, t) => refreshRoomPresence(draft, playerId, t),
          now
        );
        if (updated.error) {
          return sendJson(res, updated.status || 404, { error: updated.error });
        }
        room = updated.room;
      }

      const clientVersion = v !== undefined && v !== '' ? Number(v) : NaN;
      if (Number.isFinite(clientVersion) && clientVersion === room.version) {
        return sendJson(res, 200, {
          unchanged: true,
          version: room.version,
          serverNow: now,
        });
      }

      return sendJson(res, 200, {
        unchanged: false,
        room: getPlayerView(room, playerId, now),
        reactions: getActiveReactions(room, now),
        serverNow: now,
      });
    }

    if (req.method === 'POST') {
      const body = await readJsonBody(req);
      const op = body?.op;

      if (op === 'create') {
        const room = await createRoomInStore(
          {
            playerId: body.playerId,
            name: body.name,
            avatar: body.avatar,
            color: body.color,
          },
          now
        );
        return sendJson(res, 200, {
          room: getPlayerView(room, room.hostId, now),
          serverNow: now,
        });
      }

      if (op === 'join') {
        const code = String(body.code || '').trim().toUpperCase();
        if (!code) {
          return sendJson(res, 400, { error: 'Ingresa el código de la sala.' });
        }
        let resolvedPlayerId = body.playerId;
        const result = await mutateRoom(
          code,
          (draft, t) => {
            const joined = joinRoom(
              draft,
              {
                playerId: body.playerId,
                name: body.name,
                avatar: body.avatar,
                color: body.color,
              },
              t
            );
            resolvedPlayerId = joined.player.id;
            return { room: joined.room };
          },
          now
        );
        if (result.error) {
          return sendJson(res, result.status || 400, { error: result.error });
        }
        return sendJson(res, 200, {
          room: getPlayerView(result.room, resolvedPlayerId, now),
          serverNow: now,
        });
      }

      if (op === 'rehydrate') {
        const playerId = String(body.playerId || '').trim();
        if (!playerId || !body.snapshot?.code) {
          return sendJson(res, 400, { error: 'Datos insuficientes para restaurar la sala.' });
        }
        const { room: baseRoom, existed } = await rehydrateRoomInStore(
          body.snapshot,
          {
            playerId,
            name: body.name,
            avatar: body.avatar,
            color: body.color,
          },
          now
        );
        let finalRoom = baseRoom;
        if (existed) {
          const joined = await mutateRoom(
            baseRoom.code,
            (draft, t) => ({
              room: joinRoom(
                draft,
                {
                  playerId,
                  name: body.name,
                  avatar: body.avatar,
                  color: body.color,
                },
                t
              ).room,
            }),
            now
          );
          if (!joined.error && joined.room) {
            finalRoom = joined.room;
          }
        } else if (body.snapshot?.game?.type === 'cards' && finalRoom.hostId === playerId) {
          // Automatically re-deal active cards deck at same level so active game doesn't drop
          const started = await mutateRoom(
            finalRoom.code,
            (draft, t) =>
              executeAction(
                draft,
                {
                  playerId,
                  type: 'start_game',
                  payload: {
                    gameType: 'cards',
                    options: { level: body.snapshot.game.level || 'all' },
                  },
                },
                t
              ),
            now
          );
          if (!started.error && started.room) {
            finalRoom = started.room;
          }
        }
        return sendJson(res, 200, {
          room: getPlayerView(finalRoom, playerId, now),
          serverNow: now,
        });
      }

      if (op === 'leave') {
        const code = String(body.code || '').trim().toUpperCase();
        const playerId = String(body.playerId || '').trim();
        if (!code || !playerId) {
          return sendJson(res, 400, { error: 'Código y playerId requeridos.' });
        }
        const result = await mutateRoom(
          code,
          (draft, t) => leaveRoom(draft, playerId, t),
          now
        );
        if (result.error && result.status !== 404) {
          return sendJson(res, result.status || 400, { error: result.error });
        }
        return sendJson(res, 200, { ok: true });
      }

      if (op === 'react') {
        const code = String(body.code || '').trim().toUpperCase();
        const playerId = String(body.playerId || '').trim();
        if (!code || !playerId) {
          return sendJson(res, 400, { error: 'Código y playerId requeridos.' });
        }
        const result = await mutateRoom(
          code,
          (draft, t) => addReaction(draft, { playerId, emoji: body.emoji }, t),
          now
        );
        if (result.error) {
          return sendJson(res, result.status || 400, { error: result.error });
        }
        return sendJson(res, 200, { ok: true, version: result.room.version });
      }

      if (op === 'action') {
        const code = String(body.code || '').trim().toUpperCase();
        const playerId = String(body.playerId || '').trim();
        const type = body.type;
        if (!code || !playerId || !type) {
          return sendJson(res, 400, { error: 'Faltan parámetros de acción.' });
        }
        const result = await mutateRoom(
          code,
          (draft, t) =>
            executeAction(draft, { playerId, type, payload: body.payload || {} }, t),
          now
        );
        if (result.error) {
          return sendJson(res, result.status || 400, { error: result.error });
        }
        return sendJson(res, 200, {
          room: getPlayerView(result.room, playerId, now),
          serverNow: now,
        });
      }

      return sendJson(res, 400, { error: 'Operación no soportada.' });
    }

    return sendJson(res, 405, { error: 'Método no permitido.' });
  } catch (err) {
    const status = err?.status || 500;
    return sendJson(res, status, {
      error: err?.message || 'Error interno en /api/room',
    });
  }
}
