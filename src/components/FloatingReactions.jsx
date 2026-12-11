import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { sound } from '../utils/sound';

const EMOJIS = ['🔥', '😂', '💀', '👀', '🥂', '❤️'];

export default function FloatingReactions({ reactions, onSend }) {
  return (
    <>
      <div className="pointer-events-none fixed inset-0 z-40 overflow-hidden">
        <AnimatePresence>
          {reactions.map((r) => (
            <motion.div
              key={r.id}
              initial={{ opacity: 0, y: 0, scale: 0.5, left: `${r.x}%` }}
              animate={{ opacity: [0, 1, 1, 0], y: -320, scale: [0.65, 1.35, 1.05] }}
              exit={{ opacity: 0 }}
              transition={{ duration: 2.2, ease: 'easeOut' }}
              className="absolute bottom-24 -translate-x-1/2 flex flex-col items-center"
            >
              <span className="text-4xl drop-shadow-[0_6px_14px_rgba(0,0,0,0.65)]">
                {r.emoji}
              </span>
              {r.senderName && (
                <span className="mt-1 rounded-full border border-white/15 bg-black/70 px-2.5 py-0.5 text-[10px] font-bold text-white/95 backdrop-blur-md">
                  {r.senderName}
                </span>
              )}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      <div className="fixed bottom-[max(0.75rem,env(safe-area-inset-bottom))] left-1/2 z-30 flex max-w-[calc(100vw-1.5rem)] -translate-x-1/2 items-center gap-1 rounded-full border border-white/15 bg-[#131129]/90 px-2.5 py-1.5 shadow-[0_14px_40px_rgba(0,0,0,0.6)] backdrop-blur-2xl">
        {EMOJIS.map((emoji) => (
          <motion.button
            key={emoji}
            type="button"
            whileTap={{ scale: 1.3 }}
            onClick={() => {
              sound.pop();
              onSend(emoji);
            }}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-xl transition hover:bg-white/10 active:bg-white/20 touch-manipulation"
            aria-label={`Reaccionar ${emoji}`}
          >
            {emoji}
          </motion.button>
        ))}
      </div>
    </>
  );
}
