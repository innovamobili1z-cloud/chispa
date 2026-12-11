import React, { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Download,
  Share,
  MoreVertical,
  PlusSquare,
  Globe,
  ExternalLink,
  ArrowRight,
  Sparkles,
  CheckCircle2,
  Smartphone,
} from 'lucide-react';
import { sound } from '../utils/sound';

function detectEnvironment() {
  if (typeof navigator === 'undefined') {
    return { isIOS: false, isInAppBrowser: false };
  }
  const ua = navigator.userAgent || '';
  const isIOS =
    /iPad|iPhone|iPod/.test(ua) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const isInAppBrowser = /WhatsApp|Instagram|FBAN|FBAV|FB_IAB|Line|TikTok|MicroMessenger/i.test(ua);
  return { isIOS, isInAppBrowser };
}

export default function InstallOnboarding({
  installPrompt,
  onTriggerInstall,
  onPlayWeb,
  pendingRoomCode,
}) {
  const env = useMemo(() => detectEnvironment(), []);
  const [platform, setPlatform] = useState(() => (env.isIOS ? 'iphone' : 'android'));
  const [installedMsg, setInstalledMsg] = useState(false);

  const handleInstallClick = async () => {
    if (!installPrompt) return;
    sound.pop();
    const accepted = await onTriggerInstall?.();
    if (accepted) {
      sound.win();
      setInstalledMsg(true);
    }
  };

  return (
    <div className="relative flex min-h-[100dvh] w-full flex-col justify-between overflow-x-hidden bg-[#090914] px-4 pt-safe pb-safe text-white">
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="animate-blob absolute -left-24 -top-24 h-72 w-72 rounded-full bg-fuchsia-600/20 blur-3xl" />
        <div className="animate-blob absolute -right-24 top-1/3 h-72 w-72 rounded-full bg-cyan-500/20 blur-3xl" />
      </div>

      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
        className="relative z-10 mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-3.5 py-3"
      >
        {/* Hero Card */}
        <div className="glass-panel overflow-hidden rounded-3xl">
          <div className="relative aspect-[16/9] w-full overflow-hidden bg-[#131129]">
            <img
              src="/assets/install-guide.png"
              alt="Instala CHISPA en Android o iPhone"
              className="h-full w-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0f0d22] via-[#0f0d22]/30 to-transparent" />

            <div className="absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-full border border-emerald-400/35 bg-black/55 px-3 py-1 text-[11px] font-bold text-emerald-200 backdrop-blur-md">
              <Sparkles className="h-3 w-3 text-emerald-300" /> Gratis • Sin App Store ni Play Store
            </div>

            <div className="absolute bottom-2.5 left-3 right-3 flex items-end justify-between gap-2">
              <div>
                <h1 className="font-display text-xl font-extrabold leading-tight text-white">
                  Lleva CHISPA como App
                </h1>
                <p className="text-xs text-white/75">
                  Acceso directo a pantalla completa o juega directo en la web
                </p>
              </div>
              <img
                src="/assets/chispa-mascot.png"
                alt="CHISPA"
                className="h-12 w-12 shrink-0 rounded-2xl border border-white/20 bg-[#131129]/80 object-contain p-1"
              />
            </div>
          </div>

          <div className="space-y-3.5 p-4">
            {env.isInAppBrowser && (
              <div className="flex items-start gap-2.5 rounded-2xl border border-amber-400/40 bg-amber-500/15 p-3 text-xs text-amber-100">
                <ExternalLink className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
                <div>
                  <div className="font-bold">Estás en un navegador interno</div>
                  <p className="mt-0.5 text-[11px] text-amber-100/85">
                    Abre este link en Chrome o Safari para instalar la app en tu pantalla de inicio.
                  </p>
                </div>
              </div>
            )}

            {/* Platform Tabs */}
            <div
              role="tablist"
              aria-label="Plataforma de instalación"
              className="grid grid-cols-2 gap-1.5 rounded-2xl border border-white/10 bg-black/35 p-1"
            >
              <button
                type="button"
                role="tab"
                aria-selected={platform === 'android'}
                data-testid="tab-android"
                onClick={() => {
                  sound.pop();
                  setPlatform('android');
                }}
                className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl text-xs font-extrabold transition touch-manipulation ${
                  platform === 'android'
                    ? 'bg-gradient-to-r from-emerald-500 to-teal-500 text-slate-950 shadow-lg'
                    : 'text-white/70 hover:text-white'
                }`}
              >
                <Smartphone className="h-4 w-4" /> Android
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={platform === 'iphone'}
                data-testid="tab-iphone"
                onClick={() => {
                  sound.pop();
                  setPlatform('iphone');
                }}
                className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl text-xs font-extrabold transition touch-manipulation ${
                  platform === 'iphone'
                    ? 'bg-gradient-to-r from-sky-400 to-indigo-500 text-slate-950 shadow-lg'
                    : 'text-white/70 hover:text-white'
                }`}
              >
                <Share className="h-4 w-4" /> iPhone
              </button>
            </div>

            <AnimatePresence mode="wait">
              {platform === 'android' ? (
                <motion.div
                  key="panel-android"
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 10 }}
                  transition={{ duration: 0.2 }}
                  className="space-y-3"
                >
                  {installPrompt && (
                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.97 }}
                      onClick={handleInstallClick}
                      className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-400 to-teal-500 px-4 py-3 text-sm font-black text-slate-950 shadow-lg shadow-emerald-500/25 touch-manipulation"
                    >
                      <Download className="h-4 w-4" /> Instalar App / Acceso directo en Android
                    </motion.button>
                  )}

                  {installedMsg && (
                    <div className="flex items-center justify-center gap-2 rounded-2xl border border-emerald-400/40 bg-emerald-500/15 px-3 py-2 text-xs font-bold text-emerald-200">
                      <CheckCircle2 className="h-4 w-4" /> ¡CHISPA añadida a tu pantalla!
                    </div>
                  )}

                  <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-3.5 space-y-2.5">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-300">
                      {installPrompt
                        ? 'O sigue estos 3 pasos en Chrome:'
                        : 'Cómo crear acceso directo en Android (3 pasos):'}
                    </div>
                    <div className="space-y-2 text-xs text-white/85">
                      <div className="flex items-center gap-2.5">
                        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-500/20 text-[11px] font-black text-emerald-300">
                          1
                        </span>
                        <span>Abre este enlace en <b>Google Chrome</b> o Edge.</span>
                      </div>
                      <div className="flex items-center gap-2.5">
                        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-500/20 text-[11px] font-black text-emerald-300">
                          2
                        </span>
                        <span>
                          Toca el menú <MoreVertical className="mx-0.5 inline-block h-3.5 w-3.5 align-text-bottom text-emerald-300" /> arriba a la derecha.
                        </span>
                      </div>
                      <div className="flex items-center gap-2.5">
                        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-500/20 text-[11px] font-black text-emerald-300">
                          3
                        </span>
                        <span>
                          Toca <b>“Instalar aplicación”</b> o <b>“Añadir a pantalla de inicio”</b>.
                        </span>
                      </div>
                    </div>
                  </div>
                </motion.div>
              ) : (
                <motion.div
                  key="panel-iphone"
                  initial={{ opacity: 0, x: 10 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -10 }}
                  transition={{ duration: 0.2 }}
                  className="space-y-3"
                >
                  <div className="rounded-2xl border border-sky-400/25 bg-sky-500/10 p-3.5 space-y-2.5">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-sky-300">
                      Cómo instalar en iPhone con Safari (3 pasos):
                    </div>
                    <div className="space-y-2.5 text-xs text-white/85">
                      <div className="flex items-center gap-2.5">
                        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-sky-500/20 text-[11px] font-black text-sky-300">
                          1
                        </span>
                        <span>Abre este enlace en <b>Safari</b> (el navegador de iPhone).</span>
                      </div>
                      <div className="flex items-center gap-2.5">
                        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-sky-500/20 text-[11px] font-black text-sky-300">
                          2
                        </span>
                        <span>
                          Toca <b>Compartir</b> <Share className="mx-0.5 inline-block h-3.5 w-3.5 align-text-bottom text-sky-300" /> en la barra inferior.
                        </span>
                      </div>
                      <div className="flex items-center gap-2.5">
                        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-sky-500/20 text-[11px] font-black text-sky-300">
                          3
                        </span>
                        <span>
                          Elige <b>“Añadir a pantalla de inicio”</b> <PlusSquare className="mx-0.5 inline-block h-3.5 w-3.5 align-text-bottom text-sky-300" /> y toca <b>Añadir</b>.
                        </span>
                      </div>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Primary Direct Web CTA */}
            <motion.button
              type="button"
              data-testid="play-web-btn"
              whileTap={{ scale: 0.97 }}
              onClick={() => {
                sound.pop();
                onPlayWeb?.();
              }}
              className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-amber-400 via-pink-500 to-violet-600 px-4 py-3.5 text-base font-black text-white shadow-xl shadow-pink-500/25 touch-manipulation"
            >
              <Globe className="h-4 w-4" />
              {pendingRoomCode
                ? `Jugar ahora en la web (Sala ${pendingRoomCode})`
                : 'Jugar ahora en la web'}
              <ArrowRight className="h-4 w-4" />
            </motion.button>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
