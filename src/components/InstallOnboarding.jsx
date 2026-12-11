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
    <div className="relative flex min-h-[100dvh] w-full flex-col justify-between overflow-x-hidden bg-[#07070d] px-4 pt-safe pb-safe text-white">
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="animate-blob absolute -left-24 -top-24 h-72 w-72 rounded-full bg-amber-500/10 blur-3xl" />
        <div className="animate-blob absolute -right-24 top-1/3 h-72 w-72 rounded-full bg-rose-500/10 blur-3xl" />
      </div>

      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
        className="relative z-10 mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-3.5 py-3"
      >
        <div className="glass-panel overflow-hidden rounded-3xl">
          <div className="relative aspect-[16/9] w-full overflow-hidden bg-[#100e1c]">
            <img
              src="/assets/install-guide.png"
              alt="Instala CHISPA en Android o iPhone"
              className="h-full w-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0d0c18] via-[#0d0c18]/35 to-transparent" />

            <div className="absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-full border border-amber-200/30 bg-black/60 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-amber-200 backdrop-blur-md">
              <Sparkles className="h-3 w-3 text-amber-300" /> iPhone & Android • Sin tiendas
            </div>

            <div className="absolute bottom-3 left-4 right-4 flex items-end justify-between gap-2">
              <div>
                <h1 className="font-display text-xl font-bold leading-tight text-white">
                  Experiencia CHISPA
                </h1>
                <p className="text-xs text-white/70">
                  Instálala a pantalla completa o entra directo desde el navegador
                </p>
              </div>
            </div>
          </div>

          <div className="space-y-3.5 p-4">
            {env.isInAppBrowser && (
              <div className="flex items-start gap-2.5 rounded-2xl border border-amber-300/35 bg-amber-500/10 p-3 text-xs text-amber-100">
                <ExternalLink className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
                <div>
                  <div className="font-bold">Navegador interno detectado</div>
                  <p className="mt-0.5 text-[11px] text-amber-100/80">
                    Abre este enlace en Chrome o Safari si deseas añadir el ícono a tu inicio.
                  </p>
                </div>
              </div>
            )}

            <div
              role="tablist"
              aria-label="Plataforma de instalación"
              className="grid grid-cols-2 gap-1.5 rounded-2xl border border-white/10 bg-black/40 p-1"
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
                className={`flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl text-xs font-bold transition touch-manipulation ${
                  platform === 'android'
                    ? 'bg-amber-300 text-slate-950 shadow'
                    : 'text-white/65 hover:text-white'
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
                className={`flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl text-xs font-bold transition touch-manipulation ${
                  platform === 'iphone'
                    ? 'bg-amber-300 text-slate-950 shadow'
                    : 'text-white/65 hover:text-white'
                }`}
              >
                <Share className="h-4 w-4" /> iPhone
              </button>
            </div>

            <AnimatePresence mode="wait">
              {platform === 'android' ? (
                <motion.div
                  key="panel-android"
                  initial={{ opacity: 0, x: -8 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 8 }}
                  transition={{ duration: 0.18 }}
                  className="space-y-3"
                >
                  {installPrompt && (
                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.97 }}
                      onClick={handleInstallClick}
                      className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-2xl border border-amber-200/35 bg-amber-300/15 px-4 py-3 text-xs font-extrabold text-amber-100 touch-manipulation"
                    >
                      <Download className="h-4 w-4" /> Instalar App en Android
                    </motion.button>
                  )}

                  {installedMsg && (
                    <div className="flex items-center justify-center gap-2 rounded-2xl border border-emerald-400/40 bg-emerald-500/15 px-3 py-2 text-xs font-bold text-emerald-200">
                      <CheckCircle2 className="h-4 w-4" /> CHISPA añadida a tu pantalla
                    </div>
                  )}

                  <div className="space-y-2 rounded-2xl border border-white/10 bg-white/[0.03] p-3.5">
                    <div className="text-[10px] font-bold uppercase tracking-[0.15em] text-amber-200/80">
                      Acceso directo en Android (3 pasos)
                    </div>
                    <div className="space-y-2 text-xs text-white/80">
                      <div className="flex items-center gap-2.5">
                        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-amber-300/15 text-[10px] font-bold text-amber-200">
                          1
                        </span>
                        <span>Abre este enlace en <b>Google Chrome</b>.</span>
                      </div>
                      <div className="flex items-center gap-2.5">
                        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-amber-300/15 text-[10px] font-bold text-amber-200">
                          2
                        </span>
                        <span>
                          Toca el menú <MoreVertical className="mx-0.5 inline-block h-3.5 w-3.5 align-text-bottom text-amber-200" /> arriba a la derecha.
                        </span>
                      </div>
                      <div className="flex items-center gap-2.5">
                        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-amber-300/15 text-[10px] font-bold text-amber-200">
                          3
                        </span>
                        <span>
                          Elige <b>“Instalar aplicación”</b> o <b>“Añadir a pantalla de inicio”</b>.
                        </span>
                      </div>
                    </div>
                  </div>
                </motion.div>
              ) : (
                <motion.div
                  key="panel-iphone"
                  initial={{ opacity: 0, x: 8 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -8 }}
                  transition={{ duration: 0.18 }}
                  className="space-y-3"
                >
                  <div className="space-y-2 rounded-2xl border border-white/10 bg-white/[0.03] p-3.5">
                    <div className="text-[10px] font-bold uppercase tracking-[0.15em] text-amber-200/80">
                      Acceso directo en iPhone con Safari (3 pasos)
                    </div>
                    <div className="space-y-2 text-xs text-white/80">
                      <div className="flex items-center gap-2.5">
                        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-amber-300/15 text-[10px] font-bold text-amber-200">
                          1
                        </span>
                        <span>Abre este enlace en <b>Safari</b>.</span>
                      </div>
                      <div className="flex items-center gap-2.5">
                        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-amber-300/15 text-[10px] font-bold text-amber-200">
                          2
                        </span>
                        <span>
                          Toca <b>Compartir</b> <Share className="mx-0.5 inline-block h-3.5 w-3.5 align-text-bottom text-amber-200" /> en la barra inferior.
                        </span>
                      </div>
                      <div className="flex items-center gap-2.5">
                        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-amber-300/15 text-[10px] font-bold text-amber-200">
                          3
                        </span>
                        <span>
                          Toca <b>“Añadir a pantalla de inicio”</b> <PlusSquare className="mx-0.5 inline-block h-3.5 w-3.5 align-text-bottom text-amber-200" />.
                        </span>
                      </div>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            <motion.button
              type="button"
              data-testid="play-web-btn"
              whileTap={{ scale: 0.97 }}
              onClick={() => {
                sound.pop();
                onPlayWeb?.();
              }}
              className="btn-champagne flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl px-4 py-3.5 text-sm font-extrabold touch-manipulation"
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
