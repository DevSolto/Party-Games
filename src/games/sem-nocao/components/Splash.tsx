import { useEffect } from 'react';
import { motion } from 'motion/react';

/** Abertura: cartas despencam, logo bate na mesa, tela treme. */
export function Splash({ onDone }: { onDone: () => void }) {
  useEffect(() => {
    const id = window.setTimeout(onDone, 2300);
    return () => window.clearTimeout(id);
  }, [onDone]);

  const cards = [
    { rot: -16, x: -70, delay: 0.05, white: false },
    { rot: 9, x: 60, delay: 0.2, white: true },
    { rot: -3, x: -5, delay: 0.35, white: true },
  ];

  return (
    <motion.div
      className="fixed inset-0 z-40 flex flex-col items-center justify-center overflow-hidden bg-ink"
      onClick={onDone}
      exit={{ opacity: 0, transition: { duration: 0.25 } }}
      animate={{ x: [0, 0, -10, 9, -6, 4, 0] }}
      transition={{ duration: 0.45, delay: 0.95, times: [0, 0.01, 0.2, 0.4, 0.6, 0.8, 1] }}
    >
      <div className="relative h-56 w-56">
        {cards.map((c, i) => (
          <motion.div
            key={i}
            className={`absolute left-1/2 top-1/2 h-48 w-36 -ml-18 -mt-24 rounded-[14px] ${
              c.white
                ? 'bg-bone shadow-[0_7px_0_#b9b5a8,0_8px_0_#8e8a7e]'
                : 'border border-slab-edge bg-slab shadow-[0_8px_0_#000,0_9px_0_#2a2a2a]'
            }`}
            initial={{ y: -700, rotate: c.rot * 3, x: c.x }}
            animate={{ y: 0, rotate: c.rot, x: c.x }}
            transition={{ type: 'spring', stiffness: 420, damping: 26, delay: c.delay }}
          >
            {c.white && i === 2 && (
              <div className="p-3">
                <div className="mb-2 h-3 w-20 rounded bg-blood" />
                <div className="h-3 w-14 rounded bg-ink" />
              </div>
            )}
          </motion.div>
        ))}
      </div>
      <motion.h1
        className="font-display text-[54px] leading-none tracking-[-0.03em]"
        initial={{ scale: 3, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ duration: 0.22, delay: 0.8, ease: [0.2, 0.9, 0.3, 1] }}
      >
        Sem <span className="text-blood">Noção</span>
      </motion.h1>
      <motion.p
        className="mt-3 text-[13px] font-bold tracking-[0.2em] text-mute"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 1.3 }}
      >
        SEM FILTRO. SEM VERGONHA. +18
      </motion.p>
    </motion.div>
  );
}
