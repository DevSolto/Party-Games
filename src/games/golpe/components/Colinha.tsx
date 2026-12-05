import { motion } from 'motion/react';
import { ACTIONS, ACTION_IDS, ROLES, ROLE_IDS } from '../cast';

/** Regras resumidas + equivalência com o jogo de blefe clássico, pra quem já conhece. */
export function Colinha({ onClose }: { onClose: () => void }) {
  return (
    <motion.div
      className="fixed inset-0 z-40 flex items-end justify-center bg-ink/80"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
    >
      <motion.div
        className="no-scrollbar max-h-[88dvh] w-full max-w-md overflow-y-auto rounded-t-[18px] border border-slab-edge bg-slab px-5 pt-5 pb-[max(1.5rem,env(safe-area-inset-bottom))]"
        initial={{ y: 80 }}
        animate={{ y: 0 }}
        exit={{ y: 80 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h2 className="font-display text-[26px]">Colinha</h2>
          <button onClick={onClose} className="text-[14px] font-bold text-mute">
            Fechar
          </button>
        </div>

        <p className="mt-2 text-[14px] leading-relaxed text-bone/85">
          Cada um tem 2 <b>apoios</b> (cartas escondidas) e começa com 2 de <b>verba</b>. Na sua vez, faça uma ação. Pode
          dizer que é qualquer personagem, tendo a carta ou não. Quem perde os 2 apoios é <b>cassado</b>. O último que
          sobrar toma o poder.
        </p>
        <p className="mt-2 text-[14px] leading-relaxed text-bone/85">
          <b>Fake news!</b> contesta quem disse ser um personagem. O contestado escolhe uma carta, mostra o celular pra mesa
          e desliza: <b>direita</b> se falou a verdade, <b>esquerda</b> se blefou. Quem errou perde um apoio. Quem provou a
          verdade troca a carta mostrada por outra dos bastidores.
        </p>
        <p className="mt-2 text-[14px] leading-relaxed text-bone/85">
          Com 10 ou mais de verba, o Golpe de Estado é obrigatório.
        </p>

        <h3 className="mt-5 text-[12px] font-bold tracking-widest text-mute">PERSONAGENS</h3>
        <div className="mt-2 flex flex-col gap-2">
          {ROLE_IDS.map((id) => {
            const r = ROLES[id];
            return (
              <div key={id} className="rounded-[10px] p-3" style={{ background: r.cor, color: r.texto }}>
                <div className="flex items-baseline justify-between gap-2">
                  <span className="font-display text-[17px]">{r.nome}</span>
                  <span className="shrink-0 rounded bg-ink/25 px-1.5 py-0.5 text-[10px] font-black tracking-wider">
                    = {r.original.toUpperCase()}
                  </span>
                </div>
                <p className="mt-1 text-[13px] font-bold">{r.acao ?? 'Sem ação própria.'}</p>
                {r.veto && <p className="text-[13px] font-bold opacity-85">{r.veto}</p>}
              </div>
            );
          })}
        </div>

        <h3 className="mt-5 text-[12px] font-bold tracking-widest text-mute">AÇÕES</h3>
        <div className="mt-2 divide-y divide-slab-edge rounded-[10px] border border-slab-edge">
          {ACTION_IDS.map((id) => {
            const a = ACTIONS[id];
            return (
              <div key={id} className="flex items-start justify-between gap-3 px-3 py-2">
                <div>
                  <p className="text-[14px] font-bold">
                    {a.label}
                    {a.claim && <span className="text-mute"> · {ROLES[a.claim].curto}</span>}
                  </p>
                  <p className="text-[12px] text-mute">{a.desc}</p>
                </div>
                <span className="shrink-0 text-[10px] font-black tracking-wider text-mute">= {a.original.toUpperCase()}</span>
              </div>
            );
          })}
        </div>

        <p className="mt-5 text-center text-[11px] text-mute">
          Obra de ficção. Os nomes da direita são do jogo de blefe clássico, só pra comparação.
        </p>
      </motion.div>
    </motion.div>
  );
}
