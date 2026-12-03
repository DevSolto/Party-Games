import { motion } from 'motion/react';
import type { Historia } from './types';

function Caveiras({ n }: { n: number }) {
  return (
    <span className="tracking-[0.15em]" aria-label={`dificuldade ${n} de 3`}>
      {[1, 2, 3].map((i) => (
        <span key={i} className={i <= n ? 'text-blood' : 'text-bone-edge'}>
          ✦
        </span>
      ))}
    </span>
  );
}

const face =
  'backface-hidden ink-border absolute inset-0 flex flex-col rounded-[6px] bg-bone p-6 text-ink shadow-[0_10px_0_#b9b5a8,0_11px_0_#8e8a7e,0_24px_30px_rgba(0,0,0,.55)]';

/** Carta que vira: frente com título + enigma, verso com a solução. */
export function Card({ h, revelada }: { h: Historia; revelada: boolean }) {
  return (
    <div className="relative mx-auto aspect-[5/8] w-full max-w-[340px] [perspective:1200px]">
      <motion.div
        className="preserve-3d relative h-full w-full"
        animate={{ rotateY: revelada ? 180 : 0 }}
        transition={{ type: 'spring', stiffness: 160, damping: 20 }}
      >
        {/* frente */}
        <div className={face}>
          <h2 className="font-display text-[28px] leading-[1.02] tracking-[-0.02em]">{h.titulo}</h2>
          <div className="mt-3 h-[3px] w-14 bg-blood" />
          <div className="flex flex-1 items-center justify-center">
            <span className="font-display text-[120px] leading-none text-blood/90 select-none" aria-hidden>
              ?
            </span>
          </div>
          <p className="text-[17px] leading-snug font-semibold">{h.enigma}</p>
          <div className="mt-4 flex items-center justify-between text-[11px] font-bold text-[#6e6a60]">
            <span>
              História <span className="text-blood">Cabeluda</span>
            </span>
            <Caveiras n={h.dificuldade} />
          </div>
        </div>

        {/* verso */}
        <div className={`${face} [transform:rotateY(180deg)]`}>
          <p className="text-[11px] font-bold tracking-[0.2em] text-blood">O QUE ACONTECEU</p>
          <h2 className="mt-1 font-display text-[22px] leading-[1.05] tracking-[-0.02em]">{h.titulo}</h2>
          <div className="mt-3 h-[3px] w-14 bg-blood" />
          <div className="mt-4 flex-1 overflow-y-auto pr-1">
            <p className="text-[16px] leading-snug">{h.solucao}</p>
          </div>
          <div className="mt-4 flex flex-wrap gap-1.5">
            {h.tags.map((t) => (
              <span key={t} className="rounded-full bg-ink px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-bone">
                {t}
              </span>
            ))}
          </div>
        </div>
      </motion.div>
    </div>
  );
}
