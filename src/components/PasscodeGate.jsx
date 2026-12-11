import React, { useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Lock, Delete, ArrowRight, ShieldCheck, Sparkles } from 'lucide-react';
import { sound } from '../utils/sound';

const ACCESS_CODE = '030804';

export default function PasscodeGate({ onUnlock }) {
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [shakeKey, setShakeKey] = useState(0);
  const [unlocking, setUnlocking] = useState(false);
  const inputRef = useRef(null);

  const handleValidate = (codeToCheck) => {
    const clean = String(codeToCheck || '').replace(/\D/g, '').slice(0, 6);
    if (clean === ACCESS_CODE) {
      sound.win();
      setError('');
      setUnlocking(true);
      try {
        localStorage.setItem('chispa_access_v1', ACCESS_CODE);
      } catch {
        // ignore storage quota errors
      }
      setTimeout(() => {
        onUnlock?.();
      }, 260);
      return;
    }

    sound.alert();
    setError('Clave incorrecta. Pídesela al anfitrión.');
    setShakeKey((k) => k + 1);
    setPin('');
  };

  const handleFormSubmit = (e) => {
    e.preventDefault();
    handleValidate(pin);
  };

  const handleDigitPress = (digit) => {
    if (unlocking) return;
    setError('');
    if (pin.length >= 6) return;
    sound.tick();
    setPin((prev) => (prev + digit).slice(0, 6));
  };

  const handleBackspace = () => {
    if (unlocking) return;
    setError('');
    if (!pin.length) return;
    sound.pop();
    setPin((prev) => prev.slice(0, -1));
  };

  const handleInputChange = (e) => {
    if (unlocking) return;
    setError('');
    const digitsOnly = e.target.value.replace(/\D/g, '').slice(0, 6);
    setPin(digitsOnly);
  };

  return (
    <div className="relative flex min-h-[100dvh] w-full flex-col justify-between overflow-x-hidden bg-[#090914] px-4 pt-safe pb-safe text-white">
      {/* Ambient neon glows */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="animate-blob absolute -left-24 -top-24 h-72 w-72 rounded-full bg-fuchsia-600/25 blur-3xl" />
        <div className="animate-blob absolute -right-24 top-1/3 h-72 w-72 rounded-full bg-cyan-500/20 blur-3xl" />
        <div className="animate-blob absolute bottom-0 left-1/4 h-64 w-64 rounded-full bg-amber-500/15 blur-3xl" />
      </div>

      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
        className="relative z-10 mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-3"
      >
        {/* Hero VIP Banner */}
        <div className="glass-panel overflow-hidden rounded-3xl">
          <div className="relative aspect-[16/9] w-full overflow-hidden bg-[#131129]">
            <img
              src="/assets/gate-hero.png"
              alt="Bóveda privada CHISPA"
              className="h-full w-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0f0d22] via-[#0f0d22]/35 to-transparent" />

            <div className="absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-full border border-amber-300/35 bg-black/55 px-3 py-1 text-[11px] font-bold tracking-wide text-amber-200 backdrop-blur-md">
              <Lock className="h-3 w-3 text-amber-300" /> VIP PARTY ACCESS
            </div>

            <div className="absolute bottom-2.5 left-3 right-3 flex items-end justify-between gap-3">
              <div>
                <h1 className="font-display text-xl font-extrabold tracking-tight text-white drop-shadow sm:text-2xl">
                  Acceso Privado CHISPA
                </h1>
                <p className="text-xs text-white/75">
                  Ingresa la clave secreta de 6 dígitos para entrar
                </p>
              </div>
              <motion.img
                src="/assets/chispa-mascot.png"
                alt="Mascota CHISPA"
                animate={{ y: [0, -4, 0] }}
                transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }}
                className="h-14 w-14 shrink-0 rounded-2xl border border-white/20 bg-[#131129]/80 object-contain p-1 shadow-xl"
              />
            </div>
          </div>

          <form onSubmit={handleFormSubmit} className="space-y-3.5 p-4">
            {/* 6 PIN Slots */}
            <motion.div
              key={shakeKey}
              animate={shakeKey > 0 ? { x: [0, -10, 10, -8, 8, -4, 4, 0] } : {}}
              transition={{ duration: 0.42 }}
              onClick={() => inputRef.current?.focus()}
              className="grid grid-cols-6 gap-2"
            >
              {[0, 1, 2, 3, 4, 5].map((idx) => {
                const char = pin[idx] || '';
                const isActive = idx === pin.length && pin.length < 6;
                return (
                  <div
                    key={idx}
                    className={`flex h-12 items-center justify-center rounded-2xl border text-lg font-black transition-all ${
                      char
                        ? 'border-fuchsia-400/70 bg-fuchsia-500/20 text-white shadow-[0_0_18px_rgba(217,70,239,0.28)]'
                        : isActive
                        ? 'border-cyan-400/60 bg-white/10 text-white/40 ring-2 ring-cyan-400/20'
                        : 'border-white/15 bg-black/35 text-white/30'
                    }`}
                  >
                    {char ? '●' : '•'}
                  </div>
                );
              })}
            </motion.div>

            {/* Accessible focusable input synced with PIN slots */}
            <div className="flex items-center gap-2">
              <input
                ref={inputRef}
                data-testid="passcode-input"
                type="password"
                inputMode="numeric"
                pattern="[0-9]*"
                autoComplete="one-time-code"
                aria-label="Clave de acceso"
                maxLength={6}
                value={pin}
                onChange={handleInputChange}
                placeholder="Clave de 6 dígitos"
                className="h-11 min-w-0 flex-1 rounded-2xl border border-white/15 bg-black/40 px-3.5 text-center text-sm font-bold tracking-[0.28em] text-white placeholder:tracking-normal placeholder:font-medium placeholder:text-white/40 outline-none transition focus:border-fuchsia-400 focus:ring-2 focus:ring-fuchsia-500/25"
              />
              <motion.button
                type="submit"
                data-testid="passcode-submit"
                whileTap={{ scale: 0.96 }}
                disabled={unlocking}
                className="flex h-11 shrink-0 items-center justify-center gap-1.5 rounded-2xl bg-gradient-to-r from-amber-400 via-pink-500 to-violet-600 px-4 text-sm font-extrabold text-white shadow-lg shadow-pink-500/25 touch-manipulation disabled:opacity-60"
              >
                {unlocking ? (
                  <>
                    <ShieldCheck className="h-4 w-4" /> Listo
                  </>
                ) : (
                  <>
                    Entrar <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </motion.button>
            </div>

            <AnimatePresence mode="wait">
              {error ? (
                <motion.div
                  key="gate-error"
                  data-testid="passcode-error"
                  role="alert"
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  className="rounded-2xl border border-rose-400/45 bg-rose-500/15 px-3 py-2 text-center text-xs font-bold text-rose-200"
                >
                  {error}
                </motion.div>
              ) : (
                <motion.div
                  key="gate-hint"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="flex items-center justify-center gap-1.5 text-[11px] font-medium text-white/55"
                >
                  <Sparkles className="h-3.5 w-3.5 text-fuchsia-300" />
                  <span>Usa el teclado numérico o escribe la clave</span>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Tactile Numeric Keypad */}
            <div className="grid grid-cols-3 gap-2 pt-0.5">
              {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
                <motion.button
                  key={digit}
                  type="button"
                  whileTap={{ scale: 0.94 }}
                  onClick={() => handleDigitPress(digit)}
                  className="flex h-12 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.06] text-lg font-extrabold text-white shadow-inner transition hover:bg-white/12 active:bg-fuchsia-500/25 touch-manipulation"
                >
                  {digit}
                </motion.button>
              ))}
              <motion.button
                type="button"
                whileTap={{ scale: 0.94 }}
                onClick={() => {
                  sound.pop();
                  setError('');
                  setPin('');
                }}
                className="flex h-12 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.04] text-xs font-bold uppercase tracking-wider text-white/65 hover:bg-white/10 touch-manipulation"
              >
                Limpiar
              </motion.button>
              <motion.button
                type="button"
                whileTap={{ scale: 0.94 }}
                onClick={() => handleDigitPress('0')}
                className="flex h-12 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.06] text-lg font-extrabold text-white shadow-inner transition hover:bg-white/12 active:bg-fuchsia-500/25 touch-manipulation"
              >
                0
              </motion.button>
              <motion.button
                type="button"
                aria-label="Borrar dígito"
                whileTap={{ scale: 0.94 }}
                onClick={handleBackspace}
                className="flex h-12 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.06] text-white/85 transition hover:bg-white/12 active:bg-rose-500/25 touch-manipulation"
              >
                <Delete className="h-5 w-5" />
              </motion.button>
            </div>
          </form>
        </div>
      </motion.div>
    </div>
  );
}
