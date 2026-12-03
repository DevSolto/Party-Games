import { motion } from 'motion/react';
import type { GameView } from '../types';

export function Scoreboard({ view }: { view: GameView }) {
  const showDone = view.phase === 'submitting';
  return (
    <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
      {view.players.map((p) => (
        <motion.div
          layout
          key={p.id}
          className={`flex shrink-0 items-center gap-2 rounded-[10px] border px-2.5 py-1.5 ${
            p.isJudge ? 'border-blood bg-blood/15' : 'border-slab-edge bg-slab'
          } ${p.connected ? '' : 'opacity-40'}`}
        >
          <span className="max-w-[84px] truncate text-[13px] font-bold">
            {p.name}
            {p.id === view.me.id && <span className="text-mute"> (você)</span>}
          </span>
          {p.isJudge ? (
            <span className="rounded bg-blood px-1.5 py-0.5 text-[10px] font-black tracking-wider text-bone">JUIZ</span>
          ) : showDone ? (
            <span
              className={`h-2.5 w-2.5 rounded-full ${p.done ? 'bg-acid' : 'bg-slab-edge'}`}
              aria-label={p.done ? 'jogou' : 'pensando'}
            />
          ) : null}
          <motion.span
            key={p.score}
            initial={{ scale: 1.8, color: '#39d26b' }}
            animate={{ scale: 1, color: '#f2f0ea' }}
            className="font-display text-[15px]"
          >
            {p.score}
          </motion.span>
        </motion.div>
      ))}
    </div>
  );
}
