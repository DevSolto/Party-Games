import type { Carta } from './types';
import { valor } from './types';

/** Carta de pergunta: a frase inteira, com tamanho ajustado ao comprimento. */
const tamanho = (t: string) => (t.length > 95 ? 23 : t.length > 70 ? 26 : t.length > 45 ? 29 : 33);

export function Card({ c }: { c: Carta }) {
  const v = valor(c);
  const maos = c.tipo === 'maos';
  return (
    <div className="ink-border relative mx-auto flex aspect-[5/7] w-full max-w-[340px] flex-col rounded-[6px] bg-bone p-6 text-ink shadow-[0_10px_0_#b8b5a6,0_11px_0_#8e8b7e,0_24px_30px_rgba(0,0,0,.55)]">
      <div className="flex items-start justify-between gap-3">
        <span
          className={`rounded-full px-2.5 py-1 text-[10px] font-bold tracking-[0.18em] ${
            maos ? 'bg-rot text-bone' : 'bg-ink text-slime'
          }`}
        >
          {maos ? 'MÃOS PRO ALTO' : 'APONTA'}
        </span>
        <span className="font-display text-[13px]" aria-label={`vale ${v} de lixo`}>
          {'🗑'.repeat(v)}
          <span className="ml-1">+{v}</span>
        </span>
      </div>
      <div className="flex flex-1 items-center py-4">
        <p className="font-display leading-[1.08] tracking-[-0.02em]" style={{ fontSize: tamanho(c.texto) }}>
          {c.texto}
        </p>
      </div>
      <div className="mt-4 flex items-center justify-between text-[11px] font-bold text-[#6e6a60]">
        <span>
          Amigo <span className="rounded bg-ink px-1 text-slime">Lixo</span>
        </span>
        <span className="uppercase tracking-wider">{c.tags.join(' · ')}</span>
      </div>
    </div>
  );
}
