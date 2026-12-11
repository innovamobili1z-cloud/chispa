import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import confetti from 'canvas-confetti';
import { Home, Sparkles, Flame, RotateCw, Check, Wine, ShieldQuestion, Zap } from 'lucide-react';
import { sound } from '../utils/sound';

function CrystalBottleSVG({ glowing }) {
  return (
    <svg
      viewBox="0 0 80 200"
      className={`h-32 w-14 select-none drop-shadow-[0_10px_22px_rgba(0,0,0,0.85)] transition-filter duration-300 ${
        glowing ? 'drop-shadow-[0_0_20px_rgba(228,193,122,0.55)]' : ''
      }`}
    >
      <defs>
        <linearGradient id="bottleGold" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#fdf0cf" />
          <stop offset="45%" stopColor="#e4c17a" />
          <stop offset="100%" stopColor="#9d7332" />
        </linearGradient>
        <linearGradient id="bottleBody" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#1b162a" />
          <stop offset="30%" stopColor="#352b50" />
          <stop offset="55%" stopColor="#1f1930" />
          <stop offset="85%" stopColor="#463866" />
          <stop offset="100%" stopColor="#141020" />
        </linearGradient>
        <linearGradient id="bottleFacet" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="rgba(253,240,207,0.5)" />
          <stop offset="50%" stopColor="rgba(228,193,122,0.12)" />
          <stop offset="100%" stopColor="rgba(253,240,207,0.35)" />
        </linearGradient>
      </defs>

      {/* Golden Pointer Arrow at Bottle Tip (12 o'clock) */}
      <polygon points="40,4 34,15 46,15" fill="url(#bottleGold)" />

      {/* Cork / Gold Cap */}
      <rect x="33" y="18" width="14" height="11" rx="3" fill="url(#bottleGold)" />
      <rect x="31" y="28" width="18" height="5" rx="2" fill="#fdf0cf" opacity="0.9" />

      {/* Slim Crystal Neck */}
      <path
        d="M34 33 L46 33 L48 68 L58 88 L58 176 C58 184 52 190 40 190 C28 190 22 184 22 176 L22 88 L32 68 Z"
        fill="url(#bottleBody)"
        stroke="url(#bottleGold)"
        strokeWidth="1.8"
      />

      {/* Faceted Crystal Highlights */}
      <path
        d="M36 36 L39 36 L38 68 L30 88 L30 176 L26 174 L26 89 L35 68 Z"
        fill="url(#bottleFacet)"
      />
      <path
        d="M44 88 L52 88 L52 174 L44 178 Z"
        fill="rgba(255,255,255,0.08)"
      />

      {/* Luxury Gold Label Crest */}
      <rect
        x="27"
        y="110"
        width="26"
        height="34"
        rx="4"
        fill="#120f1d"
        stroke="url(#bottleGold)"
        strokeWidth="1.4"
      />
      <polygon points="40,118 45,127 40,136 35,127" fill="url(#bottleGold)" opacity="0.9" />
    </svg>
  );
}

export default function BottleGame({ room, isHost, sendMsg, onRequestExit }) {
  const g = room.game;
  const [isAnimatingSpin, setIsAnimatingSpin] = useState(false);
  const lastSpinIdRef = useRef(g.spinId || 0);

  const seats = useMemo(() => {
    const ids = Array.isArray(g.seatIds) && g.seatIds.length > 0
      ? g.seatIds
      : room.players.map((p) => p.id);
    const mapped = ids
      .map((id) => room.players.find((p) => p.id === id))
      .filter(Boolean);
    return mapped.length > 0 ? mapped : room.players;
  }, [g.seatIds, room.players]);

  const spinner = room.players.find((p) => p.id === g.spinnerId);
  const target = room.players.find((p) => p.id === g.targetId);

  const isMySpin = room.meId === g.spinnerId;
  const isTarget = room.meId === g.targetId;
  const canSpin = (isHost || isMySpin) && !isAnimatingSpin;
  const canChoose = (isHost || isTarget || isMySpin) && !isAnimatingSpin;

  useEffect(() => {
    if ((g.spinId || 0) > lastSpinIdRef.current) {
      lastSpinIdRef.current = g.spinId;
      setIsAnimatingSpin(true);

      const tickIntervals = [160, 340, 540, 780, 1060, 1380, 1740, 2120];
      const timers = tickIntervals.map((ms) =>
        setTimeout(() => sound.tick(), ms)
      );

      const doneTimer = setTimeout(() => {
        setIsAnimatingSpin(false);
        sound.reveal();
        confetti({
          particleCount: 45,
          spread: 55,
          origin: { y: 0.55 },
          colors: ['#f5dba3', '#e4c17a', '#f43f5e'],
        });
      }, 2450);

      return () => {
        timers.forEach(clearTimeout);
        clearTimeout(doneTimer);
      };
    }
  }, [g.spinId]);

  const handleSpin = () => {
    if (!canSpin) return;
    sound.pop();
    sendMsg('bottle_spin');
  };

  const levelLabel = g.level === 'all' ? 'Todo mezclado' : g.level.replace('_', ' ');

  return (
    <div className="space-y-3.5 pb-6">
      {/* Header Banner */}
      <div className="glass-panel overflow-hidden rounded-3xl">
        <div className="flex items-center justify-between gap-2.5 px-3.5 py-2.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <img
              src="/assets/game-bottle.png"
              alt="La Botella"
              className="h-10 w-10 shrink-0 rounded-xl border border-amber-200/25 object-cover"
            />
            <div className="min-w-0">
              <span className="block truncate text-[10px] font-bold uppercase tracking-[0.12em] text-amber-200/80">
                Ronda {g.round || 1} • {levelLabel}
              </span>
              <h2 className="font-display text-base font-bold leading-tight text-white sm:text-lg">
                La Botella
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

      {/* Status Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-200/12 bg-white/[0.03] px-3.5 py-2 text-xs">
        <div className="flex items-center gap-2 text-white/80">
          <span className="text-white/55">Gira:</span>
          {spinner && (
            <span className="inline-flex items-center gap-1 rounded-full border border-amber-200/25 bg-amber-300/10 px-2.5 py-0.5 font-bold text-amber-100">
              {spinner.avatar} {spinner.name} {isMySpin ? '(Tú)' : ''}
            </span>
          )}
        </div>
        <span className="inline-flex items-center gap-1 rounded-full border border-amber-200/20 bg-amber-400/10 px-2.5 py-0.5 text-[11px] font-bold text-amber-200">
          <Flame className="h-3.5 w-3.5 text-amber-300" /> Racha: {g.streak || 0}
        </span>
      </div>

      {/* Circular Luxury Roulette Table */}
      <div className="glass-panel relative mx-auto flex aspect-square w-full max-w-[295px] items-center justify-center rounded-full p-3 shadow-[0_24px_60px_rgba(0,0,0,0.75)]">
        {/* Decorative Astrolabe / Gold Rings */}
        <div className="pointer-events-none absolute inset-3 rounded-full border border-amber-200/20" />
        <div className="pointer-events-none absolute inset-9 rounded-full border border-dashed border-amber-200/15" />
        <div className="pointer-events-none absolute h-24 w-24 rounded-full bg-amber-300/[0.06] blur-xl" />

        {/* Player Seats Around the Circle */}
        {seats.map((p, idx) => {
          const total = Math.max(1, seats.length);
          const angleRad = (idx / total) * 2 * Math.PI - Math.PI / 2;
          const radiusPct = 38.5;
          const leftPct = 50 + radiusPct * Math.cos(angleRad);
          const topPct = 50 + radiusPct * Math.sin(angleRad);
          const isChosen = !isAnimatingSpin && g.phase === 'challenge' && g.targetId === p.id;
          const isCurrentSpinner = g.spinnerId === p.id;

          return (
            <div
              key={p.id}
              style={{ left: `${leftPct}%`, top: `${topPct}%` }}
              className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center"
            >
              <div
                className={`flex h-11 w-11 items-center justify-center rounded-full border text-lg transition-all duration-300 ${
                  isChosen
                    ? 'scale-115 border-amber-300 bg-amber-300/25 shadow-[0_0_22px_rgba(228,193,122,0.65)] ring-2 ring-amber-200/60'
                    : isCurrentSpinner
                    ? 'border-amber-200/45 bg-[#1b1730]'
                    : 'border-white/15 bg-[#121020]/90'
                }`}
              >
                {p.avatar}
              </div>
              <span
                className={`mt-1 max-w-[68px] truncate rounded-full px-2 py-0.5 text-[10px] font-bold backdrop-blur ${
                  isChosen
                    ? 'bg-amber-300 text-slate-950'
                    : 'bg-black/65 text-white/85'
                }`}
              >
                {p.name}
              </span>
            </div>
          );
        })}

        {/* Center Spinning Crystal Bottle */}
        <motion.button
          type="button"
          data-testid="bottle-center-btn"
          onClick={g.phase === 'ready' && canSpin ? handleSpin : undefined}
          disabled={g.phase !== 'ready' || !canSpin}
          animate={{ rotate: g.rotationDeg || 0 }}
          transition={{
            duration: isAnimatingSpin ? 2.4 : 0.4,
            ease: isAnimatingSpin ? [0.12, 0.85, 0.18, 1] : 'easeOut',
          }}
          className={`relative z-10 flex items-center justify-center rounded-full p-2 outline-none touch-manipulation ${
            g.phase === 'ready' && canSpin ? 'cursor-pointer' : 'cursor-default'
          }`}
          aria-label="Botella de cristal"
        >
          <CrystalBottleSVG glowing={isAnimatingSpin || g.phase === 'challenge'} />
        </motion.button>
      </div>

      {/* Action Area Below the Table — Clean Normal Flow, Never Overlapped */}
      {g.phase === 'ready' && (
        <div className="space-y-2 pt-1">
          {canSpin ? (
            <motion.button
              type="button"
              data-testid="bottle-spin-btn"
              whileTap={{ scale: 0.97 }}
              onClick={handleSpin}
              className="btn-champagne flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl py-3.5 text-sm font-extrabold tracking-wide touch-manipulation"
            >
              <RotateCw className="h-4 w-4" /> Girar la Botella
            </motion.button>
          ) : (
            <p className="text-center text-xs text-white/60">
              Esperando a que <b className="text-amber-200">{spinner?.name || 'el turno actual'}</b> gire la botella...
            </p>
          )}
        </div>
      )}

      {g.phase === 'challenge' && (
        <AnimatePresence mode="wait">
          {isAnimatingSpin ? (
            <motion.div
              key="spinning-msg"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="rounded-2xl border border-amber-200/15 bg-white/[0.03] py-3.5 text-center text-xs font-semibold tracking-wider text-amber-200/90"
            >
              ✨ Girando sobre la mesa...
            </motion.div>
          ) : (
            <motion.div
              key="challenge-card"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="glass-panel space-y-3.5 rounded-3xl p-4"
            >
              <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-2.5">
                <div className="text-xs text-white/75">
                  La botella señaló a{' '}
                  <span className="font-extrabold text-amber-200">
                    {target?.avatar} {target?.name}
                  </span>
                </div>
                <span className="rounded-full border border-amber-200/25 bg-amber-300/10 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-200">
                  {g.choice ? g.choice : 'Elige destino'}
                </span>
              </div>

              {!g.choice ? (
                <div className="space-y-2.5">
                  <p className="text-center text-xs text-white/70">
                    {canChoose
                      ? `${target?.name || 'Elegido/a'}, selecciona Verdad, Reto o Prenda:`
                      : `Esperando la elección de ${target?.name || 'la persona señalada'}...`}
                  </p>
                  <div className="grid grid-cols-3 gap-2">
                    <motion.button
                      type="button"
                      data-testid="bottle-choice-verdad"
                      whileTap={{ scale: 0.96 }}
                      disabled={!canChoose}
                      onClick={() => {
                        sound.pop();
                        sendMsg('bottle_choose', { choice: 'verdad' });
                      }}
                      className="flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-2xl border border-sky-300/30 bg-sky-500/15 py-2 text-xs font-extrabold text-sky-100 disabled:opacity-45 touch-manipulation"
                    >
                      <ShieldQuestion className="h-4 w-4 text-sky-300" />
                      Verdad
                    </motion.button>

                    <motion.button
                      type="button"
                      data-testid="bottle-choice-reto"
                      whileTap={{ scale: 0.96 }}
                      disabled={!canChoose}
                      onClick={() => {
                        sound.pop();
                        sendMsg('bottle_choose', { choice: 'reto' });
                      }}
                      className="flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-2xl border border-rose-300/35 bg-rose-500/15 py-2 text-xs font-extrabold text-rose-100 disabled:opacity-45 touch-manipulation"
                    >
                      <Zap className="h-4 w-4 text-rose-300" />
                      Reto
                    </motion.button>

                    <motion.button
                      type="button"
                      data-testid="bottle-choice-prenda"
                      whileTap={{ scale: 0.96 }}
                      disabled={!canChoose}
                      onClick={() => {
                        sound.pop();
                        sendMsg('bottle_choose', { choice: 'prenda' });
                      }}
                      className="flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-2xl border border-amber-200/30 bg-amber-400/15 py-2 text-xs font-extrabold text-amber-100 disabled:opacity-45 touch-manipulation"
                    >
                      <Wine className="h-4 w-4 text-amber-300" />
                      Prenda
                    </motion.button>
                  </div>
                </div>
              ) : (
                <div className="space-y-3.5">
                  <div className="relative rounded-2xl border border-amber-200/20 bg-black/35 p-4 text-center">
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-[0.18em] text-amber-200/75">
                      <Sparkles className="h-3 w-3" /> {g.choice}
                    </span>
                    <p className="font-display mt-2 text-base font-bold leading-relaxed text-white sm:text-lg">
                      {g.prompts?.[g.choice] || ''}
                    </p>
                  </div>

                  {canChoose ? (
                    <div className="grid grid-cols-2 gap-2.5">
                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.97 }}
                        onClick={() => {
                          sound.alert();
                          sendMsg('bottle_next', { skipped: true });
                        }}
                        className="flex min-h-[46px] items-center justify-center gap-1.5 rounded-2xl border border-white/15 bg-white/[0.06] py-3 text-xs font-bold text-white/80 hover:bg-white/10 touch-manipulation"
                      >
                        <Wine className="h-3.5 w-3.5 text-rose-300" /> Pasó (Prenda)
                      </motion.button>

                      <motion.button
                        type="button"
                        data-testid="bottle-complete-btn"
                        whileTap={{ scale: 0.97 }}
                        onClick={() => {
                          sound.flip();
                          sendMsg('bottle_next', { skipped: false });
                        }}
                        className="btn-champagne flex min-h-[46px] items-center justify-center gap-1.5 rounded-2xl py-3 text-xs font-extrabold touch-manipulation"
                      >
                        <Check className="h-4 w-4" /> ¡Cumplido! (+1 pt)
                      </motion.button>
                    </div>
                  ) : (
                    <p className="text-center text-xs text-white/55">
                      Esperando confirmación para el siguiente giro...
                    </p>
                  )}
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      )}
    </div>
  );
}
