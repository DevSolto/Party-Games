import { useMemo, useState } from 'react';

const NOMES = ['Ana', 'Beto', 'Cris', 'Duda', 'Edu', 'Fafá', 'Gui', 'Hel'];

/** /#amigo-lixo-demo?n=3 — você (host) num celular e N bots nos outros, na mesma sala. */
export default function Demo({ onSair }: { onSair: () => void }) {
  const q = new URLSearchParams(location.hash.split('?')[1] || location.search);
  const [n, setN] = useState(() => Math.max(2, Math.min(8, Number(q.get('n')) || 3)));
  const [vel, setVel] = useState(() => Number(q.get('vel')) || 1);
  const [run, setRun] = useState(0);
  const code = useMemo(() => {
    const L = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
    return Array.from({ length: 4 }, () => L[Math.floor(Math.random() * L.length)]).join('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [run, n]);

  const voce = `${location.pathname}?l=${code}&demo=host&nome=Você#amigo-lixo`;
  const bot = (i: number) => `${location.pathname}?l=${code}&bot=${NOMES[i]}&vel=${vel}#amigo-lixo`;
  const celular = (title: string, src: string, destaque = false) => (
    <div key={title} className="flex flex-col items-center gap-1">
      <span className={`text-[12px] font-bold ${destaque ? 'text-slime' : 'text-mute'}`}>{title}</span>
      <div className={`h-[640px] w-[300px] overflow-hidden rounded-[22px] border-4 ${destaque ? 'border-slime' : 'border-slab-edge'}`}>
        <iframe title={title} src={src} className="h-[853px] w-[400px] origin-top-left scale-75 border-0" />
      </div>
    </div>
  );

  return (
    <div className="flex min-h-full flex-col bg-ink p-4">
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <button onClick={onSair} className="text-[14px] font-bold text-mute">
          ← Jogos
        </button>
        <h1 className="font-display text-[22px]">
          Amigo <span className="rounded bg-slime px-1 text-ink">Lixo</span> · teste com bots
        </h1>
        <span className="text-[13px] text-mute">sala {code} · você é o host: aperte Começar quando os bots entrarem</span>
        <label className="ml-auto flex items-center gap-2 text-[13px] font-bold">
          Bots
          <select value={n} onChange={(e) => setN(Number(e.target.value))} className="rounded bg-slab px-2 py-1">
            {[2, 3, 4, 5, 6, 7].map((k) => (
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
        <button onClick={() => setRun((r) => r + 1)} className="rounded-[8px] bg-slime px-3 py-1.5 text-[13px] font-bold text-ink">
          Nova sala
        </button>
      </div>
      <div className="flex flex-wrap justify-center gap-3" key={code + vel}>
        {celular('Você (host)', voce, true)}
        {Array.from({ length: n }, (_, i) => celular(NOMES[i], bot(i)))}
      </div>
    </div>
  );
}
