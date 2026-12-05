import { lazy, Suspense, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';

const Cabeluda = lazy(() => import('./games/cabeluda/App'));
const AmigoLixo = lazy(() => import('./games/amigo-lixo/App'));
const SemNocao = lazy(() => import('./games/sem-nocao/App'));
const Golpe = lazy(() => import('./games/golpe/App'));
const GolpeDemo = lazy(() => import('./games/golpe/Demo'));
const LixoDemo = lazy(() => import('./games/amigo-lixo/Demo'));

type Id = 'amigo-lixo' | 'cabeluda' | 'sem-nocao' | 'golpe' | 'golpe-demo' | 'amigo-lixo-demo';

const JOGOS: {
  id: Id;
  nome: [string, string];
  frase: string;
  info: string;
  cor: string;
  corTexto: string;
}[] = [
  {
    id: 'amigo-lixo',
    nome: ['Amigo', 'Lixo'],
    frase: 'Uma carta, todo mundo aponta. Quem levar mais dedo, leva lixo.',
    info: '3+ pessoas · online ou num celular só · juiz rotativo',
    cor: '#c6f03a',
    corTexto: '#0e0e0e',
  },
  {
    id: 'cabeluda',
    nome: ['História', 'Cabeluda'],
    frase: 'Enigmas mórbidos. Um lê, o resto pergunta. Só vale sim ou não.',
    info: '2+ pessoas · dedução',
    cor: '#d62828',
    corTexto: '#f2f0ea',
  },
  {
    id: 'sem-nocao',
    nome: ['Sem', 'Noção'],
    frase: 'Complete a frase com a carta mais sem noção da mão. O juiz da rodada escolhe a melhor.',
    info: '3+ pessoas · cada um no seu celular · +18',
    cor: '#39d26b',
    corTexto: '#0e0e0e',
  },
  {
    id: 'golpe',
    nome: ['Golpe de', 'Estado'],
    frase: 'Blefe, fake news e conchavo. Diga que é quem quiser, conteste quem mente. O último no poder vence.',
    info: '2 a 10 pessoas · cada um no seu celular · blefe',
    cor: '#3a86ff',
    corTexto: '#f2f0ea',
  },
];

const ler = (): Id | null => {
  const h = location.hash.replace(/^#\/?/, '').split('?')[0];
  if (JOGOS.some((j) => j.id === h)) return h as Id;
  if (h === 'golpe-demo') return h; // partida só de bots, pra assistir
  if (h === 'amigo-lixo-demo') return h; // você + bots, pra testar
  // link de convite do Sem Noção: /?c=CODIGO
  if (!h && new URLSearchParams(location.search).has('c')) return 'sem-nocao';
  // convite do Amigo Lixo online: /?l=CODIGO
  if (!h && new URLSearchParams(location.search).has('l')) return 'amigo-lixo';
  // convite do Golpe de Estado: /?g=CODIGO
  if (!h && new URLSearchParams(location.search).has('g')) return 'golpe';
  return null;
};

export default function App() {
  const [jogo, setJogo] = useState<Id | null>(ler);
  const [splash, setSplash] = useState(() => !ler());

  useEffect(() => {
    const on = () => setJogo(ler());
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  useEffect(() => {
    if (!splash) return;
    const id = window.setTimeout(() => setSplash(false), 1300);
    return () => window.clearTimeout(id);
  }, [splash]);

  const abrir = (id: Id) => {
    location.hash = id;
  };
  const sair = () => {
    // limpa hash e ?c= / ?g= / ?l= do convite, sem empilhar histórico
    history.replaceState(null, '', location.pathname);
    setJogo(null);
  };

  if (jogo) {
    return (
      <Suspense fallback={<div className="min-h-full bg-ink" />}>
        {jogo === 'cabeluda' ? (
          <Cabeluda onSair={sair} />
        ) : jogo === 'sem-nocao' ? (
          <SemNocao onSair={sair} />
        ) : jogo === 'amigo-lixo-demo' ? (
          <LixoDemo onSair={sair} />
        ) : jogo === 'golpe-demo' ? (
          <GolpeDemo onSair={sair} />
        ) : jogo === 'golpe' ? (
          <Golpe onSair={sair} />
        ) : (
          <AmigoLixo onSair={sair} />
        )}
      </Suspense>
    );
  }

  return (
    <div className="mx-auto flex min-h-full max-w-[480px] flex-col px-5 pt-[max(env(safe-area-inset-top),20px)] pb-[max(env(safe-area-inset-bottom),20px)]">
      <AnimatePresence>
        {splash && (
          <motion.div
            className="fixed inset-0 z-40 flex items-center justify-center bg-ink"
            onClick={() => setSplash(false)}
            exit={{ opacity: 0, transition: { duration: 0.3 } }}
          >
            <Titulo anim />
          </motion.div>
        )}
      </AnimatePresence>

      <header className="pt-6">
        <Titulo />
        <p className="mt-3 text-[15px] text-mute">Um celular, uma roda de amigos. Escolha o jogo.</p>
      </header>

      <div className="mt-8 flex flex-col gap-4">
        {JOGOS.map((j, i) => (
          <motion.button
            key={j.id}
            onClick={() => {
              try {
                navigator.vibrate?.(10);
              } catch {
                /* sem vibração */
              }
              abrir(j.id);
            }}
            className="btn-press flex flex-col rounded-[14px] border border-slab-edge bg-slab p-5 text-left"
            style={{ boxShadow: `0 5px 0 ${j.cor}`, ['--btn-edge' as string]: j.cor }}
            initial={{ y: 30, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: 0.1 + i * 0.08, type: 'spring', stiffness: 260, damping: 24 }}
          >
            <span className="font-display text-[30px] leading-[0.95] tracking-[-0.02em]">
              {j.nome[0]}{' '}
              <span className="inline-block -rotate-1 rounded-[5px] px-1.5" style={{ background: j.cor, color: j.corTexto }}>
                {j.nome[1]}
              </span>
            </span>
            <span className="mt-3 text-[15px] leading-snug text-bone/85">{j.frase}</span>
            <span className="mt-3 text-[11px] font-bold tracking-[0.18em] text-mute uppercase">{j.info}</span>
          </motion.button>
        ))}
      </div>

      <p className="mt-auto pt-10 text-center text-[12px] text-mute">Mais jogos em breve.</p>
    </div>
  );
}

function Titulo({ anim = false }: { anim?: boolean }) {
  return (
    <motion.h1
      className={`font-display leading-[0.92] tracking-[-0.03em] ${anim ? 'text-center text-[54px]' : 'text-[46px]'}`}
      initial={anim ? { scale: 2.6, opacity: 0 } : false}
      animate={{ scale: 1, opacity: 1 }}
      transition={{ duration: 0.25, delay: 0.15, ease: [0.2, 0.9, 0.3, 1] }}
    >
      Party
      <br />
      <span className="text-slime">Ga</span>
      <span className="text-blood">mes</span>
    </motion.h1>
  );
}
