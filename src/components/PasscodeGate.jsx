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
      }, 240);
      return;
    }

    sound.alert();
    setError('Clave incorrecta. Solicítala al anfitrión.');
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
    <div className="relative flex min-h-[100dvh] w-full flex-col justify-between overflow-x-hidden bg-[#07070d] px-4 pt-safe pb-safe text-white">
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="animate-blob absolute -left-24 -top-24 h-72 w-72 rounded-full bg-amber-500/10 blur-3xl" />
        <div className="animate-blob absolute -right-24 top-1/3 h-72 w-72 rounded-full bg-rose-500/10 blur-3xl" />
      </div>

      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
        className="relative z-10 mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-3"
      >
        <div className="glass-panel overflow-hidden rounded-3xl">
          <div className="relative aspect-[16/9] w-full overflow-hidden bg-[#100e1c]">
            <img
              src="/assets/gate-hero.png"
              alt="Bóveda privada CHISPA"
              className="h-full w-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0d0c18] via-[#0d0c18]/35 to-transparent" />

            <div className="absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-full border border-amber-200/30 bg-black/60 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.18em] text-amber-200 backdrop-blur-md">
              <Lock className="h-3 w-3 text-amber-300" /> Private Club
            </div>

            <div className="absolute bottom-3 left-4 right-4 flex items-end justify-between gap-3">
              <div>
                <h1 className="font-display text-xl font-bold tracking-tight text-white sm:text-2xl">
                  CHISPA Lounge
                </h1>
                <p className="text-xs text-white/70">
                  Ingresa el código de invitación de 6 dígitos
                </p>
              </div>
            </div>
          </div>

          <form onSubmit={handleFormSubmit} className="space-y-3 p-4">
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
                    className={`flex h-11 items-center justify-center rounded-2xl border text-base font-bold transition-all ${
                      char
                        ? 'border-amber-300/70 bg-amber-300/15 text-amber-100 shadow-[0_0_16px_rgba(228,193,122,0.2)]'
                        : isActive
                        ? 'border-amber-200/45 bg-white/[0.07] text-white/40'
                        : 'border-white/12 bg-black/40 text-white/25'
                    }`}
                  >
                    {char ? '●' : '•'}
                  </div>
                );
              })}
            </motion.div>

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
                placeholder="Código de 6 dígitos"
                className="h-11 min-w-0 flex-1 rounded-2xl border border-white/15 bg-black/45 px-3.5 text-center text-sm font-bold tracking-[0.26em] text-white placeholder:tracking-normal placeholder:font-medium placeholder:text-white/35 outline-none transition focus:border-amber-300/60"
              />
              <motion.button
                type="submit"
                data-testid="passcode-submit"
                whileTap={{ scale: 0.96 }}
                disabled={unlocking}
                className="btn-champagne flex h-11 shrink-0 items-center justify-center gap-1.5 rounded-2xl px-4 text-sm font-extrabold touch-manipulation disabled:opacity-60"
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
                  className="rounded-2xl border border-rose-400/40 bg-rose-500/15 px-3 py-2 text-center text-xs font-bold text-rose-200"
                >
                  {error}
                </motion.div>
              ) : (
                <motion.div
                  key="gate-hint"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="flex items-center justify-center gap-1.5 text-[11px] text-white/50"
                >
                  <Sparkles className="h-3.5 w-3.5 text-amber-300" />
                  <span>Ingresa la clave con el teclado táctil</span>
                </motion.div>
              )}
            </AnimatePresence>

            <div className="grid grid-cols-3 gap-2 pt-0.5">
              {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
                <motion.button
                  key={digit}
                  type="button"
                  whileTap={{ scale: 0.94 }}
                  onClick={() => handleDigitPress(digit)}
                  className="flex h-11 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.04] text-lg font-bold text-white transition hover:bg-white/10 active:bg-amber-300/20 touch-manipulation"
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
                className="flex h-11 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.03] text-[11px] font-bold uppercase tracking-wider text-white/55 hover:bg-white/10 touch-manipulation"
              >
                Limpiar
              </motion.button>
              <motion.button
                type="button"
                whileTap={{ scale: 0.94 }}
                onClick={() => handleDigitPress('0')}
                className="flex h-11 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.04] text-lg font-bold text-white transition hover:bg-white/10 active:bg-amber-300/20 touch-manipulation"
              >
                0
              </motion.button>
              <motion.button
                type="button"
                aria-label="Borrar dígito"
                whileTap={{ scale: 0.94 }}
                onClick={handleBackspace}
                className="flex h-11 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.04] text-white/80 transition hover:bg-white/10 active:bg-rose-500/20 touch-manipulation"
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
