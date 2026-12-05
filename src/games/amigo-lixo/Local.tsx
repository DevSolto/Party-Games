import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import dados from '../../../server/data/amigo-lixo.json';
import type { Carta, Tag } from './types';
import { IDADES, METAS, TAGS, valor } from './types';
import { load, save, vibrate } from './store';
import { Button } from './Button';
import { Card } from './Card';

const TODAS = dados as Carta[];

const PRENDAS = [
  'Lê em voz alta a última conversa do seu WhatsApp (a gente escolhe qual).',
  'Posta um story elogiando o jogador com menos lixo.',
  'Paga a próxima rodada.',
  'Liga pra alguém da família e diz que ama, sem explicar nada.',
  'Deixa o grupo mudar sua foto de perfil por 24 horas.',
  'Imita cada jogador até alguém adivinhar quem é.',
  'Conta o mico mais vergonhoso que você nunca contou pra ninguém aqui.',
  'Fica de garçom da roda até a próxima partida.',
  'Manda “saudade de você” pro terceiro contato da sua lista.',
  'Faz um discurso de 30 segundos pedindo desculpas por ser lixo.',
];

type Tela = 'inicio' | 'jogo' | 'fim';
type Fase = 'carta' | 'contagem' | 'votos';

function sortear<T>(pool: T[]): T | null {
  return pool.length ? pool[Math.floor(Math.random() * pool.length)] : null;
}

export default function Local({ onSair }: { onSair: () => void }) {
  const [saved, setSaved] = useState(load);
  const [tela, setTela] = useState<Tela>('inicio');
  const [atual, setAtual] = useState<Carta | null>(null);
  const [fase, setFase] = useState<Fase>('carta');
  const [marcados, setMarcados] = useState<number[]>([]);
  const [regras, setRegras] = useState(false);
  const [splash, setSplash] = useState(false); // o splash fica no menu do jogo
  const [aviso, setAviso] = useState<string | null>(null);
  const [prenda, setPrenda] = useState(PRENDAS[0]);

  useEffect(() => save(saved), [saved]);
  useEffect(() => {
    const id = window.setTimeout(() => setSplash(false), 1600);
    return () => window.clearTimeout(id);
  }, []);
  useEffect(() => {
    if (!aviso) return;
    const id = window.setTimeout(() => setAviso(null), 1800);
    return () => window.clearTimeout(id);
  }, [aviso]);

  const filtradas = useMemo(
    () => TODAS.filter((c) => c.classificacao <= saved.idade && c.tags.some((t) => saved.tags.includes(t))),
    [saved.tags, saved.idade],
  );
  const restantes = useMemo(() => filtradas.filter((c) => !saved.jogadas.includes(c.id)), [filtradas, saved.jogadas]);

  const jogadores = saved.jogadores;
  const emAndamento = jogadores.some((j) => j.lixo > 0);
  const maxLixo = Math.max(0, ...jogadores.map((j) => j.lixo));

  const toggleTag = (t: Tag) =>
    setSaved((s) => {
      const tags = s.tags.includes(t) ? s.tags.filter((x) => x !== t) : [...s.tags, t];
      return tags.length ? { ...s, tags } : s;
    });

  const proximaCarta = (excluir?: number) => {
    const pool = restantes.filter((c) => c.id !== excluir);
    setAtual(sortear(pool));
    setFase('carta');
    setMarcados([]);
  };

  const comecar = () => {
    setTela('jogo');
    proximaCarta();
  };

  const pular = () => atual && proximaCarta(atual.id);

  const marcarJogada = (id: number) =>
    setSaved((s) => (s.jogadas.includes(id) ? s : { ...s, jogadas: [...s.jogadas, id] }));

  const confirmar = () => {
    if (!atual) return;
    const v = valor(atual);
    const novos = jogadores.map((j, i) => (marcados.includes(i) ? { ...j, lixo: j.lixo + v } : j));
    setSaved((s) => ({
      ...s,
      jogadores: novos,
      jogadas: s.jogadas.includes(atual.id) ? s.jogadas : [...s.jogadas, atual.id],
    }));
    if (marcados.length) {
      vibrate([30, 40, 30]);
      setAviso(`${marcados.map((i) => jogadores[i].nome).join(', ')} +${v} 🗑`);
    }
    if (novos.some((j) => j.lixo >= saved.meta)) {
      setPrenda(sortear(PRENDAS) ?? PRENDAS[0]);
      setTela('fim');
      setAtual(null);
      return;
    }
    proximaCarta(atual.id);
  };

  const ninguem = () => {
    if (atual) marcarJogada(atual.id);
    proximaCarta(atual?.id);
  };

  const zerarPontos = () => setSaved((s) => ({ ...s, jogadores: s.jogadores.map((j) => ({ ...j, lixo: 0 })) }));

  const revanche = () => {
    zerarPontos();
    setTela('jogo');
    proximaCarta();
  };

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

      {tela === 'inicio' && (
        <Inicio
          saved={saved}
          setSaved={setSaved}
          toggleTag={toggleTag}
          restantes={restantes.length}
          filtradas={filtradas.length}
          emAndamento={emAndamento}
          onComecar={comecar}
          onNova={() => {
            zerarPontos();
            comecar();
          }}
          onRegras={() => setRegras(true)}
          onSair={onSair}
        />
      )}

      {tela === 'jogo' && (
        <main className="flex flex-1 flex-col">
          <div className="flex items-center justify-between pb-3">
            <button onClick={() => setTela('inicio')} className="text-[14px] font-bold text-mute">
              ← Início
            </button>
            <span className="text-[12px] font-bold text-mute">
              meta {saved.meta} 🗑 · {restantes.length} cartas
            </span>
          </div>

          <Placar jogadores={jogadores} maxLixo={maxLixo} meta={saved.meta} />

          {!atual ? (
            <div className="flex flex-1 flex-col items-center justify-center text-center">
              <p className="font-display text-[28px]">Acabaram as cartas</p>
              <p className="mt-2 text-[15px] text-mute">Zere as cartas jogadas no início ou libere mais tipos.</p>
              <Button className="mt-6" onClick={() => setTela('fim')}>
                Ver quem é o lixo
              </Button>
            </div>
          ) : fase === 'votos' ? (
            <Votos
              carta={atual}
              jogadores={jogadores}
              marcados={marcados}
              setMarcados={setMarcados}
              onConfirmar={confirmar}
              onNinguem={ninguem}
              onVoltar={() => setFase('carta')}
            />
          ) : (
            <>
              <AnimatePresence mode="wait">
                <motion.div
                  key={atual.id}
                  className="flex flex-1 items-center py-4"
                  initial={{ y: 60, opacity: 0, rotate: -3 }}
                  animate={{ y: 0, opacity: 1, rotate: 0 }}
                  exit={{ y: -40, opacity: 0, rotate: 4 }}
                  transition={{ type: 'spring', stiffness: 260, damping: 24 }}
                >
                  <Card c={atual} />
                </motion.div>
              </AnimatePresence>
              <div className="flex flex-col gap-3 pt-4">
                <Button onClick={() => setFase('contagem')}>
                  {atual.tipo === 'maos' ? '3, 2, 1… mãos pro alto!' : '3, 2, 1… apontem!'}
                </Button>
                <Button variant="ghost" onClick={pular} disabled={restantes.length <= 1}>
                  Pular carta
                </Button>
              </div>
            </>
          )}
        </main>
      )}

      {tela === 'fim' && (
        <Fim
          jogadores={jogadores}
          prenda={prenda}
          onOutraPrenda={() => setPrenda((p) => sortear(PRENDAS.filter((x) => x !== p)) ?? p)}
          onRevanche={revanche}
          onInicio={() => {
            zerarPontos();
            setTela('inicio');
          }}
        />
      )}

      <AnimatePresence>
        {fase === 'contagem' && atual && tela === 'jogo' && (
          <Contagem maos={atual.tipo === 'maos'} onFim={() => setFase('votos')} />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {aviso && (
          <motion.div
            className="pointer-events-none fixed inset-x-0 top-[max(env(safe-area-inset-top),16px)] z-30 flex justify-center px-5"
            initial={{ y: -60, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: -60, opacity: 0 }}
          >
            <span className="rounded-full bg-slime px-4 py-2 font-display text-[15px] text-ink shadow-[0_4px_0_#5f7a12]">
              {aviso}
            </span>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>{regras && <Regras onClose={() => setRegras(false)} />}</AnimatePresence>
    </div>
  );
}

export function Logo({ big = false }: { big?: boolean }) {
  return (
    <motion.h1
      className={`font-display leading-[0.92] tracking-[-0.03em] ${big ? 'text-center text-[52px]' : 'text-[46px]'}`}
      initial={big ? { scale: 2.6, opacity: 0 } : false}
      animate={{ scale: 1, opacity: 1 }}
      transition={{ duration: 0.25, delay: 0.2, ease: [0.2, 0.9, 0.3, 1] }}
    >
      Amigo
      <br />
      <span className="inline-block -rotate-2 rounded-[6px] bg-slime px-2 text-ink">Lixo</span>
    </motion.h1>
  );
}

export function Rotulo({ children }: { children: string }) {
  return <p className="mb-2 text-[11px] font-bold tracking-[0.2em] text-mute">{children}</p>;
}

function Inicio({
  saved,
  setSaved,
  toggleTag,
  restantes,
  filtradas,
  emAndamento,
  onComecar,
  onNova,
  onRegras,
  onSair,
}: {
  saved: ReturnType<typeof load>;
  setSaved: React.Dispatch<React.SetStateAction<ReturnType<typeof load>>>;
  toggleTag: (t: Tag) => void;
  restantes: number;
  filtradas: number;
  emAndamento: boolean;
  onComecar: () => void;
  onNova: () => void;
  onRegras: () => void;
  onSair: () => void;
}) {
  const [nome, setNome] = useState('');
  const input = useRef<HTMLInputElement>(null);
  const n = saved.jogadores.length;

  const add = () => {
    const limpo = nome.trim().slice(0, 16);
    if (!limpo) return;
    if (saved.jogadores.some((j) => j.nome.toLowerCase() === limpo.toLowerCase())) {
      setNome('');
      return;
    }
    setSaved((s) => ({ ...s, jogadores: [...s.jogadores, { nome: limpo, lixo: 0 }] }));
    setNome('');
    input.current?.focus();
  };

  const remover = (i: number) => setSaved((s) => ({ ...s, jogadores: s.jogadores.filter((_, k) => k !== i) }));

  return (
    <main className="flex flex-1 flex-col">
      <header className="pt-2">
        <button onClick={onSair} className="mb-4 text-[14px] font-bold text-mute">
          ← Voltar
        </button>
        <Logo />
        <p className="mt-3 text-[15px] text-mute">Uma carta, todo mundo aponta ao mesmo tempo. Quem levar mais dedo, leva lixo.</p>
      </header>

      <section className="mt-7">
        <Rotulo>QUEM ESTÁ NA RODA</Rotulo>
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            add();
          }}
        >
          <input
            ref={input}
            value={nome}
            onChange={(e) => setNome(e.target.value)}
            placeholder="Nome do amigo"
            maxLength={16}
            enterKeyHint="done"
            className="min-w-0 flex-1 rounded-[10px] border border-slab-edge bg-slab px-4 py-3 text-[16px] text-bone outline-none placeholder:text-mute focus:border-slime"
          />
          <button type="submit" className="rounded-[10px] bg-bone px-4 font-display text-[20px] text-ink" aria-label="Adicionar">
            +
          </button>
        </form>
        {n > 0 && (
          <div className="mt-3 flex flex-wrap gap-2">
            {saved.jogadores.map((j, i) => (
              <button
                key={j.nome}
                onClick={() => remover(i)}
                className="flex items-center gap-1.5 rounded-full border border-slab-edge bg-slab py-1.5 pr-2.5 pl-3.5 text-[14px] font-bold"
                aria-label={`Remover ${j.nome}`}
              >
                {j.nome}
                {j.lixo > 0 && <span className="text-slime">{j.lixo}</span>}
                <span className="text-mute">×</span>
              </button>
            ))}
          </div>
        )}
        {n < 3 && <p className="mt-2 text-[13px] text-mute">Precisa de pelo menos 3 pessoas. Faltam {3 - n}.</p>}
      </section>

      <section className="mt-7">
        <Rotulo>QUE TIPO DE CARTA</Rotulo>
        <div className="flex flex-wrap gap-2">
          {TAGS.map((t) => {
            const on = saved.tags.includes(t.id);
            return (
              <button
                key={t.id}
                onClick={() => toggleTag(t.id)}
                aria-pressed={on}
                className={`rounded-full border px-4 py-2 text-[14px] font-bold transition-colors ${
                  on ? 'border-slime bg-slime text-ink' : 'border-slab-edge text-mute'
                }`}
              >
                {t.label}
              </button>
            );
          })}
        </div>
      </section>

      <section className="mt-7 grid grid-cols-1 gap-5">
        <div>
          <Rotulo>IDADE DA RODA</Rotulo>
          <Segmento
            opcoes={IDADES.map((i) => ({ id: i.id, label: i.label }))}
            valor={saved.idade}
            onChange={(idade) => setSaved((s) => ({ ...s, idade }))}
          />
        </div>
        <div>
          <Rotulo>PERDE QUEM CHEGAR EM</Rotulo>
          <Segmento
            opcoes={METAS.map((m) => ({ id: m, label: `${m} 🗑` }))}
            valor={saved.meta}
            onChange={(meta) => setSaved((s) => ({ ...s, meta }))}
          />
        </div>
      </section>

      <section className="mt-7 rounded-[12px] border border-slab-edge bg-slab p-4">
        <p className="font-display text-[32px] leading-none">
          {restantes}
          <span className="text-[16px] text-mute"> / {filtradas}</span>
        </p>
        <p className="mt-1 text-[13px] text-mute">cartas que vocês ainda não jogaram</p>
        {saved.jogadas.length > 0 && (
          <button
            onClick={() => setSaved((s) => ({ ...s, jogadas: [] }))}
            className="mt-3 text-[13px] font-bold text-slime underline underline-offset-4"
          >
            Zerar e jogar todas de novo
          </button>
        )}
      </section>

      <div className="mt-auto flex flex-col gap-3 pt-8">
        {emAndamento ? (
          <>
            <Button onClick={onComecar} disabled={n < 3 || !restantes}>
              Continuar partida
            </Button>
            <Button variant="bone" onClick={onNova} disabled={n < 3 || !restantes}>
              Nova partida
            </Button>
          </>
        ) : (
          <Button onClick={onComecar} disabled={n < 3 || !restantes}>
            {restantes ? 'Começar' : 'Acabaram as cartas'}
          </Button>
        )}
        <Button variant="ghost" onClick={onRegras}>
          Como jogar
        </Button>
      </div>
    </main>
  );
}

export function Segmento<T extends number>({
  opcoes,
  valor,
  onChange,
}: {
  opcoes: { id: T; label: string }[];
  valor: T;
  onChange: (v: T) => void;
}) {
  return (
    <div className="grid gap-1 rounded-full border border-slab-edge p-1" style={{ gridTemplateColumns: `repeat(${opcoes.length}, 1fr)` }}>
      {opcoes.map((o) => (
        <button
          key={o.id}
          onClick={() => onChange(o.id)}
          aria-pressed={valor === o.id}
          className={`rounded-full py-2 text-[14px] font-bold transition-colors ${valor === o.id ? 'bg-bone text-ink' : 'text-mute'}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

function Placar({ jogadores, maxLixo, meta }: { jogadores: { nome: string; lixo: number }[]; maxLixo: number; meta: number }) {
  return (
    <div className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none]">
      {jogadores.map((j) => {
        const lider = maxLixo > 0 && j.lixo === maxLixo;
        const perto = j.lixo >= meta - 2 && j.lixo > 0;
        return (
          <div
            key={j.nome}
            className={`flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1 text-[13px] font-bold ${
              lider ? 'border-slime bg-slime text-ink' : 'border-slab-edge text-bone'
            }`}
          >
            {j.nome}
            <span className={lider ? '' : perto ? 'text-rot' : 'text-mute'}>{j.lixo}</span>
          </div>
        );
      })}
    </div>
  );
}

export function Contagem({ maos, onFim }: { maos: boolean; onFim: () => void }) {
  const [n, setN] = useState(3);
  useEffect(() => {
    vibrate(15);
    const id = window.setInterval(() => {
      setN((x) => {
        const y = x - 1;
        vibrate(y === 0 ? [60, 40, 120] : 15);
        return y;
      });
    }, 750);
    return () => window.clearInterval(id);
  }, []);
  useEffect(() => {
    if (n < 0) onFim();
  }, [n, onFim]);
  const fim = n <= 0;
  return (
    <motion.div
      className={`fixed inset-0 z-30 flex items-center justify-center ${fim ? 'bg-slime text-ink' : 'bg-ink'}`}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onFim}
    >
      <AnimatePresence mode="popLayout">
        <motion.p
          key={n}
          className="text-center font-display leading-[0.9] tracking-[-0.03em]"
          style={{ fontSize: fim ? 64 : 180 }}
          initial={{ scale: 2.2, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={{ scale: 0.6, opacity: 0 }}
          transition={{ duration: 0.22, ease: [0.2, 0.9, 0.3, 1] }}
        >
          {fim ? (maos ? 'MÃOS PRO ALTO!' : 'APONTA!') : n}
        </motion.p>
      </AnimatePresence>
    </motion.div>
  );
}

function Votos({
  carta,
  jogadores,
  marcados,
  setMarcados,
  onConfirmar,
  onNinguem,
  onVoltar,
}: {
  carta: Carta;
  jogadores: { nome: string; lixo: number }[];
  marcados: number[];
  setMarcados: React.Dispatch<React.SetStateAction<number[]>>;
  onConfirmar: () => void;
  onNinguem: () => void;
  onVoltar: () => void;
}) {
  const maos = carta.tipo === 'maos';
  const v = valor(carta);
  const toggle = (i: number) => {
    vibrate(8);
    setMarcados((m) => (m.includes(i) ? m.filter((x) => x !== i) : [...m, i]));
  };
  return (
    <motion.section className="flex flex-1 flex-col pt-5" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
      <p className="font-display text-[26px] leading-[1.05]">{maos ? 'Quem levantou a mão?' : 'Quem levou mais dedo?'}</p>
      <p className="mt-2 text-[14px] text-mute">
        {maos ? 'Marque todo mundo que levantou. Cada um leva' : 'Deu empate? Marque todos. Cada um leva'} +{v} 🗑
      </p>
      <p className="mt-3 line-clamp-3 text-[13px] text-bone/70 italic">“{carta.texto}”</p>

      <div className="mt-5 grid grid-cols-2 gap-2.5">
        {jogadores.map((j, i) => {
          const on = marcados.includes(i);
          return (
            <button
              key={j.nome}
              onClick={() => toggle(i)}
              aria-pressed={on}
              className={`btn-press flex min-h-[64px] items-center justify-between rounded-[10px] border-2 px-4 text-left font-display text-[17px] ${
                on ? 'border-slime bg-slime text-ink shadow-[0_4px_0_#5f7a12]' : 'border-slab-edge bg-slab text-bone'
              }`}
            >
              <span className="truncate">{j.nome}</span>
              <span className={`text-[13px] ${on ? 'text-ink' : 'text-mute'}`}>{on ? `+${v}` : j.lixo}</span>
            </button>
          );
        })}
      </div>

      <div className="mt-auto flex flex-col gap-3 pt-6">
        <Button onClick={onConfirmar} disabled={!marcados.length}>
          {marcados.length ? `Dar lixo pra ${marcados.length === 1 ? jogadores[marcados[0]].nome : `${marcados.length} pessoas`}` : 'Marque alguém'}
        </Button>
        <div className="grid grid-cols-2 gap-3">
          <Button variant="ghost" onClick={onVoltar}>
            Ver carta
          </Button>
          <Button variant="ghost" onClick={onNinguem}>
            {maos ? 'Ninguém' : 'Anular'}
          </Button>
        </div>
      </div>
    </motion.section>
  );
}

function Fim({
  jogadores,
  prenda,
  onOutraPrenda,
  onRevanche,
  onInicio,
}: {
  jogadores: { nome: string; lixo: number }[];
  prenda: string;
  onOutraPrenda: () => void;
  onRevanche: () => void;
  onInicio: () => void;
}) {
  const ranking = [...jogadores].sort((a, b) => b.lixo - a.lixo);
  const top = ranking[0]?.lixo ?? 0;
  const lixos = ranking.filter((j) => j.lixo === top && top > 0);
  useEffect(() => vibrate([80, 60, 80, 60, 200]), []);
  return (
    <main className="flex flex-1 flex-col pt-6">
      <p className="text-[12px] font-bold tracking-[0.25em] text-mute">{lixos.length > 1 ? 'OS AMIGOS LIXO DA NOITE' : 'O AMIGO LIXO DA NOITE'}</p>
      <motion.h1
        className="mt-3 font-display text-[54px] leading-[0.92] tracking-[-0.03em] break-words"
        initial={{ scale: 2.4, opacity: 0, rotate: -6 }}
        animate={{ scale: 1, opacity: 1, rotate: -2 }}
        transition={{ type: 'spring', stiffness: 220, damping: 16 }}
      >
        <span className="rounded-[8px] bg-slime px-2 text-ink [box-decoration-break:clone] [-webkit-box-decoration-break:clone]">
          {lixos.length ? lixos.map((j) => j.nome).join(' e ') : 'Ninguém'}
        </span>
      </motion.h1>
      {top > 0 && <p className="mt-4 text-[15px] text-mute">com {top} de lixo acumulado. Parabéns, eu acho.</p>}

      {top > 0 && (
        <section className="mt-6 rounded-[12px] border border-slab-edge bg-slab p-4">
          <p className="text-[11px] font-bold tracking-[0.2em] text-rot">PRENDA</p>
          <p className="mt-2 text-[17px] leading-snug font-bold">{prenda}</p>
          <button onClick={onOutraPrenda} className="mt-3 text-[13px] font-bold text-slime underline underline-offset-4">
            Sortear outra
          </button>
        </section>
      )}

      <ol className="mt-6 flex flex-col gap-1.5">
        {ranking.map((j, i) => (
          <li key={j.nome} className="flex items-center justify-between border-b border-slab-edge py-2 text-[16px]">
            <span>
              <span className="mr-3 inline-block w-5 text-mute">{i + 1}</span>
              <span className="font-bold">{j.nome}</span>
            </span>
            <span className="font-display">{j.lixo} 🗑</span>
          </li>
        ))}
      </ol>

      <div className="mt-auto flex flex-col gap-3 pt-8">
        <Button onClick={onRevanche}>Revanche</Button>
        <Button variant="ghost" onClick={onInicio}>
          Início
        </Button>
      </div>
    </main>
  );
}

function Regras({ onClose }: { onClose: () => void }) {
  return (
    <motion.div
      className="fixed inset-0 z-30 flex items-end bg-black/70"
      onClick={onClose}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
    >
      <motion.div
        className="mx-auto max-h-[90%] w-full max-w-[480px] overflow-y-auto rounded-t-[18px] border-t border-slab-edge bg-slab px-6 pt-6 pb-[max(env(safe-area-inset-bottom),24px)]"
        onClick={(e) => e.stopPropagation()}
        initial={{ y: 400 }}
        animate={{ y: 0 }}
        exit={{ y: 400 }}
        transition={{ type: 'spring', stiffness: 320, damping: 32 }}
      >
        <h2 className="font-display text-[26px]">Como jogar</h2>
        <ol className="mt-4 list-decimal space-y-2 pl-5 text-[15px] leading-snug text-bone/90">
          <li>Coloquem o nome de todo mundo da roda (3 ou mais). Um celular só, que vai passando de mão em mão.</li>
          <li>Quem está com o celular lê a carta em voz alta.</li>
          <li>
            <b>Aponta:</b> no “3, 2, 1”, todo mundo aponta ao mesmo tempo pra quem é mais capaz daquilo. Quem levar mais dedos
            leva lixo. Empate: todos os empatados levam.
          </li>
          <li>
            <b>Mãos pro alto:</b> no “3, 2, 1”, levanta a mão quem já fez aquilo. Cada mão levantada leva lixo. Mentir é
            permitido, mas a roda pode cobrar.
          </li>
          <li>Cartas pesadas valem 2 de lixo. As outras valem 1.</li>
          <li>Quem levou lixo tem 10 segundos de direito de resposta. Se convencer a roda, pode “Anular”.</li>
          <li>Passa o celular pra esquerda. Quem chegar primeiro na meta é o Amigo Lixo da noite e paga a prenda.</li>
        </ol>
        <Button variant="bone" className="mt-6 w-full" onClick={onClose}>
          Entendi
        </Button>
      </motion.div>
    </motion.div>
  );
}
