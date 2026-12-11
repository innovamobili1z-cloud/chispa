import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Home, Flame, SkipForward, Check, Zap } from 'lucide-react';
import { sound } from '../utils/sound';

const TYPE_STYLES = {
  RETO: 'from-rose-500/35 via-[#25112e] to-orange-500/20 border-rose-400/55 text-rose-200',
  VERDAD: 'from-sky-500/35 via-[#131a3a] to-indigo-500/20 border-sky-400/55 text-sky-200',
  GRUPO: 'from-violet-500/35 via-[#1d1238] to-fuchsia-500/20 border-violet-400/55 text-violet-200',
  PRENDA: 'from-amber-500/35 via-[#291716] to-red-500/20 border-amber-400/55 text-amber-200',
  'YO NUNCA': 'from-emerald-500/35 via-[#0f2626] to-teal-500/20 border-emerald-400/55 text-emerald-200',
  'RELÁMPAGO': 'from-yellow-400/35 via-[#271b10] to-amber-500/20 border-yellow-400/60 text-yellow-200',
};

export default function CardsGame({ room, isHost, sendMsg }) {
  const g = room.game;
  const activePlayer = room.players.find((p) => p.id === g.activePlayerId);
  const isMyTurn = room.meId === g.activePlayerId;
  const canAdvance = isHost || isMyTurn;
  const card = g.currentCard;
  const styleClass =
    TYPE_STYLES[card?.type] || 'from-fuchsia-500/30 via-[#1b1236] to-violet-500/20 border-fuchsia-400/50 text-white';
  const levelLabel = g.level === 'all' ? 'Todo mezclado' : g.level.replace('_', ' ');

  const handleComplete = () => {
    sound.flip();
    sendMsg('cards_next', { skipped: false });
  };

  const handleSkip = () => {
    sound.alert();
    sendMsg('cards_next', { skipped: true });
  };

  return (
    <div className="space-y-4 pb-24">
      {/* Header Banner */}
      <div className="glass-panel overflow-hidden rounded-3xl">
        <div className="flex items-center justify-between gap-3 px-4 py-3">
          <div className="flex min-w-0 items-center gap-3">
            <img
              src="/assets/game-cards.png"
              alt="Cartas de Fiesta"
              className="h-12 w-16 shrink-0 rounded-2xl border border-amber-400/30 object-cover"
            />
            <div className="min-w-0">
              <span className="block truncate text-[11px] font-bold uppercase tracking-wider text-amber-300">
                Carta {g.cardIndex + 1}/{g.totalCards} • {levelLabel}
              </span>
              <h2 className="font-display truncate text-lg font-extrabold text-white">
                Cartas de Fiesta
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

      {/* Turn + Streak Pill */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/10 bg-white/[0.05] px-3.5 py-2.5 text-xs">
        {activePlayer ? (
          <div className="flex items-center gap-2 font-semibold text-white/85">
            <span>Turno de:</span>
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-400/20 px-2.5 py-0.5 font-extrabold text-amber-200">
              {activePlayer.avatar} {activePlayer.name} {isMyTurn ? '(¡Tú!)' : ''}
            </span>
          </div>
        ) : (
          <span className="text-white/60">Turno activo</span>
        )}

        <div className="flex items-center gap-2">
          <span
            data-testid="cards-streak"
            className="inline-flex items-center gap-1 rounded-full bg-orange-500/20 px-2.5 py-1 text-[11px] font-black text-orange-200 ring-1 ring-orange-400/35"
          >
            <Flame className="h-3.5 w-3.5 text-orange-400" /> Racha: {g.streak || 0}
          </span>
        </div>
      </div>

      {/* Swipeable Card */}
      <div className="mx-auto max-w-sm">
        <AnimatePresence mode="wait">
          {card && (
            <motion.div
              key={`${g.cardIndex}-${card.id}`}
              initial={{ opacity: 0, x: 50, rotate: 4, scale: 0.94 }}
              animate={{ opacity: 1, x: 0, rotate: 0, scale: 1 }}
              exit={{ opacity: 0, x: -50, rotate: -4, scale: 0.94 }}
              transition={{ type: 'spring', stiffness: 260, damping: 22 }}
              drag={canAdvance ? 'x' : false}
              dragConstraints={canAdvance ? { left: 0, right: 0 } : undefined}
              dragElastic={0.45}
              onDragEnd={(_, info) => {
                if (!canAdvance) return;
                if (info.offset.x > 85) {
                  handleComplete();
                } else if (info.offset.x < -85) {
                  handleSkip();
                }
              }}
              className={`flex min-h-[280px] flex-col justify-between rounded-3xl border-2 bg-gradient-to-br p-6 shadow-2xl touch-pan-y ${
                canAdvance ? 'cursor-grab active:cursor-grabbing' : ''
              } ${styleClass}`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-black/35 px-3 py-1 text-xs font-black tracking-widest">
                  {card.type === 'RELÁMPAGO' ? (
                    <Zap className="h-3.5 w-3.5 text-yellow-300" />
                  ) : (
                    <Flame className="h-3.5 w-3.5" />
                  )}
                  {card.type}
                </span>
                <span className="text-[11px] font-semibold text-white/65">
                  Saltadas: {g.skips}
                </span>
              </div>

              <p className="font-display my-6 text-center text-xl font-extrabold leading-snug text-white">
                {card.text}
              </p>

              <div className="text-center text-[11px] text-white/60">
                {canAdvance
                  ? 'Desliza → para cumplir (+1 pt) o ← para saltar'
                  : 'Envía reacciones abajo 👇'}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Controls */}
      {canAdvance ? (
        <div className="grid grid-cols-2 gap-3">
          <motion.button
            type="button"
            whileTap={{ scale: 0.96 }}
            onClick={handleSkip}
            className="flex min-h-[48px] items-center justify-center gap-1.5 rounded-2xl border border-rose-400/40 bg-rose-500/15 py-3.5 text-sm font-extrabold text-rose-200 touch-manipulation"
          >
            <SkipForward className="h-4 w-4" /> Saltar
          </motion.button>
          <motion.button
            type="button"
            whileTap={{ scale: 0.96 }}
            onClick={handleComplete}
            className="flex min-h-[48px] items-center justify-center gap-1.5 rounded-2xl bg-gradient-to-r from-amber-500 to-pink-500 py-3.5 text-sm font-extrabold text-white shadow-lg shadow-pink-500/20 touch-manipulation"
          >
            <Check className="h-4 w-4" /> ¡Cumplido! (+1 pt)
          </motion.button>
        </div>
      ) : (
        <p className="text-center text-xs text-white/60">
          Esperando a que {activePlayer?.name || 'el turno actual'} o el host pase a la siguiente carta...
        </p>
      )}
    </div>
  );
}
