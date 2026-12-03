import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import dados from './historias.json';
import type { Historia, Tag } from './types';
import { IDADES, TAGS } from './types';
import { load, save } from './store';
import { Button } from './Button';
import { Card } from './Card';
import { HoldButton } from './HoldButton';

const TODAS = dados as Historia[];

function sortear(pool: Historia[]): Historia | null {
  if (!pool.length) return null;
  return pool[Math.floor(Math.random() * pool.length)];
}

export default function App({ onSair }: { onSair: () => void }) {
  const [saved, setSaved] = useState(load);
  const [atual, setAtual] = useState<Historia | null>(null);
  const [revelada, setRevelada] = useState(false);
  const [regras, setRegras] = useState(false);
  const [splash, setSplash] = useState(true);

  useEffect(() => save(saved), [saved]);
  useEffect(() => {
    const id = window.setTimeout(() => setSplash(false), 1600);
    return () => window.clearTimeout(id);
  }, []);

  const filtradas = useMemo(
    () => TODAS.filter((h) => h.classificacao <= saved.idade && h.tags.some((t) => saved.tags.includes(t))),
    [saved.tags, saved.idade],
  );
  const restantes = useMemo(
    () => filtradas.filter((h) => !saved.jogadas.includes(h.id)),
    [filtradas, saved.jogadas],
  );

  const toggleTag = (t: Tag) =>
    setSaved((s) => {
      const tags = s.tags.includes(t) ? s.tags.filter((x) => x !== t) : [...s.tags, t];
      return tags.length ? { ...s, tags } : s;
    });

  const marcarJogada = (h: Historia) =>
    setSaved((s) => (s.jogadas.includes(h.id) ? s : { ...s, jogadas: [...s.jogadas, h.id] }));

  const nova = () => {
    const pool = atual ? restantes.filter((h) => h.id !== atual.id) : restantes;
    setRevelada(false);
    setAtual(sortear(pool));
  };

  const proxima = () => {
    if (atual) marcarJogada(atual);
    nova();
  };

  const zerar = () => setSaved((s) => ({ ...s, jogadas: [] }));

  return (
    <div className="mx-auto flex min-h-full max-w-[480px] flex-col px-5 pt-[max(env(safe-area-inset-top),20px)] pb-[max(env(safe-area-inset-bottom),20px)]">
      <AnimatePresence>
        {splash && (
          <motion.div
            className="fixed inset-0 z-40 flex flex-col items-center justify-center bg-ink"
            onClick={() => setSplash(false)}
            exit={{ opacity: 0, transition: { duration: 0.3 } }}
          >
            <motion.h1
              className="text-center font-display text-[48px] leading-[0.95] tracking-[-0.03em]"
              initial={{ scale: 2.6, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ duration: 0.25, delay: 0.2, ease: [0.2, 0.9, 0.3, 1] }}
            >
              História
              <br />
              <span className="text-blood">Cabeluda</span>
            </motion.h1>
            <motion.p
              className="mt-4 text-[12px] font-bold tracking-[0.25em] text-mute"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.7 }}
            >
              ENIGMAS MÓRBIDOS · +18
            </motion.p>
          </motion.div>
        )}
      </AnimatePresence>

      {!atual ? (
        <main className="flex flex-1 flex-col">
          <header className="pt-2">
            <button onClick={onSair} className="text-[14px] font-bold text-mute">← Jogos</button>
            <h1 className="mt-4 font-display text-[44px] leading-[0.95] tracking-[-0.03em]">
              História
              <br />
              <span className="text-blood">Cabeluda</span>
            </h1>
            <p className="mt-3 text-[15px] text-mute">
              Um lê o enigma. O resto pergunta. Só vale resposta de sim ou não.
            </p>
          </header>

          <section className="mt-8">
            <p className="mb-2 text-[11px] font-bold tracking-[0.2em] text-mute">QUE TIPO DE HISTÓRIA</p>
            <div className="flex flex-wrap gap-2">
              {TAGS.map((t) => {
                const on = saved.tags.includes(t.id);
                return (
                  <button
                    key={t.id}
                    onClick={() => toggleTag(t.id)}
                    aria-pressed={on}
                    className={`rounded-full border px-4 py-2 text-[14px] font-bold transition-colors ${
                      on ? 'border-blood bg-blood text-bone' : 'border-slab-edge text-mute'
                    }`}
                  >
                    {t.label}
                  </button>
                );
              })}
            </div>
          </section>

          <section className="mt-8">
            <p className="mb-2 text-[11px] font-bold tracking-[0.2em] text-mute">QUEM ESTÁ JOGANDO</p>
            <div className="grid grid-cols-4 gap-1 rounded-full border border-slab-edge p-1">
              {IDADES.map((i) => (
                <button
                  key={i.id}
                  onClick={() => setSaved((s) => ({ ...s, idade: i.id }))}
                  aria-pressed={saved.idade === i.id}
                  className={`rounded-full py-2 text-[14px] font-bold transition-colors ${
                    saved.idade === i.id ? 'bg-bone text-ink' : 'text-mute'
                  }`}
                >
                  {i.label}
                </button>
              ))}
            </div>
            {saved.idade === 0 && <p className="mt-2 text-[13px] text-mute">Só histórias que dá pra jogar com crianças.</p>}
          </section>

          <section className="mt-8 rounded-[12px] border border-slab-edge bg-slab p-4">
            <p className="font-display text-[32px] leading-none">
              {restantes.length}
              <span className="text-[16px] text-mute"> / {filtradas.length}</span>
            </p>
            <p className="mt-1 text-[13px] text-mute">histórias que vocês ainda não jogaram</p>
            {saved.jogadas.length > 0 && (
              <button onClick={zerar} className="mt-3 text-[13px] font-bold text-blood underline underline-offset-4">
                Zerar e jogar todas de novo
              </button>
            )}
          </section>

          <div className="mt-auto flex flex-col gap-3 pt-8">
            <Button onClick={nova} disabled={!restantes.length}>
              {restantes.length ? 'Sortear história' : 'Acabaram as histórias'}
            </Button>
            <Button variant="ghost" onClick={() => setRegras(true)}>
              Como jogar
            </Button>
          </div>
        </main>
      ) : (
        <main className="flex flex-1 flex-col">
          <div className="flex items-center justify-between pb-4">
            <button onClick={() => setAtual(null)} className="text-[14px] font-bold text-mute">
              ← Início
            </button>
            <span className="text-[12px] font-bold text-mute">
              {restantes.length} restantes
            </span>
          </div>

          <AnimatePresence mode="wait">
            <motion.div
              key={atual.id}
              className="flex flex-1 items-center"
              initial={{ y: 60, opacity: 0, rotate: -3 }}
              animate={{ y: 0, opacity: 1, rotate: 0 }}
              exit={{ y: -40, opacity: 0, rotate: 4 }}
              transition={{ type: 'spring', stiffness: 260, damping: 24 }}
            >
              <Card h={atual} revelada={revelada} />
            </motion.div>
          </AnimatePresence>

          <div className="flex flex-col gap-3 pt-6">
            {!revelada ? (
              <>
                <HoldButton onDone={() => setRevelada(true)}>Segure para ver a solução</HoldButton>
                <Button variant="ghost" onClick={nova} disabled={restantes.length <= 1}>
                  Pular esta
                </Button>
              </>
            ) : (
              <>
                <Button onClick={proxima}>Próxima história</Button>
                <Button variant="ghost" onClick={() => setRevelada(false)}>
                  Esconder solução
                </Button>
              </>
            )}
          </div>
        </main>
      )}

      <AnimatePresence>
        {regras && (
          <motion.div
            className="fixed inset-0 z-30 flex items-end bg-black/70"
            onClick={() => setRegras(false)}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <motion.div
              className="mx-auto w-full max-w-[480px] rounded-t-[18px] border-t border-slab-edge bg-slab px-6 pt-6 pb-[max(env(safe-area-inset-bottom),24px)]"
              onClick={(e) => e.stopPropagation()}
              initial={{ y: 400 }}
              animate={{ y: 0 }}
              exit={{ y: 400 }}
              transition={{ type: 'spring', stiffness: 320, damping: 32 }}
            >
              <h2 className="font-display text-[26px]">Como jogar</h2>
              <ol className="mt-4 list-decimal space-y-2 pl-5 text-[15px] leading-snug text-bone/90">
                <li>Um jogador é o narrador e fica com o celular.</li>
                <li>Ele sorteia uma história e lê em voz alta o título e o enigma.</li>
                <li>Só o narrador vê a solução (segure o botão vermelho, longe dos olhos alheios).</li>
                <li>Os outros fazem perguntas que se respondem com sim ou não. O narrador pode dizer "irrelevante".</li>
                <li>Quem contar o que realmente aconteceu vira o próximo narrador.</li>
              </ol>
              <Button variant="bone" className="mt-6 w-full" onClick={() => setRegras(false)}>
                Entendi
              </Button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
