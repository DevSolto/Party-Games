import { lazy, Suspense, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import Local, { Logo } from './Local';
import { Button } from './Button';
import { temSessao } from './net';

const Online = lazy(() => import('./Online'));

type Modo = 'menu' | 'online' | 'local';

/** Convite (?l=CODIGO) ou sala aberta: vai direto pro online. */
const inicial = (): Modo => (new URLSearchParams(location.search).has('l') || temSessao() ? 'online' : 'menu');

export default function App({ onSair }: { onSair: () => void }) {
  const [modo, setModo] = useState<Modo>(inicial);
  const [splash, setSplash] = useState(() => inicial() === 'menu');
  useEffect(() => {
    if (!splash) return;
    const id = window.setTimeout(() => setSplash(false), 1600);
    return () => window.clearTimeout(id);
  }, [splash]);

  const menu = () => {
    // tira o ?l= do convite sem empilhar histórico
    history.replaceState(null, '', location.pathname + location.hash);
    setModo('menu');
  };

  if (modo !== 'menu') {
    return (
      <Suspense fallback={<div className="min-h-full bg-ink" />}>
        {modo === 'online' ? <Online onSair={menu} /> : <Local onSair={menu} />}
      </Suspense>
    );
  }

  return (
    <div className="mx-auto flex min-h-full max-w-[480px] flex-col px-5 pt-[max(env(safe-area-inset-top),20px)] pb-[max(env(safe-area-inset-bottom),20px)]">
      <AnimatePresence>
        {splash && (
          <motion.div
            className="fixed inset-0 z-40 flex flex-col items-center justify-center bg-ink"
            onClick={() => setSplash(false)}
            exit={{ opacity: 0, transition: { duration: 0.3 } }}
          >
            <Logo big />
            <motion.p
              className="mt-4 text-[12px] font-bold tracking-[0.25em] text-mute"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.7 }}
            >
              QUEM AQUI É O MAIS LIXO?
            </motion.p>
          </motion.div>
        )}
      </AnimatePresence>

      <header className="pt-2">
        <button onClick={onSair} className="mb-4 text-[14px] font-bold text-mute">
          ← Jogos
        </button>
        <Logo />
        <p className="mt-3 text-[15px] text-mute">Uma carta, todo mundo aponta ao mesmo tempo. Quem levar mais dedo, leva lixo.</p>
      </header>

      <div className="mt-auto flex flex-col gap-4 pt-10">
        <div>
          <Button className="w-full" onClick={() => setModo('online')}>
            Jogar online
          </Button>
          <p className="mt-2 text-[13px] text-mute">Cada um no seu celular. O juiz muda a cada rodada e escolhe a carta.</p>
        </div>
        <div>
          <Button variant="bone" className="w-full" onClick={() => setModo('local')}>
            Um celular só
          </Button>
          <p className="mt-2 text-[13px] text-mute">Sem internet: o celular passa de mão em mão.</p>
        </div>
      </div>
    </div>
  );
}
