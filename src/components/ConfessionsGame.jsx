import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import confetti from 'canvas-confetti';
import {
  Send,
  Home,
  Sparkles,
  CheckCircle2,
  ArrowRight,
  Theater,
  Crown,
} from 'lucide-react';
import { sound } from '../utils/sound';

export default function ConfessionsGame({ room, isHost, sendMsg, onRequestExit }) {
  const g = room.game;
  const [text, setText] = useState('');
  const connectedCount = Math.max(1, room.players.filter((p) => p.connected).length);
  const maxScore = Math.max(0, ...room.players.map((p) => p.score || 0));

  useEffect(() => {
    if (g.phase === 'write') setText('');
    if (g.phase === 'reveal_one') {
      sound.reveal();
      confetti({
        particleCount: 45,
        spread: 60,
        origin: { y: 0.65 },
        colors: ['#f5dba3', '#e4c17a', '#c084fc'],
      });
    }
  }, [g.phase, g.currentIndex]);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!text.trim()) return;
    sound.pop();
    sendMsg('confession_submit', { text });
  };

  const author =
    g.phase === 'reveal_one' && g.currentItem?.authorId
      ? room.players.find((p) => p.id === g.currentItem.authorId)
      : null;

  return (
    <div className="space-y-3.5 pb-6">
      {/* Header Banner */}
      <div className="glass-panel overflow-hidden rounded-3xl">
        <div className="flex items-center justify-between gap-2.5 px-3.5 py-2.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <img
              src="/assets/game-confessions.png"
              alt="¿Quién lo dijo?"
              className="h-10 w-10 shrink-0 rounded-xl border border-amber-200/25 object-cover"
            />
            <div className="min-w-0">
              <span className="block truncate text-[10px] font-bold uppercase tracking-[0.12em] text-amber-200/80">
                Anónimo • {g.isCustomPrompt ? 'Pregunta propia' : `Nivel ${g.level.replace('_', ' ')}`}
              </span>
              <h2 className="font-display text-base font-bold leading-tight text-white sm:text-lg">
                ¿Quién lo dijo?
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

      {/* Write Phase */}
      {g.phase === 'write' && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="space-y-3.5"
        >
          <div className="glass-panel rounded-3xl p-5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-amber-200/80">
                Pregunta secreta
              </span>
              {g.isCustomPrompt && (
                <span className="rounded-full border border-amber-200/25 bg-amber-300/10 px-2.5 py-0.5 text-[10px] font-bold text-amber-200">
                  Del anfitrión
                </span>
              )}
            </div>
            <p className="font-display mt-2 text-lg font-bold leading-snug text-white">{g.prompt}</p>
          </div>

          {g.hasSubmitted ? (
            <div className="glass-panel rounded-3xl border-emerald-300/25 p-5 text-center">
              <CheckCircle2 className="mx-auto h-9 w-9 text-emerald-300" />
              <h3 className="mt-2 text-base font-bold text-white">
                Confesión enviada en secreto
              </h3>
              <p className="mt-1 text-xs text-white/65">
                Esperando al resto de la mesa: {g.submittedIds.length} / {connectedCount} listos
              </p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-3">
              <textarea
                value={text}
                onChange={(e) => setText(e.target.value)}
                maxLength={180}
                rows={3}
                placeholder="Escribe tu confesión anónima aquí... nadie sabrá que fuiste tú hasta revelar."
                className="w-full rounded-2xl border border-white/15 bg-black/40 p-4 text-sm text-white placeholder-white/35 outline-none transition focus:border-amber-300/60"
              />
              <div className="flex items-center justify-between px-1 text-[11px] text-white/45">
                <span>100% anónimo</span>
                <span>{text.length}/180</span>
              </div>
              <motion.button
                type="submit"
                whileTap={{ scale: 0.97 }}
                disabled={!text.trim()}
                className="btn-champagne flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl py-3.5 text-sm font-extrabold disabled:opacity-40 touch-manipulation"
              >
                <Send className="h-4 w-4" /> Enviar en secreto
              </motion.button>
            </form>
          )}

          {isHost && g.submittedIds.length > 0 && (
            <motion.button
              type="button"
              whileTap={{ scale: 0.97 }}
              onClick={() => sendMsg('confession_force_guess')}
              className="min-h-[46px] w-full rounded-2xl border border-amber-200/20 bg-white/[0.06] py-3 text-xs font-bold text-amber-100 hover:bg-white/10 touch-manipulation"
            >
              Continuar con las {g.submittedIds.length} respuestas recibidas →
            </motion.button>
          )}
        </motion.div>
      )}

      {/* Guess / Reveal Phase */}
      {(g.phase === 'guess' || g.phase === 'reveal_one') && g.currentItem && (
        <motion.div
          key={g.currentItem.id}
          initial={{ opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          className="space-y-3.5"
        >
          <div className="text-center text-[11px] font-bold uppercase tracking-[0.16em] text-white/55">
            Confesión {g.currentIndex + 1} de {g.totalItems}
          </div>

          <div className="glass-panel relative rounded-3xl p-6 text-center">
            <div className="pointer-events-none absolute inset-2.5 rounded-[20px] border border-amber-200/10" />
            <p className="font-serif-luxury relative z-10 text-2xl font-semibold italic leading-snug text-amber-50">
              “{g.currentItem.text}”
            </p>

            {g.phase === 'reveal_one' && author && (
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                className="relative z-10 mt-4 flex flex-col items-center gap-2"
              >
                <span className="inline-flex items-center gap-2 rounded-full border border-amber-200/35 bg-amber-300/15 px-4 py-1.5 text-sm font-bold text-amber-100">
                  Lo escribió: {author.avatar} {author.name}
                </span>

                {g.currentItem.blufferBonus && (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-violet-300/35 bg-violet-500/20 px-3 py-1 text-xs font-bold text-violet-100">
                    <Theater className="h-3.5 w-3.5" /> Maestro del engaño (+1 pt)
                  </span>
                )}
              </motion.div>
            )}
          </div>

          {g.phase === 'guess' && (
            <>
              <p className="text-center text-xs text-white/70">
                ¿Quién escribió esta confesión? ({g.currentItem.votedIds.length}/{connectedCount} votos)
              </p>
              <div className="grid grid-cols-2 gap-2.5">
                {room.players.map((p) => {
                  const selected = g.currentItem.myVote === p.id;
                  return (
                    <motion.button
                      key={p.id}
                      type="button"
                      whileTap={{ scale: 0.96 }}
                      onClick={() => {
                        sound.pop();
                        sendMsg('confession_vote', { targetId: p.id });
                      }}
                      className={`flex min-h-[52px] items-center gap-2.5 rounded-2xl border p-3 text-left transition touch-manipulation ${
                        selected
                          ? 'border-amber-300 bg-amber-300/15 shadow-lg'
                          : 'border-white/10 bg-white/[0.04] hover:bg-white/10'
                      }`}
                    >
                      <span className="text-2xl">{p.avatar}</span>
                      <div className="min-w-0">
                        <span className="block truncate text-sm font-bold text-white">
                          {p.name}
                        </span>
                        {selected && (
                          <span className="text-[10px] font-bold text-amber-200">Tu voto ✓</span>
                        )}
                      </div>
                    </motion.button>
                  );
                })}
              </div>
              {isHost && (
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.97 }}
                  onClick={() => sendMsg('confession_reveal')}
                  className="min-h-[46px] w-full rounded-2xl border border-amber-200/20 bg-white/[0.06] py-3 text-xs font-bold text-amber-100 hover:bg-white/10 touch-manipulation"
                >
                  Revelar quién fue →
                </motion.button>
              )}
            </>
          )}

          {g.phase === 'reveal_one' && (
            <div className="space-y-3">
              {g.currentItem.votes && Object.keys(g.currentItem.votes).length > 0 && (
                <div className="glass-panel rounded-2xl p-3.5">
                  <h4 className="mb-2 text-[10px] font-bold uppercase tracking-[0.15em] text-white/55">
                    Así votó la mesa
                  </h4>
                  <div className="flex flex-wrap gap-1.5">
                    {Object.entries(g.currentItem.votes).map(([voterId, guessedId]) => {
                      const voter = room.players.find((p) => p.id === voterId);
                      const guessed = room.players.find((p) => p.id === guessedId);
                      if (!voter || !guessed) return null;
                      const correct = guessedId === g.currentItem.authorId;
                      return (
                        <span
                          key={voterId}
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold ${
                            correct
                              ? 'bg-emerald-500/20 text-emerald-200 ring-1 ring-emerald-400/35'
                              : 'bg-white/10 text-white/80'
                          }`}
                        >
                          {voter.avatar} {voter.name} → {guessed.name} {correct ? '✓' : ''}
                        </span>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="glass-panel rounded-2xl p-3.5">
                <h4 className="mb-2 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.15em] text-white/55">
                  <Sparkles className="h-3.5 w-3.5 text-amber-300" /> Puntos actuales
                </h4>
                <div className="space-y-1.5">
                  {[...room.players]
                    .sort((a, b) => b.score - a.score)
                    .map((p) => {
                      const isMvp = maxScore > 0 && p.score === maxScore;
                      return (
                        <div key={p.id} className="flex items-center justify-between text-sm">
                          <span className="flex items-center gap-1.5">
                            <span>{p.avatar}</span>
                            <span className="font-semibold text-white">{p.name}</span>
                            {isMvp && (
                              <span className="inline-flex items-center gap-1 rounded-full bg-amber-300/20 px-1.5 py-0.5 text-[10px] font-bold text-amber-200">
                                <Crown className="h-3 w-3" /> MVP
                              </span>
                            )}
                          </span>
                          <span className="font-bold text-amber-200">{p.score} pts</span>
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
                    sendMsg('confession_next');
                  }}
                  className="btn-champagne flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl py-3.5 text-sm font-extrabold touch-manipulation"
                >
                  {g.currentIndex + 1 < g.totalItems
                    ? 'Siguiente confesión'
                    : 'Nueva ronda con otra pregunta'}
                  <ArrowRight className="h-4 w-4" />
                </motion.button>
              )}
            </div>
          )}
        </motion.div>
      )}
    </div>
  );
}
