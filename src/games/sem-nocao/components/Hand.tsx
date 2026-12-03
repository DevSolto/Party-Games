import { AnimatePresence, motion } from 'motion/react';
import type { WhiteCardData } from '../types';
import { vibrate } from '../util';
import { WhiteCard } from './Cards';

/** Mão do jogador: carrossel horizontal com leve leque; carta escolhida sobe. */
export function Hand({
  cards,
  selected,
  onToggle,
  disabled,
}: {
  cards: WhiteCardData[];
  selected: number[];
  onToggle: (id: number) => void;
  disabled?: boolean;
}) {
  const mid = (cards.length - 1) / 2;
  return (
    <div className="no-scrollbar -mx-4 flex snap-x snap-mandatory items-end overflow-x-auto px-6 pb-6 pt-8">
      <AnimatePresence mode="popLayout" initial={false}>
        {cards.map((c, i) => {
          const order = selected.indexOf(c.id);
          const isSel = order >= 0;
          const rot = (i - mid) * 1.6;
          return (
            <motion.button
              layout
              key={c.id}
              type="button"
              disabled={disabled}
              onClick={() => {
                vibrate(isSel ? 6 : 14);
                onToggle(c.id);
              }}
              className="-mr-5 h-[168px] w-[128px] shrink-0 snap-center text-left last:mr-0 focus:outline-none"
              initial={{ y: 220, opacity: 0, rotate: 12 }}
              animate={{ y: isSel ? -22 : 0, opacity: 1, rotate: isSel ? 0 : rot, zIndex: isSel ? 10 : 1 }}
              exit={{ y: -420, opacity: 0, rotate: -20, scale: 0.8, transition: { duration: 0.35, ease: [0.4, 0, 1, 1] } }}
              transition={{ type: 'spring', stiffness: 520, damping: 32, delay: 0 }}
            >
              <WhiteCard
                className="h-full"
                text={c.texto}
                selected={isSel}
                badge={
                  isSel && selected.length > 1 ? (
                    <span className="flex h-5 w-5 items-center justify-center rounded-full bg-acid font-display text-[11px] text-ink">
                      {order + 1}
                    </span>
                  ) : undefined
                }
              />
            </motion.button>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
