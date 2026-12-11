import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { QRCodeSVG } from 'qrcode.react';
import {
  Volume2,
  VolumeX,
  Copy,
  Check,
  QrCode,
  Users,
  Sparkles,
  Smartphone,
  Play,
  LogOut,
  Share2,
  RotateCcw,
  Crown,
  AlertTriangle,
  Globe,
  Clock,
  MessageSquarePlus,
} from 'lucide-react';
import { sound } from './utils/sound';
import {
  checkHealth,
  createRoom as apiCreateRoom,
  joinRoom as apiJoinRoom,
  leaveRoom as apiLeaveRoom,
  sendReaction as apiSendReaction,
  sendGameAction as apiSendGameAction,
  createRoomPoller,
} from './lib/apiClient';
import PasscodeGate from './components/PasscodeGate';
import InstallOnboarding from './components/InstallOnboarding';
import FloatingReactions from './components/FloatingReactions';
import ImpostorGame from './components/ImpostorGame';
import ConfessionsGame from './components/ConfessionsGame';
import CardsGame from './components/CardsGame';
import BottleGame from './components/BottleGame';

const AVATARS = ['🥂', '👑', '😎', '🦊', '🔥', '✨', '🎭', '🦋', '🪩', '💎', '🐯', '🍷'];
const COLORS = ['#e4c17a', '#f43f5e', '#a78bfa', '#38bdf8', '#34d399', '#fb923c'];
const ACCESS_KEY = 'chispa_access_v1';
const ACCESS_CODE = '030804';

function getPlayerId() {
  let id = localStorage.getItem('chispa_player_id');
  if (!id) {
    id = Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
    localStorage.setItem('chispa_player_id', id);
  }
  return id;
}

function checkIsStandalone() {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia?.('(display-mode: standalone)')?.matches === true ||
    window.navigator?.standalone === true
  );
}

export default function App() {
  const [stage, setStage] = useState(() => {
    try {
      return localStorage.getItem(ACCESS_KEY) === ACCESS_CODE ? 'app' : 'gate';
    } catch {
      return 'gate';
    }
  });

  const [name, setName] = useState(() => localStorage.getItem('chispa_name') || '');
  const [avatar, setAvatar] = useState(() => localStorage.getItem('chispa_avatar') || '🥂');
  const [color, setColor] = useState(() => localStorage.getItem('chispa_color') || '#e4c17a');
  const [joinCode, setJoinCode] = useState(() => {
    const params = new URLSearchParams(window.location.search);
    return (params.get('room') || '').toUpperCase().slice(0, 4);
  });

  const [room, setRoom] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [muted, setMuted] = useState(() => sound.muted);
  const [copied, setCopied] = useState(false);
  const [showQR, setShowQR] = useState(false);
  const [reactions, setReactions] = useState([]);
  const [health, setHealth] = useState(null);
  const [installPrompt, setInstallPrompt] = useState(null);
  const [isStandalone, setIsStandalone] = useState(() => checkIsStandalone());

  // Game config state for host
  const [cardsLevel, setCardsLevel] = useState('all');
  const [bottleLevel, setBottleLevel] = useState('previa');
  const [impostorCategory, setImpostorCategory] = useState('all');
  const [impostorHint, setImpostorHint] = useState(true);
  const [impostorCount, setImpostorCount] = useState(1);
  const [impostorTimer, setImpostorTimer] = useState(90);
  const [confessionLevel, setConfessionLevel] = useState('previa');
  const [customPrompt, setCustomPrompt] = useState('');

  const pollerRef = useRef(null);
  const prevPlayersCountRef = useRef(0);
  const playerId = useMemo(() => getPlayerId(), []);

  useEffect(() => {
    checkHealth().then((data) => {
      if (data) setHealth(data);
    });

    const onBeforeInstall = (e) => {
      e.preventDefault();
      setInstallPrompt(e);
    };
    const onAppInstalled = () => {
      setInstallPrompt(null);
      setIsStandalone(true);
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onAppInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onAppInstalled);
    };
  }, []);

  useEffect(() => {
    if (pollerRef.current) {
      pollerRef.current.stop();
      pollerRef.current = null;
    }

    if (!room?.code) {
      prevPlayersCountRef.current = 0;
      return;
    }

    prevPlayersCountRef.current = room.players?.length || 0;

    const poller = createRoomPoller({
      code: room.code,
      playerId,
      initialVersion: room.version,
      onRoom: (nextRoom) => {
        const nextCount = nextRoom.players?.length || 0;
        if (nextCount > prevPlayersCountRef.current) {
          sound.join();
        }
        prevPlayersCountRef.current = nextCount;
        setRoom(nextRoom);
      },
      onReactions: (freshList) => {
        const items = freshList.map((r) => ({
          ...r,
          x: Math.floor(14 + Math.random() * 72),
        }));
        setReactions((prev) => [...prev.slice(-16), ...items]);
        setTimeout(() => {
          const ids = new Set(items.map((i) => i.id));
          setReactions((prev) => prev.filter((r) => !ids.has(r.id)));
        }, 2300);
      },
      onError: (err) => {
        if (err?.status === 404) {
          setError('La sala expiró o ya no existe.');
          setRoom(null);
        }
      },
    });

    pollerRef.current = poller;
    return () => {
      poller.stop();
      if (pollerRef.current === poller) {
        pollerRef.current = null;
      }
    };
  }, [room?.code, playerId]);

  const syncUrlRoom = (code) => {
    const url = new URL(window.location.href);
    if (code) {
      url.searchParams.set('room', code);
    } else {
      url.searchParams.delete('room');
    }
    window.history.replaceState({}, '', url.toString());
  };

  const persistProfile = () => {
    localStorage.setItem('chispa_name', name.trim() || 'Jugador');
    localStorage.setItem('chispa_avatar', avatar);
    localStorage.setItem('chispa_color', color);
  };

  const handleGateUnlock = () => {
    const standalone = checkIsStandalone();
    setIsStandalone(standalone);
    setStage(standalone ? 'app' : 'onboarding');
  };

  const triggerInstallPrompt = async () => {
    if (!installPrompt) return false;
    try {
      installPrompt.prompt();
      const choice = await installPrompt.userChoice;
      setInstallPrompt(null);
      return choice?.outcome === 'accepted';
    } catch {
      return false;
    }
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Escribe tu apodo primero');
      sound.alert();
      return;
    }
    setError('');
    setBusy(true);
    persistProfile();
    sound.pop();
    try {
      const res = await apiCreateRoom({
        playerId,
        name: name.trim(),
        avatar,
        color,
      });
      setRoom(res.room);
      syncUrlRoom(res.room.code);
    } catch (err) {
      sound.alert();
      setError(err?.message || 'No se pudo crear la sala');
    } finally {
      setBusy(false);
    }
  };

  const handleJoin = async (e) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Escribe tu apodo primero');
      sound.alert();
      return;
    }
    const cleanCode = joinCode.trim().toUpperCase();
    if (cleanCode.length < 4) {
      setError('Ingresa el código de 4 letras');
      sound.alert();
      return;
    }
    setError('');
    setBusy(true);
    persistProfile();
    sound.pop();
    try {
      const res = await apiJoinRoom({
        code: cleanCode,
        playerId,
        name: name.trim(),
        avatar,
        color,
      });
      setRoom(res.room);
      syncUrlRoom(res.room.code);
    } catch (err) {
      sound.alert();
      setError(err?.message || 'No se pudo unir a la sala');
    } finally {
      setBusy(false);
    }
  };

  const sendMsg = async (type, payload = {}) => {
    if (!room?.code) return;
    setError('');
    try {
      if (type === 'reaction') {
        await apiSendReaction({
          code: room.code,
          playerId,
          emoji: payload.emoji,
        });
        pollerRef.current?.triggerNow();
        return;
      }

      const res = await apiSendGameAction({
        code: room.code,
        playerId,
        type,
        payload,
      });
      if (res?.room) {
        pollerRef.current?.setVersion(res.room.version);
        setRoom(res.room);
      }
      pollerRef.current?.triggerNow();
    } catch (err) {
      sound.alert();
      setError(err?.message || 'Error al enviar acción');
    }
  };

  const handleLeaveRoom = async () => {
    const code = room?.code;
    if (pollerRef.current) {
      pollerRef.current.stop();
      pollerRef.current = null;
    }
    setRoom(null);
    setShowQR(false);
    setReactions([]);
    syncUrlRoom(null);
    if (code) {
      apiLeaveRoom({ code, playerId }).catch(() => {});
    }
  };

  const toggleMute = () => {
    const nextMuted = !muted;
    sound.setMuted(nextMuted);
    sound.setHaptics(!nextMuted);
    setMuted(nextMuted);
    if (!nextMuted) sound.pop();
  };

  const shareUrl = useMemo(() => {
    if (!room) return '';
    return `${window.location.origin}/?room=${room.code}`;
  }, [room]);

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      sound.pop();
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard restrictions
    }
  };

  const handleShare = async () => {
    if (!room) return;
    sound.pop();
    const shareText = `🥂 Únete a nuestra mesa privada en CHISPA • Sala: ${room.code}`;
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'CHISPA — Juegos en Grupo',
          text: shareText,
          url: shareUrl,
        });
        return;
      } catch {
        // fallback to WhatsApp
      }
    }
    const waUrl = `https://wa.me/?text=${encodeURIComponent(`${shareText}\n${shareUrl}`)}`;
    window.open(waUrl, '_blank', 'noopener,noreferrer');
  };

  const isHost = room ? room.hostId === room.meId : false;
  const maxScore = room ? Math.max(0, ...room.players.map((p) => p.score || 0)) : 0;
  const hasAnyPoints = room ? room.players.some((p) => (p.score || 0) > 0) : false;

  if (stage === 'gate') {
    return <PasscodeGate onUnlock={handleGateUnlock} />;
  }

  if (stage === 'onboarding') {
    return (
      <InstallOnboarding
        installPrompt={installPrompt}
        onTriggerInstall={triggerInstallPrompt}
        onPlayWeb={() => setStage('app')}
        pendingRoomCode={joinCode}
      />
    );
  }

  return (
    <div className="relative min-h-[100dvh] w-full overflow-x-hidden bg-[#07070d] pt-safe pb-safe text-white">
      {/* Subtle Luxury Ambient Lighting */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="animate-blob absolute -left-24 -top-24 h-80 w-80 rounded-full bg-amber-500/[0.08] blur-3xl" />
        <div className="animate-blob absolute -right-24 top-1/3 h-80 w-80 rounded-full bg-rose-500/[0.08] blur-3xl" />
        <div className="animate-blob absolute bottom-0 left-1/4 h-72 w-72 rounded-full bg-indigo-500/[0.08] blur-3xl" />
      </div>

      {/* Top Header */}
      <header className="relative z-10 mx-auto flex w-full max-w-md items-center justify-between gap-2 px-4 pt-2 pb-2">
        <div className="flex min-w-0 items-center gap-2.5">
          <img
            src="/assets/chispa-mascot.png"
            alt="CHISPA"
            className="h-9 w-9 shrink-0 rounded-xl border border-amber-200/25 bg-[#121020] object-contain p-0.5 shadow-lg"
          />
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="font-display text-base font-bold tracking-[0.06em] text-white">
                CHISPA
              </span>
              <span className="inline-flex items-center gap-1 rounded-full border border-amber-200/25 bg-amber-300/10 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-amber-200">
                <Globe className="h-2.5 w-2.5" /> Lounge
              </span>
            </div>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {!isStandalone && (
            <motion.button
              type="button"
              whileTap={{ scale: 0.95 }}
              onClick={() => {
                sound.pop();
                setStage('onboarding');
              }}
              className="flex min-h-[40px] items-center gap-1.5 rounded-2xl border border-amber-200/25 bg-white/[0.05] px-3 text-xs font-bold text-amber-100 hover:bg-white/10 touch-manipulation"
            >
              <Smartphone className="h-3.5 w-3.5 text-amber-300" /> Instalar
            </motion.button>
          )}
          <motion.button
            type="button"
            whileTap={{ scale: 0.95 }}
            onClick={toggleMute}
            className="flex h-10 w-10 items-center justify-center rounded-2xl border border-white/15 bg-white/[0.06] text-white/85 hover:bg-white/12 touch-manipulation"
            aria-label={muted ? 'Activar sonido y vibración' : 'Silenciar sonido y vibración'}
            title={muted ? 'Sonido apagado' : 'Sonido activo'}
          >
            {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </motion.button>
        </div>
      </header>

      <main className="relative z-10 mx-auto w-full max-w-md px-4 py-2">
        {health?.vercelMisconfigured && (
          <div className="mb-3 flex items-start gap-2.5 rounded-2xl border border-amber-300/40 bg-amber-500/12 p-3 text-xs text-amber-100">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
            <div>
              <div className="font-bold">Falta conectar almacenamiento en Vercel</div>
              <p className="mt-0.5 text-[11px] text-amber-100/80">
                {health.warning ||
                  'Para multijugador online: Vercel Dashboard → Storage → Upstash Redis (Free) → Connect → Redeploy.'}
              </p>
            </div>
          </div>
        )}

        {error && (
          <div className="mb-3 rounded-2xl border border-rose-400/40 bg-rose-500/15 px-4 py-2.5 text-center text-xs font-bold text-rose-200">
            {error}
          </div>
        )}

        {!room ? (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-4 pb-10"
          >
            <div className="glass-panel rounded-3xl p-5">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-amber-200/75">
                  Mesa Privada Online
                </span>
                <h1 className="font-display mt-1 text-2xl font-bold leading-tight text-white">
                  Cada invitado en su propio móvil
                </h1>
                <p className="mt-1 text-xs text-white/60">
                  Sincronización en vivo para iPhone y Android desde cualquier conexión.
                </p>
              </div>

              <div className="mt-4 space-y-3.5">
                <div>
                  <label className="text-[10px] font-bold uppercase tracking-[0.16em] text-white/55">
                    Tu nombre o apodo
                  </label>
                  <input
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    maxLength={18}
                    placeholder="Ej. Valeria, Mateo, Cam..."
                    data-testid="player-name-input"
                    className="mt-1 h-12 w-full rounded-2xl border border-white/15 bg-black/40 px-4 text-sm font-semibold text-white placeholder-white/30 outline-none transition focus:border-amber-300/60"
                  />
                </div>

                <div>
                  <label className="text-[10px] font-bold uppercase tracking-[0.16em] text-white/55">
                    Emblema
                  </label>
                  <div className="mt-1.5 grid grid-cols-6 gap-2">
                    {AVATARS.map((a) => (
                      <motion.button
                        key={a}
                        type="button"
                        whileTap={{ scale: 0.92 }}
                        onClick={() => {
                          sound.pop();
                          setAvatar(a);
                        }}
                        className={`flex h-11 items-center justify-center rounded-xl text-lg transition touch-manipulation ${
                          avatar === a
                            ? 'scale-105 bg-amber-300/20 ring-1 ring-amber-300'
                            : 'bg-white/[0.04] hover:bg-white/10'
                        }`}
                      >
                        {a}
                      </motion.button>
                    ))}
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-1">
                  <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-white/55">
                    Acento
                  </span>
                  <div className="flex gap-2">
                    {COLORS.map((c) => (
                      <button
                        key={c}
                        type="button"
                        aria-label={`Color ${c}`}
                        onClick={() => {
                          sound.tick();
                          setColor(c);
                        }}
                        className={`h-7 w-7 rounded-full transition touch-manipulation ${
                          color === c ? 'scale-115 ring-2 ring-white' : 'opacity-65 hover:opacity-100'
                        }`}
                        style={{ backgroundColor: c }}
                      />
                    ))}
                  </div>
                </div>
              </div>
            </div>

            <div className="grid gap-3">
              {joinCode ? (
                <form
                  onSubmit={handleJoin}
                  className="space-y-3 rounded-3xl border border-amber-200/30 bg-amber-300/10 p-4"
                >
                  <div className="text-center text-[11px] font-bold uppercase tracking-[0.16em] text-amber-200">
                    Invitación a la sala {joinCode}
                  </div>
                  <motion.button
                    type="submit"
                    whileTap={{ scale: 0.97 }}
                    disabled={busy}
                    data-testid="join-invite-btn"
                    className="btn-champagne min-h-[48px] w-full rounded-2xl py-3.5 text-sm font-extrabold disabled:opacity-60 touch-manipulation"
                  >
                    Entrar a la sala {joinCode} →
                  </motion.button>
                </form>
              ) : null}

              <motion.button
                type="button"
                whileTap={{ scale: 0.97 }}
                onClick={handleCreate}
                disabled={busy}
                data-testid="create-room-btn"
                className="btn-champagne flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl py-4 text-sm font-extrabold tracking-wide disabled:opacity-60 touch-manipulation"
              >
                <Sparkles className="h-4 w-4" /> Abrir sala nueva
              </motion.button>

              <form onSubmit={handleJoin} className="flex gap-2">
                <input
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                  maxLength={4}
                  placeholder="CÓDIGO (ej. K7P2)"
                  data-testid="join-code-input"
                  className="h-12 min-w-0 flex-1 rounded-2xl border border-white/15 bg-white/[0.04] px-4 text-center text-sm font-bold uppercase tracking-[0.22em] text-white placeholder:tracking-normal placeholder:text-white/35 outline-none focus:border-amber-300/60"
                />
                <motion.button
                  type="submit"
                  whileTap={{ scale: 0.96 }}
                  disabled={busy}
                  data-testid="join-room-btn"
                  className="h-12 shrink-0 rounded-2xl border border-amber-200/25 bg-white/[0.08] px-5 text-sm font-bold text-amber-100 hover:bg-white/15 disabled:opacity-60 touch-manipulation"
                >
                  Unirme
                </motion.button>
              </form>
            </div>
          </motion.div>
        ) : room.game ? (
          <div className="pb-6">
            {room.game.type === 'bottle' && (
              <BottleGame room={room} isHost={isHost} sendMsg={sendMsg} />
            )}
            {room.game.type === 'cards' && (
              <CardsGame room={room} isHost={isHost} sendMsg={sendMsg} />
            )}
            {room.game.type === 'impostor' && (
              <ImpostorGame room={room} isHost={isHost} sendMsg={sendMsg} />
            )}
            {room.game.type === 'confessions' && (
              <ConfessionsGame room={room} isHost={isHost} sendMsg={sendMsg} />
            )}
            <FloatingReactions
              reactions={reactions}
              onSend={(emoji) => sendMsg('reaction', { emoji })}
            />
          </div>
        ) : (
          /* LOBBY */
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="space-y-4 pb-8"
          >
            {/* Room Code + Share */}
            <div className="glass-panel rounded-3xl p-4">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-white/50">
                    Código de mesa
                  </span>
                  <div
                    data-testid="room-code"
                    className="font-display text-3xl font-bold tracking-[0.2em] text-amber-200"
                  >
                    {room.code}
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.94 }}
                    onClick={handleShare}
                    aria-label="Compartir sala"
                    className="btn-champagne flex h-10 items-center gap-1.5 rounded-2xl px-3 text-xs font-extrabold touch-manipulation"
                  >
                    <Share2 className="h-3.5 w-3.5" /> Invitar
                  </motion.button>
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.94 }}
                    onClick={() => setShowQR((v) => !v)}
                    aria-label="Mostrar código QR"
                    className="flex h-10 w-10 items-center justify-center rounded-2xl border border-white/12 bg-white/[0.06] text-amber-200 hover:bg-white/12 touch-manipulation"
                  >
                    <QrCode className="h-4 w-4" />
                  </motion.button>
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.94 }}
                    onClick={copyLink}
                    aria-label="Copiar enlace"
                    className="flex h-10 w-10 items-center justify-center rounded-2xl border border-white/12 bg-white/[0.06] text-white/85 hover:bg-white/12 touch-manipulation"
                  >
                    {copied ? <Check className="h-4 w-4 text-emerald-300" /> : <Copy className="h-4 w-4" />}
                  </motion.button>
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.94 }}
                    onClick={handleLeaveRoom}
                    aria-label="Salir de la sala"
                    className="flex h-10 w-10 items-center justify-center rounded-2xl border border-rose-300/20 bg-rose-500/10 text-rose-300 hover:bg-rose-500/20 touch-manipulation"
                  >
                    <LogOut className="h-4 w-4" />
                  </motion.button>
                </div>
              </div>

              <AnimatePresence>
                {showQR && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    className="overflow-hidden"
                  >
                    <div className="mt-4 flex flex-col items-center rounded-2xl bg-white p-4 text-slate-900">
                      <QRCodeSVG value={shareUrl} size={168} />
                      <p className="mt-2 text-center text-[11px] font-bold text-slate-800">
                        Escanea con la cámara en iPhone o Android
                      </p>
                      <p className="mt-0.5 break-all text-center text-[10px] text-slate-500">
                        {shareUrl}
                      </p>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Players Roster */}
            <div className="glass-panel rounded-3xl p-4">
              <div className="mb-3 flex items-center justify-between gap-2">
                <h2 className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.15em] text-white/65">
                  <Users className="h-3.5 w-3.5 text-amber-300" /> Invitados ({room.players.length})
                </h2>
                {isHost && hasAnyPoints && (
                  <button
                    type="button"
                    onClick={() => {
                      sound.pop();
                      sendMsg('reset_scores');
                    }}
                    className="inline-flex min-h-[34px] items-center gap-1 rounded-xl border border-white/15 bg-white/[0.06] px-2.5 py-1 text-[11px] font-bold text-white/80 hover:bg-white/12 touch-manipulation"
                  >
                    <RotateCcw className="h-3 w-3" /> Reiniciar puntos
                  </button>
                )}
              </div>

              <div className="flex flex-wrap gap-2">
                {room.players.map((p) => {
                  const isMvp = maxScore > 0 && (p.score || 0) === maxScore;
                  return (
                    <motion.div
                      key={p.id}
                      initial={{ scale: 0.9, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      className={`flex items-center gap-2 rounded-2xl border px-3 py-1.5 ${
                        isMvp
                          ? 'border-amber-300/50 bg-amber-300/12'
                          : 'border-white/10 bg-black/35'
                      }`}
                    >
                      <span className="text-base">{p.avatar}</span>
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-bold text-white">{p.name}</span>
                        {isMvp && (
                          <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-300/25 px-1.5 py-0.5 text-[9px] font-extrabold text-amber-200">
                            <Crown className="h-2.5 w-2.5" /> MVP
                          </span>
                        )}
                        {p.isHost && (
                          <span className="rounded-full border border-amber-200/25 bg-amber-300/10 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-amber-200">
                            Host
                          </span>
                        )}
                        {(p.score || 0) > 0 && (
                          <span className="text-[11px] font-bold text-amber-200">
                            {p.score} pts
                          </span>
                        )}
                        {!p.connected && (
                          <span className="text-[10px] text-rose-400">(offline)</span>
                        )}
                      </div>
                    </motion.div>
                  );
                })}
              </div>
            </div>

            {/* Game Selector */}
            {isHost ? (
              <div className="space-y-4">
                <h2 className="px-1 text-[11px] font-bold uppercase tracking-[0.18em] text-amber-200/70">
                  Selecciona la experiencia
                </h2>

                {/* 1. Cartas de Noche (Featured) */}
                <div className="glass-panel overflow-hidden rounded-3xl">
                  <div className="relative h-32 w-full overflow-hidden">
                    <img
                      src="/assets/game-cards.png"
                      alt="Cartas de Noche"
                      className="h-full w-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#0f0e1c] via-[#0f0e1c]/35 to-transparent" />
                    <div className="absolute bottom-2.5 left-4 right-4">
                      <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-amber-200/85">
                        Baraja Personalizada
                      </span>
                      <h3 className="font-display text-lg font-bold text-white">
                        🃏 Cartas de Noche
                      </h3>
                      <p className="text-xs text-white/75">
                        Retos, verdades, relámpagos y prendas con los nombres de la sala.
                      </p>
                    </div>
                  </div>

                  <div className="space-y-2.5 p-4 pt-3">
                    <div className="grid grid-cols-2 gap-1.5 text-xs">
                      {[
                        { id: 'all', label: '✦ Todo mezclado' },
                        { id: 'chill', label: 'Suave & Amigos' },
                        { id: 'previa', label: 'Previa & Fiesta' },
                        { id: 'parejas', label: 'Coqueteo & Citas' },
                        { id: 'sin_filtro', label: 'Sin Filtro' },
                      ].map((lvl) => (
                        <button
                          key={lvl.id}
                          type="button"
                          onClick={() => setCardsLevel(lvl.id)}
                          className={`min-h-[40px] rounded-xl border font-bold transition touch-manipulation ${
                            lvl.id === 'all' ? 'col-span-2' : ''
                          } ${
                            cardsLevel === lvl.id
                              ? 'border-amber-300/60 bg-amber-300/20 text-amber-100'
                              : 'border-white/10 bg-black/35 text-white/65 hover:text-white'
                          }`}
                        >
                          {lvl.label}
                        </button>
                      ))}
                    </div>

                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.97 }}
                      data-testid="start-cards-btn"
                      onClick={() => {
                        sound.pop();
                        sendMsg('start_game', {
                          gameType: 'cards',
                          options: { level: cardsLevel },
                        });
                      }}
                      className="btn-champagne flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl py-3 text-sm font-extrabold touch-manipulation"
                    >
                      <Play className="h-4 w-4 fill-current" /> Jugar Cartas
                    </motion.button>
                  </div>
                </div>

                {/* 2. La Botella (Featured New) */}
                <div className="glass-panel overflow-hidden rounded-3xl">
                  <div className="relative h-32 w-full overflow-hidden">
                    <img
                      src="/assets/game-bottle.png"
                      alt="La Botella"
                      className="h-full w-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#0f0e1c] via-[#0f0e1c]/35 to-transparent" />
                    <div className="absolute bottom-2.5 left-4 right-4">
                      <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-amber-200/85">
                        Ruleta en Vivo
                      </span>
                      <h3 className="font-display text-lg font-bold text-white">
                        🍾 La Botella
                      </h3>
                      <p className="text-xs text-white/75">
                        Gira la botella de cristal en tiempo real: Verdad, Reto o Prenda.
                      </p>
                    </div>
                  </div>

                  <div className="space-y-2.5 p-4 pt-3">
                    <div className="grid grid-cols-2 gap-1.5 text-xs">
                      {[
                        { id: 'all', label: '✦ Todo mezclado' },
                        { id: 'chill', label: 'Suave & Amigos' },
                        { id: 'previa', label: 'Previa & Lounge' },
                        { id: 'parejas', label: 'Coqueteo & Citas' },
                        { id: 'sin_filtro', label: 'Sin Filtro' },
                      ].map((lvl) => (
                        <button
                          key={lvl.id}
                          type="button"
                          onClick={() => setBottleLevel(lvl.id)}
                          className={`min-h-[40px] rounded-xl border font-bold transition touch-manipulation ${
                            lvl.id === 'all' ? 'col-span-2' : ''
                          } ${
                            bottleLevel === lvl.id
                              ? 'border-amber-300/60 bg-amber-300/20 text-amber-100'
                              : 'border-white/10 bg-black/35 text-white/65 hover:text-white'
                          }`}
                        >
                          {lvl.label}
                        </button>
                      ))}
                    </div>

                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.97 }}
                      data-testid="start-bottle-btn"
                      onClick={() => {
                        sound.pop();
                        sendMsg('start_game', {
                          gameType: 'bottle',
                          options: { level: bottleLevel },
                        });
                      }}
                      className="btn-champagne flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl py-3 text-sm font-extrabold touch-manipulation"
                    >
                      <Play className="h-4 w-4 fill-current" /> Jugar La Botella
                    </motion.button>
                  </div>
                </div>

                {/* 3. El Impostor */}
                <div className="glass-panel overflow-hidden rounded-3xl">
                  <div className="relative h-32 w-full overflow-hidden">
                    <img
                      src="/assets/game-impostor.png"
                      alt="El Impostor"
                      className="h-full w-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#0f0e1c] via-[#0f0e1c]/35 to-transparent" />
                    <div className="absolute bottom-2.5 left-4 right-4">
                      <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-amber-200/85">
                        Deducción Social
                      </span>
                      <h3 className="font-display text-lg font-bold text-white">🕵️ El Impostor</h3>
                      <p className="text-xs text-white/75">
                        Todos reciben la palabra secreta menos uno. Descúbranlo votando.
                      </p>
                    </div>
                  </div>

                  <div className="space-y-2.5 p-4 pt-3">
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <select
                        value={impostorCategory}
                        onChange={(e) => setImpostorCategory(e.target.value)}
                        aria-label="Categoría de El Impostor"
                        className="h-11 rounded-xl border border-white/15 bg-black/50 px-2.5 text-white outline-none"
                      >
                        <option value="all">Todo mezclado</option>
                        <option value="comida">Comida y Bebida</option>
                        <option value="lugares">Lugares y Salidas</option>
                        <option value="fiesta">Fiesta y Previa</option>
                        <option value="marcas">Apps y Marcas</option>
                        <option value="musica">Música y Cultura</option>
                        <option value="cine_tv">Cine y Series</option>
                      </select>

                      <button
                        type="button"
                        onClick={() => setImpostorHint((v) => !v)}
                        className={`h-11 rounded-xl border px-2.5 font-bold touch-manipulation ${
                          impostorHint
                            ? 'border-amber-300/50 bg-amber-300/15 text-amber-100'
                            : 'border-white/12 bg-black/35 text-white/55'
                        }`}
                      >
                        {impostorHint ? 'Con pista sutil' : 'Sin pista'}
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-1.5 text-white/65">
                        <Clock className="h-3.5 w-3.5 text-amber-300" />
                        <span>Debate:</span>
                      </div>
                      <div className="flex gap-1.5">
                        {[
                          { val: 0, label: 'Libre' },
                          { val: 60, label: '60s' },
                          { val: 90, label: '90s' },
                          { val: 120, label: '120s' },
                        ].map((opt) => (
                          <button
                            key={opt.val}
                            type="button"
                            onClick={() => setImpostorTimer(opt.val)}
                            className={`min-h-[34px] rounded-xl border px-2.5 font-bold touch-manipulation ${
                              impostorTimer === opt.val
                                ? 'border-amber-300/60 bg-amber-300/20 text-amber-100'
                                : 'border-white/10 bg-white/[0.04] text-white/65'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {room.players.length >= 5 && (
                      <div className="flex items-center gap-2 text-xs">
                        <span className="text-white/65">Impostores:</span>
                        {[1, 2].map((n) => (
                          <button
                            key={n}
                            type="button"
                            onClick={() => setImpostorCount(n)}
                            className={`min-h-[34px] rounded-xl border px-3 font-bold touch-manipulation ${
                              impostorCount === n
                                ? 'border-amber-300/60 bg-amber-300/20 text-amber-100'
                                : 'border-white/10 bg-white/[0.04] text-white/65'
                            }`}
                          >
                            {n}
                          </button>
                        ))}
                      </div>
                    )}

                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.97 }}
                      data-testid="start-impostor-btn"
                      onClick={() => {
                        sound.pop();
                        sendMsg('start_game', {
                          gameType: 'impostor',
                          options: {
                            category: impostorCategory,
                            showHint: impostorHint,
                            impostorCount,
                            timerSeconds: impostorTimer,
                          },
                        });
                      }}
                      className="btn-velvet flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl py-3 text-sm font-extrabold touch-manipulation"
                    >
                      <Play className="h-4 w-4 fill-current text-amber-300" /> Jugar El Impostor
                    </motion.button>
                  </div>
                </div>

                {/* 4. Confesiones Anónimas */}
                <div className="glass-panel overflow-hidden rounded-3xl">
                  <div className="relative h-32 w-full overflow-hidden">
                    <img
                      src="/assets/game-confessions.png"
                      alt="¿Quién lo dijo?"
                      className="h-full w-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#0f0e1c] via-[#0f0e1c]/35 to-transparent" />
                    <div className="absolute bottom-2.5 left-4 right-4">
                      <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-amber-200/85">
                        Secretos de Mesa
                      </span>
                      <h3 className="font-display text-lg font-bold text-white">
                        🎭 ¿Quién lo dijo?
                      </h3>
                      <p className="text-xs text-white/75">
                        Confesiones anónimas en vivo. Adivinen quién escribió cada respuesta.
                      </p>
                    </div>
                  </div>

                  <div className="space-y-2.5 p-4 pt-3">
                    <div className="grid grid-cols-3 gap-1.5 text-xs">
                      {[
                        { id: 'chill', label: 'Suave' },
                        { id: 'previa', label: 'Previa' },
                        { id: 'sin_filtro', label: 'Sin filtro' },
                      ].map((lvl) => (
                        <button
                          key={lvl.id}
                          type="button"
                          onClick={() => setConfessionLevel(lvl.id)}
                          className={`min-h-[40px] rounded-xl border font-bold touch-manipulation ${
                            confessionLevel === lvl.id
                              ? 'border-amber-300/60 bg-amber-300/20 text-amber-100'
                              : 'border-white/10 bg-black/35 text-white/65'
                          }`}
                        >
                          {lvl.label}
                        </button>
                      ))}
                    </div>

                    <div className="relative">
                      <MessageSquarePlus className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-white/40" />
                      <input
                        value={customPrompt}
                        onChange={(e) => setCustomPrompt(e.target.value)}
                        maxLength={180}
                        placeholder="O escribe una pregunta propia (opcional)"
                        className="h-11 w-full rounded-xl border border-white/12 bg-black/40 pl-9 pr-3 text-xs text-white placeholder-white/35 outline-none focus:border-amber-300/60"
                      />
                    </div>

                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.97 }}
                      data-testid="start-confessions-btn"
                      onClick={() => {
                        sound.pop();
                        sendMsg('start_game', {
                          gameType: 'confessions',
                          options: {
                            level: confessionLevel,
                            customPrompt: customPrompt.trim(),
                          },
                        });
                      }}
                      className="btn-velvet flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl py-3 text-sm font-extrabold touch-manipulation"
                    >
                      <Play className="h-4 w-4 fill-current text-amber-300" /> Jugar Confesiones
                    </motion.button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="glass-panel rounded-3xl p-6 text-center">
                <div className="text-2xl">🥂</div>
                <h3 className="mt-2 font-bold text-white">Esperando al anfitrión...</h3>
                <p className="mt-1 text-xs text-white/60">
                  El anfitrión está eligiendo el juego de la mesa.
                </p>
              </div>
            )}

            <FloatingReactions
              reactions={reactions}
              onSend={(emoji) => sendMsg('reaction', { emoji })}
            />
          </motion.div>
        )}
      </main>
    </div>
  );
}
