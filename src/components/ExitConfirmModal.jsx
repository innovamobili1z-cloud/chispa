import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { LogOut } from 'lucide-react';
import { sound } from '../utils/sound';

export default function ExitConfirmModal({
  open,
  title,
  description,
  confirmLabel = 'Sí, salir',
  cancelLabel = 'Quedarme',
  onConfirm,
  onCancel,
}) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="exit-modal-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          onClick={onCancel}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 px-5 backdrop-blur-md"
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="exit-modal-title"
            data-testid="exit-confirm-modal"
            initial={{ opacity: 0, scale: 0.92, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 10 }}
            transition={{ type: 'spring', stiffness: 320, damping: 26 }}
            onClick={(e) => e.stopPropagation()}
            className="glass-panel w-full max-w-xs rounded-3xl p-5 text-center shadow-[0_28px_70px_rgba(0,0,0,0.85)]"
          >
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border border-amber-200/25 bg-amber-300/10 text-amber-200">
              <LogOut className="h-5 w-5" />
            </div>

            <h3
              id="exit-modal-title"
              className="font-display text-lg font-bold leading-snug text-white"
            >
              {title}
            </h3>

            {description && (
              <p className="mt-2 text-xs leading-relaxed text-white/65">
                {description}
              </p>
            )}

            <div className="mt-5 flex flex-col gap-2.5">
              <motion.button
                type="button"
                data-testid="exit-cancel-btn"
                whileTap={{ scale: 0.97 }}
                onClick={() => {
                  sound.pop();
                  onCancel?.();
                }}
                className="btn-champagne min-h-[46px] w-full rounded-2xl py-3 text-sm font-extrabold"
              >
                {cancelLabel}
              </motion.button>

              <motion.button
                type="button"
                data-testid="exit-confirm-btn"
                whileTap={{ scale: 0.97 }}
                onClick={() => {
                  sound.pop();
                  onConfirm?.();
                }}
                className="min-h-[44px] w-full rounded-2xl border border-rose-300/25 bg-rose-500/12 py-2.5 text-xs font-bold text-rose-200 hover:bg-rose-500/20"
              >
                {confirmLabel}
              </motion.button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
