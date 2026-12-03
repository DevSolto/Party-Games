import { useEffect, useRef, useState } from 'react';
import { vibrate } from './store';

/** Botão que só dispara depois de segurar `ms` milissegundos. Evita spoiler por toque acidental. */
export function HoldButton({ ms = 900, onDone, children }: { ms?: number; onDone: () => void; children: string }) {
  const [p, setP] = useState(0);
  const raf = useRef<number | null>(null);
  const start = useRef(0);

  const stop = () => {
    if (raf.current) cancelAnimationFrame(raf.current);
    raf.current = null;
    setP(0);
  };

  const tick = (t: number) => {
    const v = Math.min(1, (t - start.current) / ms);
    setP(v);
    if (v >= 1) {
      raf.current = null;
      vibrate([20, 40, 60]);
      onDone();
      setP(0);
      return;
    }
    raf.current = requestAnimationFrame(tick);
  };

  useEffect(() => stop, []);

  return (
    <button
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        vibrate(8);
        start.current = performance.now();
        raf.current = requestAnimationFrame(tick);
      }}
      onPointerUp={stop}
      onPointerCancel={stop}
      onContextMenu={(e) => e.preventDefault()}
      className="relative w-full overflow-hidden rounded-[10px] bg-blood px-5 py-3.5 font-display text-[16px] tracking-wide text-bone shadow-[0_5px_0_#7e1217]"
    >
      <span
        className="absolute inset-y-0 left-0 bg-blood-dark"
        style={{ width: `${p * 100}%` }}
        aria-hidden
      />
      <span className="relative">{children}</span>
    </button>
  );
}
