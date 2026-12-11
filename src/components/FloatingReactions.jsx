import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { sound } from '../utils/sound';

const EMOJIS = ['🥂', '🔥', '😂', '👀', '💀', '❤️'];

export default function FloatingReactions({ reactions, onSend }) {
  return (
    <>
      {/* Non-interactive floating particles layer — pointer-events-none guarantees zero click interception */}
      <div className="pointer-events-none fixed inset-0 z-40 overflow-hidden" aria-hidden="true">
        <AnimatePresence>
          {reactions.map((r) => (
            <motion.div
              key={r.id}
              initial={{ opacity: 0, y: 0, scale: 0.5, left: `${r.x}%` }}
              animate={{ opacity: [0, 1, 1, 0], y: -320, scale: [0.65, 1.35, 1.05] }}
              exit={{ opacity: 0 }}
              transition={{ duration: 2.2, ease: 'easeOut' }}
              className="pointer-events-none absolute bottom-20 -translate-x-1/2 flex flex-col items-center"
            >
              <span className="text-4xl drop-shadow-[0_6px_14px_rgba(0,0,0,0.75)]">
                {r.emoji}
              </span>
              {r.senderName && (
                <span className="mt-1 rounded-full border border-amber-200/20 bg-black/75 px-2.5 py-0.5 text-[10px] font-bold text-amber-100/95 backdrop-blur-md">
                  {r.senderName}
                </span>
              )}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      {/* Centered, symmetric 6-column inline reaction bar — fits 320px–430px phones with zero edge overflow */}
      <div className="relative z-10 mx-auto mt-4 w-full max-w-xs text-center">
        <span className="mb-1.5 block text-[9px] font-bold uppercase tracking-[0.2em] text-amber-200/45">
          Reacciones en vivo
        </span>
        <div
          data-testid="reactions-dock"
          className="grid grid-cols-6 place-items-center gap-1 rounded-full border border-amber-200/15 bg-[#121122]/90 px-2.5 py-1.5 shadow-[0_12px_30px_rgba(0,0,0,0.5)] backdrop-blur-xl"
        >
          {EMOJIS.map((emoji) => (
            <motion.button
              key={emoji}
              type="button"
              whileTap={{ scale: 1.25 }}
              onClick={() => {
                sound.pop();
                onSend(emoji);
              }}
              className="flex h-10 w-10 items-center justify-center rounded-full text-lg transition hover:bg-white/10 active:bg-amber-300/20"
              aria-label={`Reaccionar ${emoji}`}
            >
              {emoji}
            </motion.button>
          ))}
        </div>
      </div>
    </>
  );
}
