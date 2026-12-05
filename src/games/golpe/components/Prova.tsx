import { useState } from 'react';
import { motion, useMotionValue, useTransform, animate } from 'motion/react';
import { ROLES } from '../cast';
import type { Role } from '../types';
import { Carta } from './Carta';
import { vibrate } from '../util';

/**
 * Contestação estilo Tinder: escolhe a carta, vira o celular pra mesa e desliza.
 * Direita = falei a verdade. Esquerda = blefei.
 */
export function Prova({
  cards,
  role,
  challengerName,
  onDone,
}: {
  cards: { role: Role; dead: boolean }[];
  role: Role;
  challengerName: string;
  onDone: (index: number, truth: boolean) => void;
}) {
  const live = cards.map((c, i) => ({ ...c, i })).filter((c) => !c.dead);
  const [idx, setIdx] = useState<number | null>(live.length === 1 ? live[0].i : null);
  const x = useMotionValue(0);
  const rotate = useTransform(x, [-200, 200], [-18, 18]);
  const yes = useTransform(x, [20, 120], [0, 1]);
  const no = useTransform(x, [-120, -20], [1, 0]);

  const finish = (truth: boolean) => {
    if (idx === null) return;
    vibrate(truth ? [20, 40, 20] : 60);
    animate(x, truth ? 600 : -600, { duration: 0.25 });
    window.setTimeout(() => onDone(idx, truth), 220);
  };

  return (
    <div className="fixed inset-0 z-30 flex flex-col items-center bg-ink px-5 pt-[max(1.5rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))]">
      <p className="text-[12px] font-bold tracking-widest text-blood">FAKE NEWS!</p>
      <h2 className="mt-1 text-center font-display text-[24px] leading-tight">
        {challengerName} duvida que você é {ROLES[role].curto}.
      </h2>

      {idx === null ? (
        <>
          <p className="mt-6 text-[15px] text-mute">Escolha a carta que vai mostrar:</p>
          <div className="mt-4 grid w-full grid-cols-2 gap-3">
            {live.map((c) => (
              <Carta key={c.i} role={c.role} onClick={() => setIdx(c.i)} />
            ))}
          </div>
        </>
      ) : (
        <>
          <p className="mt-3 text-center text-[14px] font-bold text-bone/80">
            Vira o celular pra mesa e desliza.
            <br />
            <span className="text-acid">Direita: falei a verdade</span> · <span className="text-blood">Esquerda: blefei</span>
          </p>
          <div className="relative mt-6 flex flex-1 items-center justify-center">
            <motion.div
              drag="x"
              dragSnapToOrigin
              style={{ x, rotate }}
              onDragEnd={(_, info) => {
                if (info.offset.x > 110) finish(true);
                else if (info.offset.x < -110) finish(false);
              }}
              className="relative cursor-grab touch-none active:cursor-grabbing"
            >
              <Carta role={cards[idx].role} size="lg" />
              <motion.span
                style={{ opacity: yes }}
                className="absolute top-6 left-4 -rotate-12 rounded-[6px] border-[4px] border-acid px-2 font-display text-[30px] text-acid"
              >
                VERDADE
              </motion.span>
              <motion.span
                style={{ opacity: no }}
                className="absolute top-6 right-4 rotate-12 rounded-[6px] border-[4px] border-blood px-2 font-display text-[30px] text-blood"
              >
                BLEFE
              </motion.span>
            </motion.div>
          </div>
          <div className="flex w-full gap-3">
            <button onClick={() => finish(false)} className="flex-1 rounded-[10px] border border-blood py-3 font-display text-blood">
              ← Blefei
            </button>
            <button onClick={() => finish(true)} className="flex-1 rounded-[10px] border border-acid py-3 font-display text-acid">
              Verdade →
            </button>
          </div>
          {live.length > 1 && (
            <button onClick={() => setIdx(null)} className="mt-3 text-[13px] font-bold text-mute">
              Trocar carta
            </button>
          )}
        </>
      )}
    </div>
  );
}
