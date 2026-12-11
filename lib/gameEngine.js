import { IMPOSTOR_CATEGORIES, CONFESSION_PROMPTS, PARTY_CARDS, BOTTLE_CHALLENGES } from './data.js';

export const HEARTBEAT_PERSIST_MS = 7000;
export const CONNECTED_WINDOW_MS = 20000;
export const REACTION_TTL_MS = 6000;
export const MAX_REACTIONS = 20;

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function randomCode() {
  let code = '';
  for (let i = 0; i < 4; i++) {
    code += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
  }
  return code;
}

export function randomId() {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
}

function shuffle(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function pickRandom(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function sanitizeName(name, fallback = 'Jugador') {
  const cleaned = typeof name === 'string' ? name.trim().slice(0, 18) : '';
  return cleaned || fallback;
}

export function isPlayerConnected(player, now = Date.now()) {
  if (!player || player.manuallyLeft) return false;
  return now - (player.lastSeenAt || 0) < CONNECTED_WINDOW_MS;
}

export function getActiveReactions(room, now = Date.now()) {
  const list = Array.isArray(room.reactions) ? room.reactions : [];
  return list.filter((r) => now - r.ts <= REACTION_TTL_MS).slice(-MAX_REACTIONS);
}

export function createRoom({ code, playerId, name, avatar, color }, now = Date.now()) {
  const pid = (typeof playerId === 'string' && playerId.trim()) || randomId();
  const host = {
    id: pid,
    name: sanitizeName(name, 'Host'),
    avatar: avatar || '⚡',
    color: color || '#ec4899',
    score: 0,
    streak: 0,
    lastSeenAt: now,
    connected: true,
    manuallyLeft: false,
  };

  return {
    code: (code || randomCode()).trim().toUpperCase(),
    version: 1,
    hostId: pid,
    players: [host],
    reactions: [],
    game: null,
    createdAt: now,
    updatedAt: now,
  };
}

export function joinRoom(room, { playerId, name, avatar, color }, now = Date.now()) {
  const incomingId = typeof playerId === 'string' && playerId.trim() ? playerId.trim() : null;
  let player = incomingId ? room.players.find((p) => p.id === incomingId) : null;

  if (player) {
    if (name) player.name = sanitizeName(name, player.name);
    if (avatar) player.avatar = avatar;
    if (color) player.color = color;
    player.lastSeenAt = now;
    player.connected = true;
    player.manuallyLeft = false;
  } else {
    player = {
      id: incomingId || randomId(),
      name: sanitizeName(name, 'Jugador'),
      avatar: avatar || '😎',
      color: color || '#8b5cf6',
      score: 0,
      streak: 0,
      lastSeenAt: now,
      connected: true,
      manuallyLeft: false,
    };
    room.players.push(player);
  }

  // Ensure host is valid and connected
  const currentHost = room.players.find((p) => p.id === room.hostId);
  if (!currentHost || !isPlayerConnected(currentHost, now)) {
    const nextHost = room.players.find((p) => isPlayerConnected(p, now));
    if (nextHost) {
      room.hostId = nextHost.id;
    }
  }

  room.version = (room.version || 1) + 1;
  room.updatedAt = now;
  return { room, player };
}

export function leaveRoom(room, playerId, now = Date.now()) {
  const idx = room.players.findIndex((p) => p.id === playerId);
  if (idx === -1) return { room, changed: false };

  if (!room.game) {
    room.players.splice(idx, 1);
  } else {
    room.players[idx].lastSeenAt = 0;
    room.players[idx].connected = false;
    room.players[idx].manuallyLeft = true;
  }

  if (room.hostId === playerId) {
    const nextHost =
      room.players.find((p) => isPlayerConnected(p, now)) || room.players[0] || null;
    if (nextHost) {
      room.hostId = nextHost.id;
    }
  }

  room.version = (room.version || 1) + 1;
  room.updatedAt = now;
  return { room, changed: true };
}

export function addReaction(room, { playerId, emoji }, now = Date.now()) {
  const player = room.players.find((p) => p.id === playerId);
  if (!player) {
    return { error: 'Jugador no encontrado en la sala.', status: 400 };
  }

  const recent = getActiveReactions(room, now);
  recent.push({
    id: randomId(),
    emoji: typeof emoji === 'string' && emoji.trim() ? emoji.trim().slice(0, 8) : '🔥',
    senderName: player.name,
    ts: now,
  });

  room.reactions = recent.slice(-MAX_REACTIONS);
  player.lastSeenAt = now;
  player.connected = true;
  player.manuallyLeft = false;
  room.version = (room.version || 1) + 1;
  room.updatedAt = now;
  return { room };
}

export function needsPresenceSync(room, playerId, now = Date.now()) {
  if (!room) return false;
  const player = playerId ? room.players.find((p) => p.id === playerId) : null;
  if (player && (now - (player.lastSeenAt || 0) > HEARTBEAT_PERSIST_MS || player.manuallyLeft)) {
    return true;
  }
  for (const p of room.players) {
    const nextConn = p.id === playerId ? true : isPlayerConnected(p, now);
    if (Boolean(p.connected) !== nextConn) {
      return true;
    }
  }
  const host = room.players.find((p) => p.id === room.hostId);
  const hostConn = host
    ? host.id === playerId
      ? true
      : isPlayerConnected(host, now)
    : false;
  if (!hostConn) {
    const firstConnected = room.players.find((p) =>
      p.id === playerId ? true : isPlayerConnected(p, now)
    );
    if (firstConnected && firstConnected.id !== room.hostId) {
      return true;
    }
  }
  return false;
}

export function refreshRoomPresence(room, playerId, now = Date.now()) {
  let changed = false;
  let shouldBumpVersion = false;

  for (const p of room.players) {
    if (p.id === playerId) {
      if (now - (p.lastSeenAt || 0) > HEARTBEAT_PERSIST_MS || p.manuallyLeft) {
        p.lastSeenAt = now;
        p.manuallyLeft = false;
        changed = true;
      }
    }
    const nextConn = isPlayerConnected(p, now);
    if (Boolean(p.connected) !== nextConn) {
      p.connected = nextConn;
      changed = true;
      shouldBumpVersion = true;
    }
  }

  const host = room.players.find((p) => p.id === room.hostId);
  if (!host || !host.connected) {
    const firstConnected = room.players.find((p) => p.connected);
    if (firstConnected && firstConnected.id !== room.hostId) {
      room.hostId = firstConnected.id;
      changed = true;
      shouldBumpVersion = true;
    }
  }

  if (shouldBumpVersion) {
    room.version = (room.version || 1) + 1;
  }
  if (changed) {
    room.updatedAt = now;
  }
  return { room, changed, versionBumped: shouldBumpVersion };
}

function getConnectedPlayers(room, now = Date.now()) {
  return room.players.filter((p) => isPlayerConnected(p, now));
}

function startImpostorGame(room, options = {}, now = Date.now()) {
  const categoryKey = options.category || 'all';
  const showHint = options.showHint !== false;
  const rawTimer = Number(options.timerSeconds || 0);
  const timerSeconds = Number.isFinite(rawTimer) && rawTimer > 0 ? Math.min(300, Math.round(rawTimer)) : 0;

  const connected = getConnectedPlayers(room, now);
  const pool = connected.length >= 3 ? connected : room.players;

  let chosenKey = categoryKey;
  let chosenCategory;
  if (categoryKey === 'all' || !IMPOSTOR_CATEGORIES[categoryKey]) {
    const keys = Object.keys(IMPOSTOR_CATEGORIES);
    chosenKey = pickRandom(keys);
    chosenCategory = IMPOSTOR_CATEGORIES[chosenKey];
  } else {
    chosenCategory = IMPOSTOR_CATEGORIES[categoryKey];
  }

  const chosenWord = pickRandom(chosenCategory.words);
  const impostorCount = options.impostorCount === 2 && pool.length >= 5 ? 2 : 1;
  const participantIds = pool.map((p) => p.id);
  const shuffledIds = shuffle(participantIds);
  const impostorIds = shuffledIds.slice(0, impostorCount);
  const starterPlayerId = pickRandom(pool)?.id || room.hostId;

  room.game = {
    type: 'impostor',
    phase: 'reveal',
    categoryKey: categoryKey === 'all' ? 'all' : chosenKey,
    categoryLabel: chosenCategory.label,
    word: chosenWord.word,
    hint: chosenWord.hint,
    showHint,
    timerSeconds,
    discussEndsAt: null,
    starterPlayerId,
    impostorCount,
    participantIds,
    impostorIds,
    votes: {},
    results: null,
    round: (room.game?.type === 'impostor' ? room.game.round : 0) + 1,
  };
}

function finalizeImpostorVotes(room) {
  const g = room.game;
  if (!g || g.type !== 'impostor') return;

  const tally = {};
  for (const targetId of Object.values(g.votes)) {
    tally[targetId] = (tally[targetId] || 0) + 1;
  }

  let maxVotes = 0;
  for (const count of Object.values(tally)) {
    if (count > maxVotes) maxVotes = count;
  }

  const eliminatedIds = Object.keys(tally).filter((id) => tally[id] === maxVotes && maxVotes > 0);
  const isTie = eliminatedIds.length > 1;
  const caught = !isTie && eliminatedIds.length === 1 && g.impostorIds.includes(eliminatedIds[0]);

  const pointsAwarded = {};
  const participantSet = new Set(
    Array.isArray(g.participantIds) ? g.participantIds : room.players.map((p) => p.id)
  );

  for (const player of room.players) {
    if (!participantSet.has(player.id)) continue;
    let delta = 0;
    if (g.impostorIds.includes(player.id)) {
      if (!caught) delta += 2;
    } else {
      const votedFor = g.votes[player.id];
      if (votedFor && g.impostorIds.includes(votedFor)) {
        delta += 1;
      }
      if (caught) delta += 1;
    }
    if (delta > 0) {
      player.score = (player.score || 0) + delta;
    }
    pointsAwarded[player.id] = delta;
  }

  g.phase = 'results';
  g.discussEndsAt = null;
  g.results = {
    word: g.word,
    hint: g.hint,
    impostorIds: g.impostorIds,
    votesByTarget: tally,
    votesDetail: { ...g.votes },
    eliminatedIds,
    isTie,
    caught,
    pointsAwarded,
  };
}

function startConfessionsGame(room, options = {}) {
  const level = CONFESSION_PROMPTS[options.level] ? options.level : 'previa';
  const custom =
    typeof options.customPrompt === 'string' ? options.customPrompt.trim().slice(0, 180) : '';
  const prompt = custom || pickRandom(CONFESSION_PROMPTS[level]);

  room.game = {
    type: 'confessions',
    phase: 'write',
    level,
    prompt,
    isCustomPrompt: Boolean(custom),
    submissions: {},
    items: [],
    currentIndex: 0,
  };
}

function scoreAndRevealConfession(room, item) {
  const g = room.game;
  if (!g || g.type !== 'confessions' || !item) return;

  const otherVoters = Object.entries(item.votes).filter(
    ([voterId]) => voterId !== item.authorId
  );

  let correctCount = 0;
  for (const [voterId, guessedId] of otherVoters) {
    if (guessedId === item.authorId) {
      correctCount += 1;
      const voter = room.players.find((p) => p.id === voterId);
      if (voter) voter.score = (voter.score || 0) + 1;
    }
  }

  // +1 bluffer bonus to author iff otherVoters.length > 0 and < 50% of otherVoters guessed correctly
  const blufferBonus = otherVoters.length > 0 && correctCount * 2 < otherVoters.length;
  if (blufferBonus) {
    const author = room.players.find((p) => p.id === item.authorId);
    if (author) author.score = (author.score || 0) + 1;
  }

  item.blufferBonus = blufferBonus;
  g.phase = 'reveal_one';
}

function startCardsGame(room, options = {}, now = Date.now()) {
  const levelKey = options.level === 'all' ? 'all' : PARTY_CARDS[options.level] ? options.level : 'previa';
  const sourceCards =
    levelKey === 'all'
      ? Object.values(PARTY_CARDS).flat()
      : PARTY_CARDS[levelKey];
  const rawDeck = shuffle(sourceCards);

  const connected = getConnectedPlayers(room, now);
  const players = connected.length > 0 ? connected : room.players;

  const deck = rawDeck.map((card, idx) => {
    const p1 = players[idx % players.length]?.name || 'Alguien';
    const otherPool = players.filter((p) => p.name !== p1);
    const p2 = (otherPool.length ? pickRandom(otherPool) : players[0])?.name || 'otro jugador';
    return {
      id: `${levelKey}-${idx}`,
      type: card.type,
      text: card.text.replaceAll('{p1}', p1).replaceAll('{p2}', p2),
    };
  });

  room.game = {
    type: 'cards',
    level: levelKey,
    deck,
    cardIndex: 0,
    activePlayerId: players[0]?.id || room.players[0]?.id || null,
    skips: 0,
    streak: 0,
  };
}

function getBottlePool(levelKey) {
  if (levelKey === 'all' || !BOTTLE_CHALLENGES[levelKey]) {
    const allLevels = Object.values(BOTTLE_CHALLENGES);
    return {
      truths: allLevels.flatMap((l) => l.truths),
      dares: allLevels.flatMap((l) => l.dares),
      prendas: allLevels.flatMap((l) => l.prendas),
    };
  }
  return BOTTLE_CHALLENGES[levelKey];
}

function startBottleGame(room, options = {}, now = Date.now()) {
  const levelKey =
    options.level === 'all'
      ? 'all'
      : BOTTLE_CHALLENGES[options.level]
      ? options.level
      : 'previa';
  const connected = getConnectedPlayers(room, now);
  const active = connected.length > 0 ? connected : room.players;
  const seatIds = active.map((p) => p.id);

  room.game = {
    type: 'bottle',
    level: levelKey,
    phase: 'ready',
    seatIds,
    spinnerId: seatIds[0] || room.hostId,
    targetId: null,
    spinId: 0,
    spinStartedAt: null,
    rotationDeg: 0,
    choice: null,
    prompts: null,
    round: 1,
    skips: 0,
    streak: 0,
  };
}

export function executeAction(room, { playerId, type, payload = {} }, now = Date.now()) {
  const actor = room.players.find((p) => p.id === playerId);
  if (!actor) {
    return { error: 'Jugador no encontrado en la sala.', status: 400 };
  }

  // Refresh actor heartbeat on action
  actor.lastSeenAt = now;
  actor.connected = true;
  actor.manuallyLeft = false;

  const isHost = room.hostId === playerId;

  if (type === 'return_lobby') {
    if (!isHost) return { error: 'Solo el anfitrión puede volver al lobby.', status: 403 };
    room.game = null;
    room.version = (room.version || 1) + 1;
    room.updatedAt = now;
    return { room };
  }

  if (type === 'reset_scores') {
    if (!isHost) return { error: 'Solo el anfitrión puede reiniciar puntos.', status: 403 };
    for (const p of room.players) {
      p.score = 0;
      p.streak = 0;
    }
    room.version = (room.version || 1) + 1;
    room.updatedAt = now;
    return { room };
  }

  if (type === 'start_game') {
    if (!isHost) return { error: 'Solo el anfitrión puede iniciar la partida.', status: 403 };
    const { gameType, options = {} } = payload;
    if (gameType === 'impostor') {
      startImpostorGame(room, options, now);
    } else if (gameType === 'confessions') {
      startConfessionsGame(room, options);
    } else if (gameType === 'cards') {
      startCardsGame(room, options, now);
    } else if (gameType === 'bottle') {
      startBottleGame(room, options, now);
    } else {
      return { error: 'Juego no válido.', status: 400 };
    }
    room.version = (room.version || 1) + 1;
    room.updatedAt = now;
    return { room };
  }

  // Impostor actions
  if (room.game?.type === 'impostor') {
    const g = room.game;

    if (type === 'impostor_phase') {
      if (!isHost) return { error: 'Solo el anfitrión puede cambiar la fase.', status: 403 };
      if (payload.phase === 'discuss') {
        g.phase = 'discuss';
        g.discussEndsAt = g.timerSeconds > 0 ? now + g.timerSeconds * 1000 : null;
      } else if (payload.phase === 'vote') {
        g.phase = 'vote';
        g.discussEndsAt = null;
      } else if (payload.phase === 'results') {
        finalizeImpostorVotes(room);
      } else {
        return { error: 'Fase de Impostor no válida.', status: 400 };
      }
      room.version = (room.version || 1) + 1;
      room.updatedAt = now;
      return { room };
    }

    if (type === 'impostor_vote') {
      if (g.phase !== 'vote') {
        return { error: 'La votación no está abierta.', status: 400 };
      }
      const participantSet = new Set(
        Array.isArray(g.participantIds) ? g.participantIds : room.players.map((p) => p.id)
      );
      if (!participantSet.has(playerId)) {
        return { error: 'Entraste a mitad de ronda como espectador.', status: 400 };
      }
      if (!payload.targetId || !room.players.some((p) => p.id === payload.targetId)) {
        return { error: 'Jugador votado no válido.', status: 400 };
      }

      g.votes[playerId] = payload.targetId;
      const eligibleVoters = room.players.filter(
        (p) => isPlayerConnected(p, now) && participantSet.has(p.id)
      );
      if (eligibleVoters.length > 0 && eligibleVoters.every((p) => Boolean(g.votes[p.id]))) {
        finalizeImpostorVotes(room);
      }

      room.version = (room.version || 1) + 1;
      room.updatedAt = now;
      return { room };
    }

    if (type === 'impostor_next_round') {
      if (!isHost) return { error: 'Solo el anfitrión puede iniciar la siguiente ronda.', status: 403 };
      startImpostorGame(
        room,
        {
          category: g.categoryKey,
          showHint: g.showHint,
          impostorCount: g.impostorCount,
          timerSeconds: g.timerSeconds,
        },
        now
      );
      room.version = (room.version || 1) + 1;
      room.updatedAt = now;
      return { room };
    }

    return { error: 'Acción no válida para El Impostor.', status: 400 };
  }

  // Confessions actions
  if (room.game?.type === 'confessions') {
    const g = room.game;

    if (type === 'confession_submit') {
      if (g.phase !== 'write') {
        return { error: 'La fase de escritura ya cerró.', status: 400 };
      }
      const text = typeof payload.text === 'string' ? payload.text.trim().slice(0, 180) : '';
      if (!text) {
        return { error: 'Escribe una confesión antes de enviar.', status: 400 };
      }

      g.submissions[playerId] = text;
      const connectedPlayers = getConnectedPlayers(room, now);
      if (
        connectedPlayers.length > 0 &&
        connectedPlayers.every((p) => Boolean(g.submissions[p.id]))
      ) {
        g.items = shuffle(
          Object.entries(g.submissions).map(([authorId, content]) => ({
            id: randomId(),
            authorId,
            text: content,
            votes: {},
            blufferBonus: false,
          }))
        );
        g.phase = 'guess';
        g.currentIndex = 0;
      }

      room.version = (room.version || 1) + 1;
      room.updatedAt = now;
      return { room };
    }

    if (type === 'confession_force_guess') {
      if (!isHost) return { error: 'Solo el anfitrión puede avanzar.', status: 403 };
      if (g.phase !== 'write') return { error: 'No estás en fase de escritura.', status: 400 };
      const entries = Object.entries(g.submissions);
      if (entries.length === 0) {
        return { error: 'Se necesita al menos 1 confesión enviada.', status: 400 };
      }

      g.items = shuffle(
        entries.map(([authorId, content]) => ({
          id: randomId(),
          authorId,
          text: content,
          votes: {},
          blufferBonus: false,
        }))
      );
      g.phase = 'guess';
      g.currentIndex = 0;
      room.version = (room.version || 1) + 1;
      room.updatedAt = now;
      return { room };
    }

    if (type === 'confession_vote') {
      if (g.phase !== 'guess') {
        return { error: 'La votación no está abierta.', status: 400 };
      }
      const item = g.items[g.currentIndex];
      if (!item || !payload.targetId || !room.players.some((p) => p.id === payload.targetId)) {
        return { error: 'Voto no válido.', status: 400 };
      }

      item.votes[playerId] = payload.targetId;
      const connectedPlayers = getConnectedPlayers(room, now);
      if (connectedPlayers.length > 0 && connectedPlayers.every((p) => Boolean(item.votes[p.id]))) {
        scoreAndRevealConfession(room, item);
      }

      room.version = (room.version || 1) + 1;
      room.updatedAt = now;
      return { room };
    }

    if (type === 'confession_reveal') {
      if (!isHost) return { error: 'Solo el anfitrión puede revelar.', status: 403 };
      if (g.phase !== 'guess') return { error: 'Ya se reveló esta confesión.', status: 400 };
      const item = g.items[g.currentIndex];
      if (!item) return { error: 'Confesión no encontrada.', status: 400 };
      scoreAndRevealConfession(room, item);
      room.version = (room.version || 1) + 1;
      room.updatedAt = now;
      return { room };
    }

    if (type === 'confession_next') {
      if (!isHost) return { error: 'Solo el anfitrión puede pasar de confesión.', status: 403 };
      if (g.currentIndex + 1 < g.items.length) {
        g.currentIndex += 1;
        g.phase = 'guess';
      } else {
        startConfessionsGame(room, { level: g.level });
      }
      room.version = (room.version || 1) + 1;
      room.updatedAt = now;
      return { room };
    }

    return { error: 'Acción no válida para ¿Quién lo dijo?.', status: 400 };
  }

  // Cards actions
  if (room.game?.type === 'cards') {
    const g = room.game;
    if (type === 'cards_next') {
      const isCurrent = playerId === g.activePlayerId;
      if (!isHost && !isCurrent) {
        return { error: 'Solo el turno actual o el anfitrión puede avanzar.', status: 403 };
      }

      const activePlayer =
        room.players.find((p) => p.id === g.activePlayerId) || actor;

      if (payload.skipped) {
        g.skips = (g.skips || 0) + 1;
        g.streak = 0;
        if (activePlayer) activePlayer.streak = 0;
      } else {
        g.streak = (g.streak || 0) + 1;
        if (activePlayer) {
          activePlayer.score = (activePlayer.score || 0) + 1;
          activePlayer.streak = (activePlayer.streak || 0) + 1;
        }
      }

      g.cardIndex = (g.cardIndex + 1) % g.deck.length;

      const connectedPlayers = getConnectedPlayers(room, now);
      const turnPool = connectedPlayers.length > 0 ? connectedPlayers : room.players;
      const currIdx = turnPool.findIndex((p) => p.id === g.activePlayerId);
      const nextIdx = currIdx >= 0 ? (currIdx + 1) % turnPool.length : 0;
      g.activePlayerId = turnPool[nextIdx]?.id || room.players[0]?.id || null;

      room.version = (room.version || 1) + 1;
      room.updatedAt = now;
      return { room };
    }

    return { error: 'Acción no válida para Cartas de Fiesta.', status: 400 };
  }

  // Bottle actions
  if (room.game?.type === 'bottle') {
    const g = room.game;

    if (type === 'bottle_spin') {
      const isSpinner = playerId === g.spinnerId;
      if (!isHost && !isSpinner) {
        return { error: 'Solo quien tiene el turno o el anfitrión puede girar la botella.', status: 403 };
      }

      const connected = getConnectedPlayers(room, now);
      const activePlayers = connected.length > 0 ? connected : room.players;
      const seatIds = activePlayers.map((p) => p.id);
      g.seatIds = seatIds;

      if (!seatIds.includes(g.spinnerId)) {
        g.spinnerId = seatIds[0] || room.hostId;
      }

      const candidates =
        seatIds.length > 1 ? seatIds.filter((id) => id !== g.spinnerId) : seatIds;
      const targetId = pickRandom(candidates) || seatIds[0];
      const targetIdx = Math.max(0, seatIds.indexOf(targetId));
      const targetAngle = (360 / Math.max(1, seatIds.length)) * targetIdx;

      const prevDeg = Number(g.rotationDeg || 0);
      const currentMod = ((prevDeg % 360) + 360) % 360;
      const delta = (targetAngle - currentMod + 360) % 360;
      const extraTurns = (5 + Math.floor(Math.random() * 3)) * 360;

      const spinnerName =
        room.players.find((p) => p.id === g.spinnerId)?.name || 'Anfitrión';
      const targetName =
        room.players.find((p) => p.id === targetId)?.name || 'Jugador';
      const pool = getBottlePool(g.level);

      const formatPrompt = (tpl) =>
        tpl.replaceAll('{spinner}', spinnerName).replaceAll('{target}', targetName);

      g.targetId = targetId;
      g.rotationDeg = Math.round((prevDeg + extraTurns + delta) * 100) / 100;
      g.spinId = (g.spinId || 0) + 1;
      g.spinStartedAt = now;
      g.phase = 'challenge';
      g.choice = null;
      g.prompts = {
        verdad: formatPrompt(pickRandom(pool.truths)),
        reto: formatPrompt(pickRandom(pool.dares)),
        prenda: formatPrompt(pickRandom(pool.prendas)),
      };

      room.version = (room.version || 1) + 1;
      room.updatedAt = now;
      return { room };
    }

    if (type === 'bottle_choose') {
      if (g.phase !== 'challenge') {
        return { error: 'Gira la botella primero.', status: 400 };
      }
      const canChoose = isHost || playerId === g.targetId || playerId === g.spinnerId;
      if (!canChoose) {
        return { error: 'Solo la persona señalada o el anfitrión puede elegir.', status: 403 };
      }
      const choice = payload.choice;
      if (!['verdad', 'reto', 'prenda'].includes(choice)) {
        return { error: 'Opción no válida.', status: 400 };
      }
      g.choice = choice;
      room.version = (room.version || 1) + 1;
      room.updatedAt = now;
      return { room };
    }

    if (type === 'bottle_next') {
      if (g.phase !== 'challenge') {
        return { error: 'No hay reto activo.', status: 400 };
      }
      const canFinish = isHost || playerId === g.targetId || playerId === g.spinnerId;
      if (!canFinish) {
        return { error: 'Solo el jugador en turno o el anfitrión puede continuar.', status: 403 };
      }

      const targetPlayer = room.players.find((p) => p.id === g.targetId);
      const skipped = Boolean(payload.skipped) || g.choice === 'prenda';

      if (skipped) {
        g.skips = (g.skips || 0) + 1;
        g.streak = 0;
        if (targetPlayer) targetPlayer.streak = 0;
      } else {
        g.streak = (g.streak || 0) + 1;
        if (targetPlayer) {
          targetPlayer.score = (targetPlayer.score || 0) + 1;
          targetPlayer.streak = (targetPlayer.streak || 0) + 1;
        }
      }

      const connected = getConnectedPlayers(room, now);
      const activeIds = (connected.length > 0 ? connected : room.players).map((p) => p.id);
      g.seatIds = activeIds;
      g.spinnerId = activeIds.includes(g.targetId)
        ? g.targetId
        : activeIds[0] || room.hostId;
      g.targetId = null;
      g.choice = null;
      g.prompts = null;
      g.phase = 'ready';
      g.round = (g.round || 1) + 1;

      room.version = (room.version || 1) + 1;
      room.updatedAt = now;
      return { room };
    }

    return { error: 'Acción no válida para La Botella.', status: 400 };
  }

  return { error: 'No hay partida activa para esta acción.', status: 400 };
}

export function getPlayerView(room, playerId, now = Date.now()) {
  const basePlayers = room.players.map((p) => ({
    id: p.id,
    name: p.name,
    avatar: p.avatar,
    color: p.color,
    score: p.score || 0,
    streak: p.streak || 0,
    connected: isPlayerConnected(p, now),
    isHost: p.id === room.hostId,
  }));

  let gameView = null;
  const g = room.game;

  if (g) {
    if (g.type === 'impostor') {
      const participantSet = new Set(
        Array.isArray(g.participantIds) ? g.participantIds : room.players.map((p) => p.id)
      );
      const isParticipant = participantSet.has(playerId);
      const isImpostor = isParticipant && g.impostorIds.includes(playerId);
      const showSecret =
        isParticipant &&
        (g.phase === 'reveal' || g.phase === 'discuss' || g.phase === 'vote');

      gameView = {
        type: 'impostor',
        phase: g.phase,
        categoryKey: g.categoryKey,
        categoryLabel: g.categoryLabel,
        round: g.round,
        timerSeconds: g.timerSeconds || 0,
        discussEndsAt: g.discussEndsAt || null,
        starterPlayerId: g.starterPlayerId || null,
        participantIds: Array.from(participantSet),
        votedPlayerIds: Object.keys(g.votes || {}),
        myVote: g.votes?.[playerId] || null,
        myRole: showSecret
          ? {
              isImpostor,
              word: isImpostor ? null : g.word,
              hint: isImpostor && g.showHint ? g.hint : null,
            }
          : null,
        results:
          g.phase === 'results' && g.results
            ? {
                word: g.results.word,
                hint: g.results.hint,
                impostorIds: g.results.impostorIds,
                votesByTarget: g.results.votesByTarget,
                votesDetail: g.results.votesDetail,
                eliminatedIds: g.results.eliminatedIds,
                isTie: Boolean(g.results.isTie),
                caught: g.results.caught,
                pointsAwarded: g.results.pointsAwarded,
              }
            : null,
      };
    } else if (g.type === 'confessions') {
      const currentItem = g.items[g.currentIndex] || null;
      const isRevealOne = g.phase === 'reveal_one';
      gameView = {
        type: 'confessions',
        phase: g.phase,
        level: g.level,
        prompt: g.prompt,
        isCustomPrompt: Boolean(g.isCustomPrompt),
        submittedIds: Object.keys(g.submissions || {}),
        hasSubmitted: Boolean(g.submissions?.[playerId]),
        currentIndex: g.currentIndex,
        totalItems: g.items.length,
        currentItem: currentItem
          ? {
              id: currentItem.id,
              text: currentItem.text,
              authorId: isRevealOne ? currentItem.authorId : null,
              votes: isRevealOne ? currentItem.votes : undefined,
              blufferBonus: isRevealOne ? Boolean(currentItem.blufferBonus) : false,
              votedIds: Object.keys(currentItem.votes || {}),
              myVote: currentItem.votes?.[playerId] || null,
            }
          : null,
      };
    } else if (g.type === 'cards') {
      gameView = {
        type: 'cards',
        level: g.level,
        cardIndex: g.cardIndex,
        totalCards: g.deck.length,
        currentCard: g.deck[g.cardIndex] || null,
        activePlayerId: g.activePlayerId,
        skips: g.skips || 0,
        streak: g.streak || 0,
      };
    } else if (g.type === 'bottle') {
      gameView = {
        type: 'bottle',
        level: g.level,
        phase: g.phase,
        seatIds: Array.isArray(g.seatIds) ? g.seatIds : room.players.map((p) => p.id),
        spinnerId: g.spinnerId,
        targetId: g.targetId,
        spinId: g.spinId || 0,
        spinStartedAt: g.spinStartedAt || null,
        rotationDeg: g.rotationDeg || 0,
        choice: g.choice || null,
        prompts: g.prompts || null,
        round: g.round || 1,
        skips: g.skips || 0,
        streak: g.streak || 0,
      };
    }
  }

  return {
    code: room.code,
    version: room.version || 1,
    hostId: room.hostId,
    meId: playerId,
    players: basePlayers,
    game: gameView,
  };
}
