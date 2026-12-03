import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion, useAnimate } from 'motion/react';
import type { Game } from '../net';
import type { GameView, SubView } from '../types';
import { BlackCard, WhiteCard } from '../components/Cards';
import { Button } from '../components/Button';
import { Hand } from '../components/Hand';
import { Scoreboard } from '../components/Scoreboard';
import { Timer, useRemaining } from '../components/Timer';
import { reducedMotion, vibrate } from '../util';

function SubTile({ sub, ownerName, selected, onClick, i, interactive }: {
  sub: SubView;
  ownerName?: string;
  selected?: boolean;
  onClick?: () => void;
  i: number;
  interactive: boolean;
}) {
  return (
    <motion.button
      type="button"
      onClick={onClick}
      disabled={!interactive}
      className="block w-full text-left [perspective:800px]"
      initial={{ rotateY: 180, opacity: 0, y: 20 }}
      animate={{ rotateY: 0, opacity: 1, y: 0 }}
      transition={{ delay: 0.15 + i * 0.14, type: 'spring', stiffness: 260, damping: 24 }}
    >
      <WhiteCard
        tilt={interactive}
        selected={selected}
        text={sub.cards.length === 1 ? sub.cards[0] : sub.cards.map((c, k) => `${k + 1}. ${c}`).join('\n')}
        className="[&_p]:whitespace-pre-line"
        badge={
          ownerName ? (
            <span className={`rounded px-1.5 py-0.5 text-[11px] font-black ${sub.winner ? 'bg-acid text-ink' : 'bg-ink/10 text-ink'}`}>
              {ownerName}
            </span>
          ) : undefined
        }
      />
    </motion.button>
  );
}

export function Round({ game, view }: { game: Game; view: GameView }) {
  const { phase, me, black } = view;
  const [sel, setSel] = useState<number[]>([]);
  const [sent, setSent] = useState<string[]>([]);
  const [judgePick, setJudgePick] = useState<number | null>(null);
  const [scope, animate] = useAnimate();
  const n = black?.lacunas ?? 1;

  // nova rodada: limpa seleção, carta preta bate e a tela treme
  useEffect(() => {
    setSel([]);
    setSent([]);
    setJudgePick(null);
    if (reducedMotion() || !scope.current) return;
    animate(scope.current, { x: [0, -9, 8, -6, 4, -2, 0] }, { duration: 0.4, delay: 0.3 });
    const id = window.setTimeout(() => vibrate([25, 30, 15]), 300);
    return () => window.clearTimeout(id);
  }, [view.round, animate, scope]);

  useEffect(() => setJudgePick(null), [phase]);

  // descarta seleção de cartas que não estão mais na mão
  useEffect(() => {
    setSel((s) => s.filter((id) => me.hand.some((c) => c.id === id)));
  }, [me.hand]);

  const toggle = (id: number) =>
    setSel((s) => {
      if (s.includes(id)) return s.filter((x) => x !== id);
      if (s.length < n) return [...s, id];
      return n === 1 ? [id] : [...s.slice(1), id];
    });

  const send = () => {
    setSent(sel.map((id) => me.hand.find((c) => c.id === id)?.texto ?? ''));
    game.submit(sel);
    vibrate([15, 40, 30]);
  };

  const nameOf = (id: string | null) => view.players.find((p) => p.id === id)?.name ?? 'Alguém que fugiu';
  const total = phase === 'submitting' ? view.settings.submitSecs : phase === 'judging' ? view.settings.judgeSecs : 9;
  const left = useRemaining(view.deadline, game.offset);
  const players = view.players.filter((p) => !p.isJudge && p.connected);
  const doneCount = players.filter((p) => p.done).length;
  const winner = view.subs.find((s) => s.winner);

  const fills = useMemo(() => {
    if (phase === 'submitting') {
      if (me.submitted) return sent;
      return sel.map((id) => me.hand.find((c) => c.id === id)?.texto ?? '');
    }
    if (phase === 'judging' && judgePick !== null) return view.subs[judgePick]?.cards ?? [];
    if (phase === 'reveal' && winner) return winner.cards;
    return [];
  }, [phase, sel, sent, me.hand, me.submitted, judgePick, view.subs, winner]);

  if (!black) return null;

  return (
    <div ref={scope} className="flex h-full flex-col px-4 pt-[max(1rem,env(safe-area-inset-top))]">
      <div className="flex items-center justify-between">
        <div>
          <p key={view.round} className="glitch font-display text-[22px] leading-none">
            Rodada {view.round}
          </p>
          <p className="mt-1 text-[12px] font-bold text-mute">
            Até {view.settings.target} pontos{me.isJudge && phase !== 'reveal' ? ' · você é o juiz' : ''}
          </p>
        </div>
        <Timer deadline={view.deadline} offset={game.offset} total={total} />
      </div>

      <div className="mt-3">
        <Scoreboard view={view} />
      </div>

      <AnimatePresence>
        {view.notice && (
          <motion.p
            key={view.notice + view.round}
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="mt-2 overflow-hidden rounded-[8px] bg-blood/15 px-3 py-2 text-[13px] font-bold text-blood"
          >
            {view.notice}
          </motion.p>
        )}
      </AnimatePresence>

      <motion.div
        key={view.round}
        className="mt-4"
        initial={reducedMotion() ? { opacity: 0 } : { y: -520, rotate: -10, scale: 1.25, opacity: 1 }}
        animate={{ y: 0, rotate: 0, scale: 1, opacity: 1 }}
        transition={{ duration: 0.28, ease: [0.3, 0, 0.2, 1] }}
      >
        <BlackCard
          text={black.texto}
          fills={fills}
          footer={n > 1 ? <span className="rounded bg-blood px-1.5 py-0.5 text-bone">ESCOLHA {n}</span> : undefined}
        />
      </motion.div>

      <div className="relative mt-2 flex min-h-0 flex-1 flex-col">
        {phase === 'submitting' && (
          <SubmittingArea
            view={view}
            n={n}
            sel={sel}
            toggle={toggle}
            send={send}
            doneCount={doneCount}
            total={players.length}
          />
        )}

        {phase === 'judging' && (
          <div className="flex min-h-0 flex-1 flex-col">
            <p className="mb-2 mt-2 text-[13px] font-bold text-mute">
              {me.isJudge ? 'Toca na resposta mais podre.' : `${nameOf(view.players.find((p) => p.isJudge)?.id ?? null)} tá julgando…`}
            </p>
            <div className="no-scrollbar -mx-4 flex flex-1 flex-col gap-4 overflow-y-auto px-4 pb-4">
              {view.subs.map((s, i) => (
                <SubTile
                  key={s.index}
                  sub={s}
                  i={i}
                  interactive={me.isJudge}
                  selected={judgePick === s.index}
                  onClick={() => {
                    vibrate(12);
                    setJudgePick(s.index);
                  }}
                />
              ))}
            </div>
            {me.isJudge && (
              <div className="pb-[max(1rem,env(safe-area-inset-bottom))] pt-2">
                <Button className="w-full" disabled={judgePick === null} onClick={() => judgePick !== null && game.pick(judgePick)}>
                  {judgePick === null ? 'Escolhe uma' : 'Essa ganhou'}
                </Button>
              </div>
            )}
          </div>
        )}

        {phase === 'reveal' && winner && (
          <div className="flex min-h-0 flex-1 flex-col">
            <motion.div
              initial={{ scale: 3, rotate: -18, opacity: 0 }}
              animate={{ scale: 1, rotate: -6, opacity: 1 }}
              transition={{ delay: 0.15, duration: 0.25, ease: [0.3, 0, 0.2, 1] }}
              onAnimationComplete={() => vibrate([20, 30, 40])}
              className="mx-auto my-3 rounded-[6px] border-[3px] border-blood px-4 py-1 font-display text-[24px] text-blood"
            >
              +1 {nameOf(winner.owner)}
            </motion.div>
            <div className="no-scrollbar -mx-4 flex flex-1 flex-col gap-3 overflow-y-auto px-4 pb-4">
              {view.subs
                .filter((s) => !s.winner)
                .map((s, i) => (
                  <SubTile key={s.index} sub={s} i={i} interactive={false} ownerName={nameOf(s.owner)} />
                ))}
            </div>
            <div className="pb-[max(1rem,env(safe-area-inset-bottom))] pt-2">
              {me.isJudge || me.isHost ? (
                <Button variant="bone" className="w-full" onClick={game.next}>
                  Próxima rodada{left !== null ? ` (${left})` : ''}
                </Button>
              ) : (
                <p className="py-3 text-center text-[14px] font-bold text-mute">Próxima rodada em {left ?? 0}s…</p>
              )}
            </div>
          </div>
        )}

        {me.isHost && (phase === 'submitting' || phase === 'judging') && (
          <button onClick={game.skip} className="absolute -top-1 right-0 text-[11px] font-bold text-mute underline">
            pular rodada
          </button>
        )}
      </div>
    </div>
  );
}

function SubmittingArea({
  view,
  n,
  sel,
  toggle,
  send,
  doneCount,
  total,
}: {
  view: GameView;
  n: number;
  sel: number[];
  toggle: (id: number) => void;
  send: () => void;
  doneCount: number;
  total: number;
}) {
  const { me } = view;
  if (me.isJudge || me.submitted) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-3 pb-10 text-center">
        <motion.p
          key={me.isJudge ? 'j' : 's'}
          initial={{ scale: 0.6, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          className="font-display text-[26px] leading-tight"
        >
          {me.isJudge ? (
            <>
              Você é o <span className="text-blood">juiz</span>.
            </>
          ) : (
            <>
              Carta <span className="text-acid">jogada</span>.
            </>
          )}
        </motion.p>
        <p className="text-[14px] text-mute">
          {me.isJudge ? 'Relaxa e espera a desgraça chegar.' : 'Agora é rezar.'} {doneCount}/{total} jogaram.
        </p>
        <div className="mt-2 flex gap-1.5">
          {Array.from({ length: total }).map((_, i) => (
            <motion.span
              key={i}
              className={`h-2 w-6 rounded-full ${i < doneCount ? 'bg-acid' : 'bg-slab-edge'}`}
              animate={i < doneCount ? { scale: [1.4, 1] } : {}}
            />
          ))}
        </div>
      </div>
    );
  }
  return (
    <div className="mt-auto flex flex-col">
      <Hand cards={me.hand} selected={sel} onToggle={toggle} />
      <div className="pb-[max(1rem,env(safe-area-inset-bottom))]">
        <Button className="w-full" disabled={sel.length !== n} onClick={send}>
          {sel.length === n ? (n === 1 ? 'Jogar carta' : 'Jogar cartas') : n === 1 ? 'Escolhe uma carta' : `Escolhe ${n} cartas (${sel.length}/${n})`}
        </Button>
      </div>
    </div>
  );
}
