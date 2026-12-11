import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Home, Flame, SkipForward, Check, Zap, Sparkles } from 'lucide-react';
import { sound } from '../utils/sound';

const TYPE_STYLES = {
  RETO: {
    frame: 'border-rose-300/35 from-[#20121e] via-[#131020] to-[#1a0f18]',
    badge: 'border-rose-300/35 bg-rose-500/15 text-rose-200',
  },
  VERDAD: {
    frame: 'border-sky-300/35 from-[#111b2d] via-[#111020] to-[#0f1626]',
    badge: 'border-sky-300/35 bg-sky-500/15 text-sky-200',
  },
  GRUPO: {
    frame: 'border-violet-300/35 from-[#1a1330] via-[#121022] to-[#171128]',
    badge: 'border-violet-300/35 bg-violet-500/15 text-violet-200',
  },
  PRENDA: {
    frame: 'border-amber-300/40 from-[#231a12] via-[#14111e] to-[#1d1410]',
    badge: 'border-amber-300/40 bg-amber-500/15 text-amber-200',
  },
  'YO NUNCA': {
    frame: 'border-emerald-300/35 from-[#10221f] via-[#111020] to-[#0e1d1b]',
    badge: 'border-emerald-300/35 bg-emerald-500/15 text-emerald-200',
  },
  'RELÁMPAGO': {
    frame: 'border-amber-200/50 from-[#261e12] via-[#14111f] to-[#1f170e]',
    badge: 'border-amber-200/45 bg-amber-400/20 text-amber-100',
  },
};

export default function CardsGame({ room, isHost, sendMsg, onRequestExit }) {
  const g = room.game;
  const activePlayer = room.players.find((p) => p.id === g.activePlayerId);
  const isMyTurn = room.meId === g.activePlayerId;
  const canAdvance = isHost || isMyTurn;
  const card = g.currentCard;
  const theme = TYPE_STYLES[card?.type] || {
    frame: 'border-amber-200/30 from-[#1b162b] via-[#121020] to-[#161224]',
    badge: 'border-amber-200/30 bg-amber-400/15 text-amber-100',
  };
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
    <div className="space-y-3.5 pb-6">
      {/* Header Banner — balanced for 320px–430px without truncating title */}
      <div className="glass-panel overflow-hidden rounded-3xl">
        <div className="flex items-center justify-between gap-2.5 px-3.5 py-2.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <img
              src="/assets/game-cards.png"
              alt="Cartas de Noche"
              className="h-10 w-10 shrink-0 rounded-xl border border-amber-200/25 object-cover"
            />
            <div className="min-w-0">
              <span className="block truncate text-[10px] font-bold uppercase tracking-[0.12em] text-amber-200/80">
                Carta {g.cardIndex + 1}/{g.totalCards} • {levelLabel}
              </span>
              <h2 className="font-display text-base font-bold leading-tight text-white sm:text-lg">
                Cartas de Noche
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

      {/* Turn + Streak Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-200/12 bg-white/[0.03] px-3.5 py-2 text-xs">
        {activePlayer ? (
          <div className="flex items-center gap-2 text-white/80">
            <span className="text-white/55">Turno:</span>
            <span className="inline-flex items-center gap-1 rounded-full border border-amber-200/25 bg-amber-300/10 px-2.5 py-0.5 font-bold text-amber-100">
              {activePlayer.avatar} {activePlayer.name} {isMyTurn ? '(Tú)' : ''}
            </span>
          </div>
        ) : (
          <span className="text-white/60">Turno activo</span>
        )}

        <span
          data-testid="cards-streak"
          className="inline-flex items-center gap-1 rounded-full border border-amber-200/20 bg-amber-400/10 px-2.5 py-0.5 text-[11px] font-bold text-amber-200"
        >
          <Flame className="h-3.5 w-3.5 text-amber-300" /> Racha: {g.streak || 0}
        </span>
      </div>

      {/* Luxury Filigree Swipeable Card */}
      <div className="mx-auto max-w-sm">
        <AnimatePresence mode="wait">
          {card && (
            <motion.div
              key={`${g.cardIndex}-${card.id}`}
              initial={{ opacity: 0, x: 42, rotate: 2.5, scale: 0.96 }}
              animate={{ opacity: 1, x: 0, rotate: 0, scale: 1 }}
              exit={{ opacity: 0, x: -42, rotate: -2.5, scale: 0.96 }}
              transition={{ type: 'spring', stiffness: 270, damping: 24 }}
              drag={canAdvance ? 'x' : false}
              dragDirectionLock
              dragConstraints={canAdvance ? { left: 0, right: 0 } : undefined}
              dragElastic={0.4}
              onDragEnd={(_, info) => {
                if (!canAdvance) return;
                if (info.offset.x > 85) {
                  handleComplete();
                } else if (info.offset.x < -85) {
                  handleSkip();
                }
              }}
              className={`relative flex min-h-[245px] flex-col justify-between rounded-[28px] border bg-gradient-to-br p-6 shadow-[0_24px_55px_rgba(0,0,0,0.7)] touch-pan-y ${
                canAdvance ? 'cursor-grab active:cursor-grabbing' : ''
              } ${theme.frame}`}
            >
              {/* Inner Gold Hairline Filigree Frame */}
              <div className="pointer-events-none absolute inset-2.5 rounded-[20px] border border-amber-200/12" />
              <span className="pointer-events-none absolute left-4 top-3.5 text-[10px] text-amber-200/30">✦</span>
              <span className="pointer-events-none absolute right-4 top-3.5 text-[10px] text-amber-200/30">✦</span>
              <span className="pointer-events-none absolute bottom-3.5 left-4 text-[10px] text-amber-200/30">✦</span>
              <span className="pointer-events-none absolute bottom-3.5 right-4 text-[10px] text-amber-200/30">✦</span>

              <div className="relative z-10 flex items-center justify-between gap-2 px-1">
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[10px] font-extrabold tracking-[0.18em] uppercase ${theme.badge}`}
                >
                  {card.type === 'RELÁMPAGO' ? (
                    <Zap className="h-3 w-3" />
                  ) : (
                    <Sparkles className="h-3 w-3" />
                  )}
                  {card.type}
                </span>
                <span className="text-[11px] font-medium text-white/50">
                  Pasadas: {g.skips}
                </span>
              </div>

              <p className="font-display relative z-10 my-5 px-1 text-center text-lg font-bold leading-relaxed text-white sm:text-xl">
                {card.text}
              </p>

              <div className="relative z-10 text-center text-[11px] text-white/45">
                {canAdvance
                  ? 'Usa los botones o desliza la carta'
                  : `Turno de ${activePlayer?.name || 'otro jugador'}`}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Controls — Cleanly unobstructed below card */}
      {canAdvance ? (
        <div className="grid grid-cols-2 gap-3 pt-0.5">
          <motion.button
            type="button"
            data-testid="cards-skip-btn"
            whileTap={{ scale: 0.97 }}
            onClick={handleSkip}
            className="flex min-h-[48px] items-center justify-center gap-1.5 rounded-2xl border border-white/15 bg-white/[0.06] py-3 text-sm font-bold text-white/85 hover:bg-white/10 touch-manipulation"
          >
            <SkipForward className="h-4 w-4 text-rose-300" /> Saltar
          </motion.button>
          <motion.button
            type="button"
            data-testid="cards-complete-btn"
            whileTap={{ scale: 0.97 }}
            onClick={handleComplete}
            className="btn-champagne flex min-h-[48px] items-center justify-center gap-1.5 rounded-2xl py-3 text-sm font-extrabold touch-manipulation"
          >
            <Check className="h-4 w-4" /> ¡Cumplido! (+1)
          </motion.button>
        </div>
      ) : (
        <p className="text-center text-xs text-white/55">
          Esperando a que {activePlayer?.name || 'el jugador en turno'} o el anfitrión continúe...
        </p>
      )}
    </div>
  );
}
