import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { TrishulLeafEmblem } from './BotanicalMotifs';

function isQrMenuLanding(): boolean {
  if (typeof window === 'undefined') return false;
  const params = new URLSearchParams(window.location.search);
  return params.get('view') === 'menu' || Boolean(params.get('table')?.trim());
}

export function LoadingScreen() {
  const [visible, setVisible] = useState(() => !isQrMenuLanding());

  useEffect(() => {
    if (!visible) return;
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const timer = window.setTimeout(() => setVisible(false), prefersReduced ? 120 : 550);
    return () => window.clearTimeout(timer);
  }, [visible]);

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
          className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#243D30] text-[#F8F5EC] no-print"
          aria-label="Loading Trishul Cafe"
        >
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35 }}
            className="flex flex-col items-center text-center px-6"
          >
            <TrishulLeafEmblem className="w-12 h-12 text-[#C4A46B] mb-4" />
            <span className="font-display text-3xl sm:text-4xl font-semibold tracking-wide">
              TRISHUL CAFE
            </span>
            <span className="mt-2 text-xs sm:text-sm tracking-[0.18em] uppercase text-[#A3B18A]">
              Where Nature Meets Every Flavor
            </span>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
