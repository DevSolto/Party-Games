import { useMemo, useState } from 'react';

const NOMES = ['Ana', 'Beto', 'Cris', 'Duda', 'Edu', 'Fafá', 'Gui', 'Hel', 'Iza', 'Juca'];

/** /#golpe-demo?n=4 — abre N celulares lado a lado, cada um é um bot jogando. */
export default function Demo({ onSair }: { onSair: () => void }) {
  const q = new URLSearchParams(location.hash.split('?')[1] || location.search);
  const [n, setN] = useState(() => Math.max(2, Math.min(10, Number(q.get('n')) || 4)));
  const [vel, setVel] = useState(() => Number(q.get('vel')) || 1);
  const [run, setRun] = useState(0);
  const code = useMemo(() => {
    const L = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
    return Array.from({ length: 4 }, () => L[Math.floor(Math.random() * L.length)]).join('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [run, n]);

  const url = (i: number) =>
    `${location.pathname}?g=${code}&bot=${NOMES[i]}&n=${n}&vel=${vel}${i === 0 ? '&host=1' : ''}#golpe`;

  return (
    <div className="flex min-h-full flex-col bg-ink p-4">
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <button onClick={onSair} className="text-[14px] font-bold text-mute">
          ← Jogos
        </button>
        <h1 className="font-display text-[22px]">
          Golpe <span className="text-blood">de Estado</span> · bots
        </h1>
        <span className="text-[13px] text-mute">sala {code}</span>
        <label className="ml-auto flex items-center gap-2 text-[13px] font-bold">
          Bots
          <select value={n} onChange={(e) => setN(Number(e.target.value))} className="rounded bg-slab px-2 py-1">
            {[2, 3, 4, 5, 6, 7, 8].map((k) => (
              <option key={k}>{k}</option>
            ))}
          </select>
        </label>
        <label className="flex items-center gap-2 text-[13px] font-bold">
          Velocidade
          <select value={vel} onChange={(e) => setVel(Number(e.target.value))} className="rounded bg-slab px-2 py-1">
            <option value={0.5}>lenta</option>
            <option value={1}>normal</option>
            <option value={2}>rápida</option>
          </select>
        </label>
        <button onClick={() => setRun((r) => r + 1)} className="rounded-[8px] bg-blood px-3 py-1.5 text-[13px] font-bold">
          Nova mesa
        </button>
      </div>
      <div className="flex flex-wrap justify-center gap-3" key={code + vel}>
        {Array.from({ length: n }, (_, i) => (
          <div key={i} className="flex flex-col items-center gap-1">
            <span className="text-[12px] font-bold text-mute">
              {NOMES[i]}
              {i === 0 && ' (host)'}
            </span>
            <div className="h-[640px] w-[300px] overflow-hidden rounded-[22px] border-4 border-slab-edge">
              <iframe title={NOMES[i]} src={url(i)} className="h-[853px] w-[400px] origin-top-left scale-75 border-0" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
