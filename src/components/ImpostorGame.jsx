import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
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

export default function ImpostorGame({ room, isHost, sendMsg }) {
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
        confetti({ particleCount: 90, spread: 75, origin: { y: 0.6 } });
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
    <div className="space-y-4 pb-24">
      {/* Header Banner */}
      <div className="glass-panel overflow-hidden rounded-3xl">
        <div className="relative flex items-center justify-between gap-3 px-4 py-3">
          <div className="flex min-w-0 items-center gap-3">
            <img
              src="/assets/game-impostor.png"
              alt="El Impostor"
              className="h-12 w-16 shrink-0 rounded-2xl border border-rose-400/30 object-cover"
            />
            <div className="min-w-0">
              <span className="block truncate text-[11px] font-bold uppercase tracking-wider text-fuchsia-300">
                Ronda {g.round} • {g.categoryLabel}
              </span>
              <h2 className="font-display truncate text-lg font-extrabold text-white">
                El Impostor
              </h2>
            </div>
          </div>

          {isHost && (
            <motion.button
              type="button"
              whileTap={{ scale: 0.95 }}
              onClick={() => {
                sound.pop();
                sendMsg('return_lobby');
              }}
              className="flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-2xl border border-white/15 bg-white/10 px-3.5 text-xs font-bold text-white/90 hover:bg-white/20 touch-manipulation"
            >
              <Home className="h-4 w-4" /> Salir
            </motion.button>
          )}
        </div>
      </div>

      {/* Starter & Debate Timer Bar */}
      {(g.phase === 'reveal' || g.phase === 'discuss') && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/10 bg-white/[0.05] px-3.5 py-2.5 text-xs">
          {starterPlayer ? (
            <div className="flex items-center gap-2 font-semibold text-white/85">
              <Mic className="h-3.5 w-3.5 text-amber-300" />
              <span>Empieza:</span>
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-400/20 px-2.5 py-0.5 font-extrabold text-amber-200">
                {starterPlayer.avatar} {starterPlayer.name}
              </span>
            </div>
          ) : (
            <span className="text-white/60">Modo secreto</span>
          )}

          {g.phase === 'discuss' && remainingSec !== null && (
            <div
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-black ${
                remainingSec === 0
                  ? 'bg-rose-500/30 text-rose-200 ring-1 ring-rose-400/50'
                  : remainingSec <= 15
                  ? 'animate-pulse bg-amber-500/25 text-amber-200 ring-1 ring-amber-400/50'
                  : 'bg-cyan-500/20 text-cyan-200 ring-1 ring-cyan-400/40'
              }`}
            >
              <Clock className="h-3.5 w-3.5" />
              {remainingSec === 0 ? '¡Tiempo!' : formatSeconds(remainingSec)}
            </div>
          )}
        </div>
      )}

      {/* Reveal / Discuss Phase */}
      {(g.phase === 'reveal' || g.phase === 'discuss') && (
        <div className="space-y-4">
          {g.myRole ? (
            <>
              <p className="text-center text-xs font-medium text-white/75">
                {g.phase === 'reveal'
                  ? 'Toca tu carta en secreto para ver tu rol. ¡Que nadie mire tu pantalla!'
                  : 'Debatan en voz alta dando una pista por turnos. ¿Quién está mintiendo?'}
              </p>

              <div className="perspective-1000 mx-auto max-w-sm">
                <motion.div
                  onClick={toggleCard}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      toggleCard();
                    }
                  }}
                  data-testid="impostor-role-card"
                  animate={{ rotateY: flipped ? 180 : 0 }}
                  transition={{ duration: 0.55, type: 'spring', stiffness: 200, damping: 22 }}
                  className="preserve-3d relative h-80 w-full cursor-pointer touch-manipulation"
                >
                  {/* Front (hidden) */}
                  <div className="backface-hidden absolute inset-0 flex flex-col items-center justify-center rounded-3xl border-2 border-fuchsia-500/45 bg-gradient-to-br from-[#231547] via-[#131129] to-[#2e1042] p-6 shadow-2xl">
                    <div className="mb-3 flex h-16 w-16 items-center justify-center rounded-2xl border border-fuchsia-400/30 bg-fuchsia-500/20 text-fuchsia-300 shadow-lg">
                      <Eye className="h-8 w-8" />
                    </div>
                    <h3 className="font-display text-xl font-extrabold tracking-tight text-white">
                      Toca para ver tu rol
                    </h3>
                    <p className="mt-2 text-center text-xs text-white/65">
                      Vuelve a tocar para ocultarlo al instante
                    </p>
                  </div>

                  {/* Back (secret) */}
                  <div
                    className={`backface-hidden rotate-y-180 absolute inset-0 flex flex-col items-center justify-center rounded-3xl border-2 p-5 shadow-2xl ${
                      g.myRole.isImpostor
                        ? 'border-rose-500/75 bg-gradient-to-br from-rose-950 via-[#2a0a18] to-[#130814]'
                        : 'border-sky-400/65 bg-gradient-to-br from-sky-950 via-[#10203b] to-[#0b1326]'
                    }`}
                  >
                    <img
                      src={g.myRole.isImpostor ? '/assets/role-impostor.png' : '/assets/role-crew.png'}
                      alt={g.myRole.isImpostor ? 'Rol Impostor' : 'Rol Tripulante'}
                      className="h-24 w-24 rounded-2xl border border-white/15 bg-black/30 object-contain p-1 shadow-xl"
                    />
                    {g.myRole.isImpostor ? (
                      <>
                        <span className="mt-2.5 inline-flex items-center gap-1 rounded-full bg-rose-500/25 px-3 py-1 text-xs font-black tracking-wide text-rose-200 ring-1 ring-rose-400/40">
                          <ShieldAlert className="h-3.5 w-3.5" /> ERES EL IMPOSTOR
                        </span>
                        <p className="mt-2 text-center text-xs font-medium text-white/85">
                          Finge que sabes la palabra y confunde al grupo.
                        </p>
                        {g.myRole.hint && (
                          <div className="mt-2.5 rounded-xl border border-amber-400/30 bg-amber-500/15 px-3 py-1.5 text-xs text-amber-200">
                            💡 Pista: <span className="font-bold">{g.myRole.hint}</span>
                          </div>
                        )}
                      </>
                    ) : (
                      <>
                        <span className="mt-2.5 text-[11px] font-bold uppercase tracking-widest text-sky-300">
                          Tu palabra secreta es
                        </span>
                        <h3 className="font-display mt-1 text-center text-2xl font-black text-white sm:text-3xl">
                          {g.myRole.word}
                        </h3>
                        <p className="mt-1.5 text-center text-xs text-white/70">
                          Da pistas sutiles sin regalarla al impostor.
                        </p>
                      </>
                    )}
                    <div className="mt-3 flex items-center gap-1 text-[11px] text-white/50">
                      <EyeOff className="h-3 w-3" /> Toca para ocultar
                    </div>
                  </div>
                </motion.div>
              </div>
            </>
          ) : (
            <div className="glass-panel rounded-3xl p-6 text-center">
              <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-2xl bg-cyan-500/20 text-cyan-300">
                <UserCheck className="h-6 w-6" />
              </div>
              <span className="inline-block rounded-full bg-cyan-500/20 px-3 py-0.5 text-[11px] font-bold text-cyan-200">
                Espectador en esta ronda
              </span>
              <h3 className="mt-2 text-lg font-extrabold text-white">Ronda en progreso</h3>
              <p className="mt-1 text-xs text-white/70">
                Te uniste a mitad de ronda. Entrarás a jugar automáticamente en la siguiente ronda.
              </p>
            </div>
          )}

          {isHost && (
            <div className="flex flex-col gap-2 pt-1">
              {g.phase === 'reveal' ? (
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.97 }}
                  onClick={() => {
                    sound.pop();
                    sendMsg('impostor_phase', { phase: 'discuss' });
                  }}
                  className="min-h-[48px] w-full rounded-2xl bg-gradient-to-r from-violet-600 to-fuchsia-600 py-3.5 text-sm font-extrabold text-white shadow-lg shadow-fuchsia-600/25 touch-manipulation"
                >
                  Todos vieron su carta → Empezar debate
                </motion.button>
              ) : (
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.97 }}
                  onClick={() => {
                    sound.reveal();
                    sendMsg('impostor_phase', { phase: 'vote' });
                  }}
                  className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-rose-500 to-orange-500 py-3.5 text-sm font-extrabold text-white shadow-lg shadow-rose-500/25 touch-manipulation"
                >
                  <Vote className="h-5 w-5" /> Abrir votación secreta
                </motion.button>
              )}
            </div>
          )}
        </div>
      )}

      {/* Vote Phase */}
      {g.phase === 'vote' && (
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="space-y-4"
        >
          <div className="rounded-3xl border border-amber-400/35 bg-amber-500/10 p-4 text-center">
            <h3 className="font-display text-lg font-extrabold text-amber-200">
              🗳️ ¿Quién es el Impostor?
            </h3>
            <p className="mt-1 text-xs text-white/75">
              Votos recibidos: {g.votedPlayerIds.length} / {eligibleConnectedCount}
            </p>
          </div>

          {!isParticipant ? (
            <div className="glass-panel rounded-2xl p-4 text-center text-xs text-white/75">
              Eres espectador en esta ronda. Espera a que terminen de votar.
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
                    className={`flex min-h-[56px] items-center gap-2.5 rounded-2xl border p-3 text-left transition touch-manipulation ${
                      selected
                        ? 'border-rose-400 bg-rose-500/25 shadow-lg shadow-rose-500/20'
                        : 'border-white/12 bg-white/[0.05] hover:bg-white/10'
                    }`}
                  >
                    <span
                      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-2xl"
                      style={{ backgroundColor: `${p.color}33` }}
                    >
                      {p.avatar}
                    </span>
                    <div className="min-w-0">
                      <div className="truncate text-sm font-bold text-white">{p.name}</div>
                      <div className="text-[11px] text-white/60">
                        {selected ? 'Tu voto ✓' : 'Tocar para votar'}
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
              className="min-h-[46px] w-full rounded-2xl border border-white/15 bg-white/10 py-3 text-sm font-bold text-white hover:bg-white/15 touch-manipulation"
            >
              Cerrar votación y revelar resultado
            </motion.button>
          )}
        </motion.div>
      )}

      {/* Results Phase */}
      {g.phase === 'results' && g.results && (
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="space-y-2.5"
        >
          <div
            className={`rounded-3xl border p-3.5 text-center shadow-2xl ${
              g.results.caught
                ? 'border-emerald-400/50 bg-gradient-to-br from-emerald-950/90 to-[#0f172a]'
                : 'border-rose-400/50 bg-gradient-to-br from-rose-950/90 to-[#1f0a18]'
            }`}
          >
            <div className="text-3xl leading-none">{g.results.caught ? '🎉' : g.results.isTie ? '⚖️' : '😈'}</div>
            <h3 className="font-display mt-1.5 text-xl font-black text-white">
              {g.results.caught
                ? '¡Atraparon al Impostor!'
                : g.results.isTie
                ? '¡Empate en la votación!'
                : '¡El Impostor se salió con la suya!'}
            </h3>
            <p className="mt-1 text-xs text-white/85">
              La palabra secreta era:{' '}
              <span className="font-extrabold text-amber-300">{g.results.word}</span>
              {g.results.hint ? (
                <span className="text-white/60"> • Pista: {g.results.hint}</span>
              ) : null}
            </p>

            <div className="mt-2.5 flex flex-wrap justify-center gap-1.5">
              {g.results.impostorIds.map((id) => {
                const imp = room.players.find((p) => p.id === id);
                return imp ? (
                  <span
                    key={id}
                    className="inline-flex items-center gap-1.5 rounded-full bg-rose-500/25 px-3 py-1 text-xs font-bold text-rose-200 ring-1 ring-rose-400/40"
                  >
                    {imp.avatar} {imp.name} era el Impostor
                  </span>
                ) : null;
              })}
            </div>
          </div>

          {/* Votes Detail Breakdown */}
          {g.results.votesDetail && Object.keys(g.results.votesDetail).length > 0 && (
            <div className="glass-panel rounded-2xl p-3">
              <h4 className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-white/60">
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
                      className="flex items-center justify-between rounded-xl bg-black/25 px-2.5 py-1.5"
                    >
                      <span className="font-semibold text-white">
                        {voter.avatar} {voter.name}
                      </span>
                      <span className="text-white/50">→</span>
                      <span
                        className={`font-bold ${hit ? 'text-emerald-300' : 'text-white/80'}`}
                      >
                        {target.avatar} {target.name} {hit ? '✓' : ''}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Scoreboard */}
          <div className="glass-panel rounded-2xl p-3">
            <h4 className="mb-1.5 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-white/60">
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
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-400/20 px-2 py-0.5 text-[10px] font-black text-amber-200">
                            <Crown className="h-3 w-3" /> MVP
                          </span>
                        )}
                        {g.results.votesByTarget?.[p.id] ? (
                          <span className="rounded-md bg-white/10 px-1.5 py-0.5 text-[10px] text-white/70">
                            {g.results.votesByTarget[p.id]} voto(s)
                          </span>
                        ) : null}
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        {delta > 0 && (
                          <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 text-[11px] font-bold text-emerald-300">
                            +{delta}
                          </span>
                        )}
                        <span className="font-bold text-amber-300">{p.score} pts</span>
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
              className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-violet-600 to-fuchsia-600 py-3 text-sm font-extrabold text-white shadow-lg touch-manipulation"
            >
              <RotateCcw className="h-4 w-4" /> Jugar otra ronda
            </motion.button>
          )}
        </motion.div>
      )}
    </div>
  );
}
