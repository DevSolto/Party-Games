import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { vibrate } from '../util';

export function useRemaining(deadline: number | null, offset: number) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!deadline) return;
    const id = window.setInterval(() => setNow(Date.now()), 200);
    return () => window.clearInterval(id);
  }, [deadline]);
  if (!deadline) return null;
  return Math.max(0, Math.ceil((deadline - (now + offset)) / 1000));
}

export function Timer({ deadline, offset, total }: { deadline: number | null; offset: number; total: number }) {
  const left = useRemaining(deadline, offset);
  const hot = left !== null && left <= 10;

  useEffect(() => {
    if (left !== null && left <= 5 && left > 0) vibrate(8);
  }, [left]);

  if (left === null) return <div className="h-12 w-12" />;
  const C = 2 * Math.PI * 19;
  const frac = Math.min(1, left / Math.max(1, total));
  const color = hot ? '#d62828' : '#39d26b';
  return (
    <motion.div
      className="relative h-12 w-12"
      animate={hot ? { scale: [1, 1.12, 1] } : { scale: 1 }}
      transition={hot ? { duration: 0.6, repeat: Infinity } : undefined}
      aria-label={`${left} segundos`}
    >
      <svg viewBox="0 0 48 48" className="h-12 w-12 -rotate-90">
        <circle cx="24" cy="24" r="19" fill="#141414" stroke="#2a2a2a" strokeWidth="5" />
        <circle
          cx="24"
          cy="24"
          r="19"
          fill="none"
          stroke={color}
          strokeWidth="5"
          strokeDasharray={C}
          strokeDashoffset={C * (1 - frac)}
          style={{ transition: 'stroke-dashoffset .25s linear, stroke .3s' }}
        />
      </svg>
      <span className={`absolute inset-0 flex items-center justify-center font-display text-[15px] ${hot ? 'text-blood' : 'text-bone'}`}>
        {left}
      </span>
    </motion.div>
  );
}
