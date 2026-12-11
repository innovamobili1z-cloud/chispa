import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import confetti from 'canvas-confetti';
import {
  Eye,
  EyeOff,
  ShieldAlert,
  Sparkles,
  Vote,
  RotateCcw,
  Home,
  Clock,
  Mic,
  UserCheck,
  Crown,
} from 'lucide-react';
import { sound } from '../utils/sound';
import { getClockOffset } from '../lib/apiClient';

function formatSeconds(totalSec) {
  const sec = Math.max(0, Math.floor(totalSec));
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export default function ImpostorGame({ room, isHost, sendMsg, onRequestExit }) {
  const g = room.game;
  const [flipped, setFlipped] = useState(false);
  const [remainingSec, setRemainingSec] = useState(null);

  useEffect(() => {
    setFlipped(false);
  }, [g.round, g.phase]);

  useEffect(() => {
    if (g.phase === 'results') {
      if (g.results?.caught) {
        sound.win();
        confetti({
          particleCount: 80,
          spread: 70,
          origin: { y: 0.6 },
          colors: ['#f5dba3', '#e4c17a', '#34d399'],
        });
      } else {
        sound.alert();
      }
    }
  }, [g.phase, g.results?.caught]);

  useEffect(() => {
    if (g.phase !== 'discuss' || !g.discussEndsAt) {
      setRemainingSec(null);
      return;
    }

    const updateTimer = () => {
      const serverNow = Date.now() + getClockOffset();
      const secs = Math.max(0, Math.ceil((g.discussEndsAt - serverNow) / 1000));
      setRemainingSec(secs);
    };

    updateTimer();
    const id = setInterval(updateTimer, 250);
    return () => clearInterval(id);
  }, [g.phase, g.discussEndsAt]);

  const toggleCard = () => {
    sound.flip();
    setFlipped((f) => !f);
  };

  const participantSet = useMemo(
    () => new Set(Array.isArray(g.participantIds) ? g.participantIds : room.players.map((p) => p.id)),
    [g.participantIds, room.players]
  );
  const isParticipant = participantSet.has(room.meId);

  const eligiblePlayers = useMemo(
    () => room.players.filter((p) => participantSet.has(p.id)),
    [room.players, participantSet]
  );
  const eligibleConnectedCount = eligiblePlayers.filter((p) => p.connected).length || eligiblePlayers.length;
  const starterPlayer = room.players.find((p) => p.id === g.starterPlayerId);

  const maxScore = Math.max(0, ...room.players.map((p) => p.score || 0));

  return (
    <div className="space-y-3.5 pb-6">
      {/* Header Banner */}
      <div className="glass-panel overflow-hidden rounded-3xl">
        <div className="relative flex items-center justify-between gap-2.5 px-3.5 py-2.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <img
              src="/assets/game-impostor.png"
              alt="El Impostor"
              className="h-10 w-10 shrink-0 rounded-xl border border-amber-200/25 object-cover"
            />
            <div className="min-w-0">
              <span className="block truncate text-[10px] font-bold uppercase tracking-[0.12em] text-amber-200/80">
                Ronda {g.round} • {g.categoryLabel}
              </span>
              <h2 className="font-display text-base font-bold leading-tight text-white sm:text-lg">
                El Impostor
              </h2>
            </div>
          </div>

          <motion.button
            type="button"
            whileTap={{ scale: 0.95 }}
            onClick={() => {
              sound.pop();
              if (onRequestExit) onRequestExit();
              else if (isHost) sendMsg('return_lobby');
            }}
            className="flex min-h-[38px] shrink-0 items-center gap-1 rounded-xl border border-white/15 bg-white/[0.07] px-3 text-xs font-bold text-white/90 hover:bg-white/15"
          >
            <Home className="h-3.5 w-3.5" /> Salir
          </motion.button>
        </div>
      </div>

      {/* Starter & Debate Timer Bar */}
      {(g.phase === 'reveal' || g.phase === 'discuss') && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-200/12 bg-white/[0.03] px-3.5 py-2 text-xs">
          {starterPlayer ? (
            <div className="flex items-center gap-2 text-white/80">
              <Mic className="h-3.5 w-3.5 text-amber-300" />
              <span className="text-white/55">Empieza:</span>
              <span className="inline-flex items-center gap-1 rounded-full border border-amber-200/25 bg-amber-300/10 px-2.5 py-0.5 font-bold text-amber-100">
                {starterPlayer.avatar} {starterPlayer.name}
              </span>
            </div>
          ) : (
            <span className="text-white/60">Modo secreto</span>
          )}

          {g.phase === 'discuss' && remainingSec !== null && (
            <div
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-0.5 font-extrabold ${
                remainingSec === 0
                  ? 'bg-rose-500/25 text-rose-200 ring-1 ring-rose-400/50'
                  : remainingSec <= 15
                  ? 'animate-pulse bg-amber-500/25 text-amber-200 ring-1 ring-amber-300/50'
                  : 'bg-white/10 text-amber-100 ring-1 ring-amber-200/25'
              }`}
            >
              <Clock className="h-3.5 w-3.5" />
              {remainingSec === 0 ? '¡Tiempo!' : formatSeconds(remainingSec)}
            </div>
          )}
        </div>
      )}

      {/* Reveal / Discuss Phase — Semantic Button Card with Zero Pointer-Events Trap */}
      {(g.phase === 'reveal' || g.phase === 'discuss') && (
        <div className="space-y-3.5">
          {g.myRole ? (
            <>
              <p className="text-center text-xs text-white/65">
                {g.phase === 'reveal'
                  ? 'Toca el sobre secreto para ver tu rol y vuelve a tocar para ocultarlo.'
                  : 'Den una pista sutil por turnos. ¿Quién está fingiendo?'}
              </p>

              <div className="mx-auto max-w-sm">
                <button
                  type="button"
                  onClick={toggleCard}
                  data-testid="impostor-role-card"
                  className="group relative block w-full cursor-pointer rounded-[28px] text-left outline-none focus-visible:ring-2 focus-visible:ring-amber-300 touch-manipulation"
                >
                  <AnimatePresence mode="wait" initial={false}>
                    {!flipped ? (
                      <motion.div
                        key="card-closed"
                        initial={{ opacity: 0, rotateY: -75, scale: 0.97 }}
                        animate={{ opacity: 1, rotateY: 0, scale: 1 }}
                        exit={{ opacity: 0, rotateY: 75, scale: 0.97 }}
                        transition={{ duration: 0.22, ease: 'easeOut' }}
                        className="relative flex min-h-[230px] flex-col items-center justify-center rounded-[28px] border border-amber-200/25 bg-gradient-to-br from-[#1b1730] via-[#110f1f] to-[#1a1224] p-6 text-center shadow-[0_22px_50px_rgba(0,0,0,0.65)]"
                      >
                        <div className="pointer-events-none absolute inset-2.5 rounded-[20px] border border-amber-200/12" />
                        <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl border border-amber-200/25 bg-amber-300/10 text-amber-200 shadow-inner transition group-hover:scale-105">
                          <Eye className="h-7 w-7" />
                        </div>
                        <h3 className="font-display text-xl font-bold text-white">
                          Revelar identidad secreta
                        </h3>
                        <p className="mt-1.5 text-xs text-white/55">
                          Asegúrate de que nadie esté mirando tu pantalla
                        </p>
                        <span className="mt-4 inline-flex items-center gap-1.5 rounded-full border border-amber-200/25 bg-amber-300/10 px-3.5 py-1 text-[11px] font-bold text-amber-200">
                          Tocar para abrir
                        </span>
                      </motion.div>
                    ) : (
                      <motion.div
                        key="card-open"
                        initial={{ opacity: 0, rotateY: -75, scale: 0.97 }}
                        animate={{ opacity: 1, rotateY: 0, scale: 1 }}
                        exit={{ opacity: 0, rotateY: 75, scale: 0.97 }}
                        transition={{ duration: 0.22, ease: 'easeOut' }}
                        className={`relative flex min-h-[230px] flex-col items-center justify-center rounded-[28px] border p-5 text-center shadow-[0_22px_50px_rgba(0,0,0,0.7)] ${
                          g.myRole.isImpostor
                            ? 'border-rose-400/55 bg-gradient-to-br from-[#2a0f1c] via-[#170b14] to-[#110912]'
                            : 'border-amber-200/45 bg-gradient-to-br from-[#172033] via-[#101625] to-[#0c111d]'
                        }`}
                      >
                        <div className="pointer-events-none absolute inset-2.5 rounded-[20px] border border-white/10" />
                        <img
                          src={g.myRole.isImpostor ? '/assets/role-impostor.png' : '/assets/role-crew.png'}
                          alt={g.myRole.isImpostor ? 'Rol Impostor' : 'Rol Invitado'}
                          className="h-20 w-20 rounded-2xl border border-white/15 bg-black/35 object-contain p-1 shadow-lg"
                        />
                        {g.myRole.isImpostor ? (
                          <>
                            <span className="mt-2.5 inline-flex items-center gap-1 rounded-full border border-rose-300/35 bg-rose-500/20 px-3 py-0.5 text-[11px] font-extrabold tracking-wider text-rose-200">
                              <ShieldAlert className="h-3.5 w-3.5" /> ERES EL IMPOSTOR
                            </span>
                            <p className="mt-1.5 text-xs text-white/80">
                              Finge conocer la palabra y pasa desapercibido.
                            </p>
                            {g.myRole.hint && (
                              <div className="mt-2 rounded-xl border border-amber-200/25 bg-amber-400/10 px-3 py-1 text-xs text-amber-100">
                                Pista: <span className="font-bold">{g.myRole.hint}</span>
                              </div>
                            )}
                          </>
                        ) : (
                          <>
                            <span className="mt-2 text-[10px] font-bold uppercase tracking-[0.18em] text-amber-200/80">
                              Palabra secreta
                            </span>
                            <h3 className="font-display mt-0.5 text-2xl font-extrabold text-white sm:text-3xl">
                              {g.myRole.word}
                            </h3>
                            <p className="mt-1 text-xs text-white/65">
                              Da una pista elegante sin regalar la respuesta.
                            </p>
                          </>
                        )}
                        <span className="mt-2.5 inline-flex items-center gap-1 text-[11px] font-semibold text-white/50">
                          <EyeOff className="h-3 w-3" /> Tocar para ocultar
                        </span>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </button>
              </div>
            </>
          ) : (
            <div className="glass-panel rounded-3xl p-6 text-center">
              <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-300/10 text-amber-200">
                <UserCheck className="h-6 w-6" />
              </div>
              <span className="inline-block rounded-full bg-amber-300/15 px-3 py-0.5 text-[11px] font-bold text-amber-100">
                Espectador en esta ronda
              </span>
              <h3 className="mt-2 text-lg font-bold text-white">Ronda en progreso</h3>
              <p className="mt-1 text-xs text-white/65">
                Entrarás automáticamente en la siguiente partida.
              </p>
            </div>
          )}

          {isHost && (
            <div className="pt-1">
              {g.phase === 'reveal' ? (
                <motion.button
                  type="button"
                  data-testid="impostor-start-discuss-btn"
                  whileTap={{ scale: 0.97 }}
                  onClick={() => {
                    sound.pop();
                    sendMsg('impostor_phase', { phase: 'discuss' });
                  }}
                  className="btn-champagne min-h-[48px] w-full rounded-2xl py-3.5 text-sm font-extrabold touch-manipulation"
                >
                  Todos vieron su carta → Empezar debate
                </motion.button>
              ) : (
                <motion.button
                  type="button"
                  data-testid="impostor-open-vote-btn"
                  whileTap={{ scale: 0.97 }}
                  onClick={() => {
                    sound.reveal();
                    sendMsg('impostor_phase', { phase: 'vote' });
                  }}
                  className="btn-champagne flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl py-3.5 text-sm font-extrabold touch-manipulation"
                >
                  <Vote className="h-4 w-4" /> Abrir votación secreta
                </motion.button>
              )}
            </div>
          )}
        </div>
      )}

      {/* Vote Phase */}
      {g.phase === 'vote' && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="space-y-3.5"
        >
          <div className="glass-panel rounded-3xl p-4 text-center">
            <h3 className="font-display text-lg font-bold text-amber-100">
              ¿Quién es el Impostor?
            </h3>
            <p className="mt-1 text-xs text-white/65">
              Votos registrados: {g.votedPlayerIds.length} / {eligibleConnectedCount}
            </p>
          </div>

          {!isParticipant ? (
            <div className="glass-panel rounded-2xl p-4 text-center text-xs text-white/70">
              Eres espectador en esta ronda. Espera el veredicto del grupo.
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2.5">
              {eligiblePlayers.map((p) => {
                const selected = g.myVote === p.id;
                return (
                  <motion.button
                    key={p.id}
                    type="button"
                    whileTap={{ scale: 0.96 }}
                    onClick={() => {
                      sound.pop();
                      sendMsg('impostor_vote', { targetId: p.id });
                    }}
                    className={`flex min-h-[54px] items-center gap-2.5 rounded-2xl border p-3 text-left transition touch-manipulation ${
                      selected
                        ? 'border-amber-300 bg-amber-300/15 shadow-lg'
                        : 'border-white/10 bg-white/[0.04] hover:bg-white/10'
                    }`}
                  >
                    <span
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-xl"
                      style={{ backgroundColor: `${p.color}28` }}
                    >
                      {p.avatar}
                    </span>
                    <div className="min-w-0">
                      <div className="truncate text-sm font-bold text-white">{p.name}</div>
                      <div className="text-[11px] text-amber-200/75">
                        {selected ? 'Voto elegido ✓' : 'Elegir'}
                      </div>
                    </div>
                  </motion.button>
                );
              })}
            </div>
          )}

          {isHost && (
            <motion.button
              type="button"
              whileTap={{ scale: 0.97 }}
              onClick={() => sendMsg('impostor_phase', { phase: 'results' })}
              className="min-h-[46px] w-full rounded-2xl border border-amber-200/25 bg-white/[0.06] py-3 text-xs font-bold text-amber-100 hover:bg-white/10 touch-manipulation"
            >
              Cerrar votación y revelar veredicto
            </motion.button>
          )}
        </motion.div>
      )}

      {/* Results Phase */}
      {g.phase === 'results' && g.results && (
        <motion.div
          initial={{ opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          className="space-y-3"
        >
          <div
            className={`rounded-3xl border p-4 text-center shadow-2xl ${
              g.results.caught
                ? 'border-emerald-300/40 bg-gradient-to-br from-[#0e2620] to-[#0b121e]'
                : 'border-rose-300/40 bg-gradient-to-br from-[#29101c] to-[#130a14]'
            }`}
          >
            <div className="text-3xl leading-none">
              {g.results.caught ? '🥂' : g.results.isTie ? '⚖️' : '🎭'}
            </div>
            <h3 className="font-display mt-2 text-xl font-bold text-white">
              {g.results.caught
                ? '¡Atraparon al Impostor!'
                : g.results.isTie
                ? '¡Empate en la mesa!'
                : '¡El Impostor engañó a todos!'}
            </h3>
            <p className="mt-1 text-xs text-white/80">
              Palabra secreta:{' '}
              <span className="font-extrabold text-amber-200">{g.results.word}</span>
              {g.results.hint ? (
                <span className="text-white/55"> • Pista: {g.results.hint}</span>
              ) : null}
            </p>

            <div className="mt-3 flex flex-wrap justify-center gap-1.5">
              {g.results.impostorIds.map((id) => {
                const imp = room.players.find((p) => p.id === id);
                return imp ? (
                  <span
                    key={id}
                    className="inline-flex items-center gap-1.5 rounded-full border border-rose-300/35 bg-rose-500/20 px-3 py-1 text-xs font-bold text-rose-100"
                  >
                    {imp.avatar} {imp.name} era el Impostor
                  </span>
                ) : null;
              })}
            </div>
          </div>

          {g.results.votesDetail && Object.keys(g.results.votesDetail).length > 0 && (
            <div className="glass-panel rounded-2xl p-3">
              <h4 className="mb-1.5 text-[10px] font-bold uppercase tracking-[0.15em] text-white/55">
                Quién votó por quién
              </h4>
              <div className="space-y-1 text-xs">
                {Object.entries(g.results.votesDetail).map(([voterId, targetId]) => {
                  const voter = room.players.find((p) => p.id === voterId);
                  const target = room.players.find((p) => p.id === targetId);
                  if (!voter || !target) return null;
                  const hit = g.results.impostorIds.includes(targetId);
                  return (
                    <div
                      key={voterId}
                      className="flex items-center justify-between rounded-xl bg-black/30 px-2.5 py-1.5"
                    >
                      <span className="font-semibold text-white">
                        {voter.avatar} {voter.name}
                      </span>
                      <span className="text-white/40">→</span>
                      <span className={`font-bold ${hit ? 'text-emerald-300' : 'text-white/80'}`}>
                        {target.avatar} {target.name} {hit ? '✓' : ''}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <div className="glass-panel rounded-2xl p-3">
            <h4 className="mb-1.5 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.15em] text-white/55">
              <Sparkles className="h-3.5 w-3.5 text-amber-300" /> Marcador
            </h4>
            <div className="space-y-1.5">
              {[...room.players]
                .sort((a, b) => b.score - a.score)
                .map((p) => {
                  const delta = g.results.pointsAwarded?.[p.id] || 0;
                  const isMvp = maxScore > 0 && p.score === maxScore;
                  return (
                    <div key={p.id} className="flex items-center justify-between text-xs sm:text-sm">
                      <div className="flex min-w-0 items-center gap-2">
                        <span>{p.avatar}</span>
                        <span className="truncate font-semibold text-white">{p.name}</span>
                        {isMvp && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-300/20 px-2 py-0.5 text-[10px] font-bold text-amber-200">
                            <Crown className="h-3 w-3" /> MVP
                          </span>
                        )}
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        {delta > 0 && (
                          <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 text-[11px] font-bold text-emerald-300">
                            +{delta}
                          </span>
                        )}
                        <span className="font-bold text-amber-200">{p.score} pts</span>
                      </div>
                    </div>
                  );
                })}
            </div>
          </div>

          {isHost && (
            <motion.button
              type="button"
              whileTap={{ scale: 0.97 }}
              onClick={() => {
                sound.pop();
                sendMsg('impostor_next_round');
              }}
              className="btn-champagne flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl py-3 text-sm font-extrabold touch-manipulation"
            >
              <RotateCcw className="h-4 w-4" /> Jugar otra ronda
            </motion.button>
          )}
        </motion.div>
      )}
    </div>
  );
}
