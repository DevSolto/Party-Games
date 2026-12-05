import { useEffect, useRef, useState, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import type { Game } from '../net';
import type { ActionId, GameView, PlayerView, Role } from '../types';
import { ACTIONS, ACTION_IDS, ROLES } from '../cast';
import { Button } from '../components/Button';
import { Carta } from '../components/Carta';
import { Prova } from '../components/Prova';
import { Timer } from '../components/Timer';
import { vibrate } from '../util';
import { BOT_NAME } from '../bot';

function status(v: GameView, name: (id: string | null) => string): string {
  const s = v.step;
  if (!s) return '';
  const me = v.me.id;
  const quem = (id: string | null) => (id === me ? 'Você' : name(id));
  switch (s.kind) {
    case 'action':
      return s.actor === me ? 'Sua vez. Escolha uma ação.' : `Vez de ${name(s.actor)}.`;
    case 'respond': {
      const a = ACTIONS[s.action!];
      const alvo = s.target ? ` em ${s.target === me ? 'você' : name(s.target)}` : '';
      const claim = a.claim ? ` dizendo ser ${ROLES[a.claim].curto}` : '';
      return `${quem(s.actor)} quer ${a.label}${alvo}${claim}.`;
    }
    case 'blockChallenge':
      return `${quem(s.blocker)} vetou dizendo ser ${ROLES[s.blockRole!].curto}.`;
    case 'prove':
      return s.pid === me ? 'Prove que é verdade!' : `${name(s.pid)} vai mostrar a carta pra mesa…`;
    case 'lose':
      return s.pid === me ? 'Você perdeu um apoio. Escolha qual carta cai.' : `${name(s.pid)} escolhe qual apoio perder.`;
    case 'exchange':
      return s.actor === me ? 'Escolha com quais cartas ficar.' : `${name(s.actor)} está se reposicionando.`;
  }
}

function Assento({
  p,
  turn,
  targetable,
  onTarget,
  highlight,
}: {
  p: PlayerView;
  turn: boolean;
  targetable: boolean;
  onTarget: () => void;
  highlight: string | null;
}) {
  return (
    <motion.button
      layout
      type="button"
      disabled={!targetable}
      onClick={onTarget}
      className={`flex items-center gap-3 rounded-[10px] border px-3 py-2 text-left transition-colors ${
        targetable ? 'border-blood bg-blood/15' : turn ? 'border-acid bg-acid/10' : 'border-slab-edge bg-slab'
      } ${!p.alive ? 'opacity-45' : ''}`}
    >
      <div className="min-w-0 flex-1">
        <p className="truncate text-[15px] font-bold">
          {p.name}
          {!p.connected && !p.left && <span className="text-[11px] text-mute"> (caiu)</span>}
        </p>
        <p className="text-[12px] text-mute">
          {p.alive ? `${p.coins} de verba` : 'cassado'}
          {highlight && <span className="font-bold text-rot"> · {highlight}</span>}
        </p>
      </div>
      <div className="flex gap-1.5">
        {p.cards.map((c, i) => (
          <Carta key={i} role={c.role} dead={c.dead} size="sm" />
        ))}
      </div>
    </motion.button>
  );
}

export function Mesa({ game, view, onColinha }: { game: Game; view: GameView; onColinha: () => void }) {
  const { me, step } = view;
  const [choosing, setChoosing] = useState<ActionId | null>(null);
  const [keepSel, setKeepSel] = useState<number[]>([]);
  const [shown, setShown] = useState<GameView['shown']>(null);
  const lastShown = useRef(view.shown?.n ?? 0);
  const name = (id: string | null) => view.players.find((p) => p.id === id)?.name ?? '?';
  const myTurn = step?.kind === 'action' && step.actor === me.id;
  const others = view.players.filter((p) => p.id !== me.id);
  const meP = view.players.find((p) => p.id === me.id);
  const alive = !!meP?.alive;

  useEffect(() => {
    setChoosing(null);
    setKeepSel([]);
  }, [step?.kind, step?.actor]);

  useEffect(() => {
    if (myTurn) vibrate([15, 40, 15]);
  }, [myTurn]);

  // alguém mostrou a carta: todo mundo vê o resultado por alguns segundos
  // a cada broadcast `view.shown` é um objeto novo: o efeito depende só do número da revelação
  const shownN = view.shown?.n ?? 0;
  useEffect(() => {
    if (!shownN || shownN === lastShown.current || !view.shown) return;
    lastShown.current = shownN;
    setShown(view.shown);
    vibrate(30);
    const id = window.setTimeout(() => setShown(null), 2800);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shownN]);

  const forced = me.coins >= 10;
  const doAct = (a: ActionId) => {
    if (ACTIONS[a].target) setChoosing(a);
    else game.act(a);
  };

  const responder = step && (step.kind === 'respond' || step.kind === 'blockChallenge') && step.responders.includes(me.id);
  const passed = !!step?.passed.includes(me.id);
  const total = step?.kind === 'respond' || step?.kind === 'blockChallenge' ? view.settings.reactSecs : view.settings.decideSecs;

  const highlight = (p: PlayerView) => {
    if (!step) return null;
    if (step.kind === 'respond' && step.target === p.id) return 'alvo';
    if (step.kind === 'blockChallenge' && step.blocker === p.id) return 'vetou';
    if ((step.kind === 'respond' || step.kind === 'blockChallenge') && step.passed.includes(p.id)) return 'deixou passar';
    if (step.kind === 'prove' && step.challenger === p.id) return 'contestou';
    return null;
  };

  let painel: ReactNode = null;
  if (!alive) {
    painel = <p className="py-3 text-center text-[14px] font-bold text-mute">Você foi cassado. Assiste o resto da sessão.</p>;
  } else if (myTurn && choosing) {
    painel = (
      <div className="flex flex-col gap-2">
        <p className="text-center text-[14px] font-bold text-blood">Toque em quem vai sofrer o {ACTIONS[choosing].label}.</p>
        <Button variant="ghost" onClick={() => setChoosing(null)}>
          Cancelar
        </Button>
      </div>
    );
  } else if (myTurn) {
    painel = (
      <div className="grid grid-cols-2 gap-2">
        {ACTION_IDS.map((a) => {
          const def = ACTIONS[a];
          const off = me.coins < def.cost || (forced && a !== 'golpe');
          const tenho = def.claim && me.cards.some((c) => !c.dead && c.role === def.claim);
          return (
            <button
              key={a}
              disabled={off}
              onClick={() => {
                vibrate(10);
                doAct(a);
              }}
              className={`btn-press rounded-[10px] border px-3 py-2.5 text-left disabled:opacity-30 ${
                a === 'golpe' ? 'col-span-2 border-blood bg-blood text-bone' : 'border-slab-edge bg-slab'
              }`}
              style={def.claim ? { borderColor: ROLES[def.claim].cor } : undefined}
            >
              <span className="block font-display text-[14px] leading-tight">
                {def.label}
                {def.cost > 0 && <span className="opacity-70"> · {def.cost}</span>}
              </span>
              <span className="block text-[11px] leading-snug opacity-75">
                {def.claim ? `como ${ROLES[def.claim].curto}${tenho ? '' : ' · blefe'}` : def.desc}
              </span>
            </button>
          );
        })}
      </div>
    );
  } else if (responder && !passed) {
    const blockers = step!.kind === 'respond' && me.canBlock ? ACTIONS[step!.action!].blockers : [];
    const canChallenge = step!.kind === 'blockChallenge' || step!.canChallenge;
    painel = (
      <div className="flex flex-col gap-2">
        {canChallenge && <Button onClick={game.challenge}>Fake news!</Button>}
        {blockers.map((r: Role) => (
          <Button key={r} variant="bone" onClick={() => game.block(r)}>
            Vetar como {ROLES[r].curto}
          </Button>
        ))}
        <Button variant="ghost" onClick={game.pass}>
          Deixa passar
        </Button>
      </div>
    );
  } else if (step?.kind === 'lose' && step.pid === me.id) {
    painel = <p className="py-2 text-center text-[14px] font-bold text-blood">Toque na carta que vai perder ↓</p>;
  } else if (step?.kind === 'exchange' && step.actor === me.id && step.options) {
    const k = step.keep ?? 1;
    painel = (
      <div className="flex flex-col gap-2">
        <div className="grid grid-cols-2 gap-2">
          {step.options.map((r, i) => (
            <Carta
              key={i}
              role={r}
              detail={false}
              selected={keepSel.includes(i)}
              onClick={() =>
                setKeepSel((s) => (s.includes(i) ? s.filter((x) => x !== i) : s.length < k ? [...s, i] : [...s.slice(1), i]))
              }
            />
          ))}
        </div>
        <Button disabled={keepSel.length !== k} onClick={() => game.keep(keepSel)}>
          Ficar com {k === 1 ? 'essa' : 'essas'}
        </Button>
      </div>
    );
  } else {
    painel = <p className="py-3 text-center text-[13px] text-mute">{passed ? 'Você deixou passar. Esperando a mesa…' : 'Aguarde…'}</p>;
  }

  const loseMode = step?.kind === 'lose' && step.pid === me.id;

  return (
    <div className="no-scrollbar flex h-full flex-col overflow-y-auto px-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(0.75rem,env(safe-area-inset-bottom))]">
      <header className="flex items-center justify-between">
        <div>
          <p className="text-[11px] font-bold tracking-widest text-mute">SALA {view.code}</p>
          <p className="font-display text-[20px] leading-none">
            Golpe <span className="text-blood">de Estado</span>
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button onClick={onColinha} className="h-9 rounded-[8px] border border-slab-edge px-3 text-[13px] font-bold">
            Colinha
          </button>
          <Timer deadline={view.deadline} offset={game.offset} total={total} />
        </div>
      </header>

      <motion.div
        key={`${step?.kind}-${step?.actor}-${step?.pid}-${step?.blocker}`}
        initial={{ y: -8, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        className="mt-3 rounded-[10px] bg-bone px-3 py-2.5 text-[15px] font-bold text-ink"
      >
        {status(view, name)}
      </motion.div>

      <div className="mt-3 flex flex-col gap-2">
        {others.map((p) => (
          <Assento
            key={p.id}
            p={p}
            turn={view.turn === p.id}
            highlight={highlight(p)}
            targetable={!!choosing && p.alive}
            onTarget={() => {
              if (!choosing) return;
              game.act(choosing, p.id);
              setChoosing(null);
            }}
          />
        ))}
        <div className="mt-1 rounded-[10px] border border-slab-edge/60 px-3 py-2 text-[12px] leading-relaxed text-mute">
          {view.log.slice(-4).map((l) => (
            <p key={l.id}>{l.text}</p>
          ))}
        </div>
      </div>

      <section className="mt-auto pt-3">
        <div className="mb-2 flex items-baseline justify-between">
          <span className="text-[12px] font-bold tracking-widest text-mute">SEUS APOIOS</span>
          <span className="font-display text-[18px]">
            {me.coins} <span className="text-[12px] text-mute">de verba</span>
          </span>
        </div>
        <div className="grid grid-cols-2 gap-2">
          {me.cards.map((c, i) => (
            <Carta
              key={i}
              role={c.role}
              dead={c.dead}
              selected={loseMode && !c.dead}
              onClick={loseMode && !c.dead ? () => game.reveal(i) : undefined}
            />
          ))}
        </div>
        <div className="mt-3">{painel}</div>
      </section>

      {!BOT_NAME && step?.kind === 'prove' && step.pid === me.id && step.role && (
        <Prova
          key={`${step.challenger}-${view.log.at(-1)?.id}`}
          cards={me.cards}
          role={step.role}
          challengerName={name(step.challenger)}
          onDone={(i, t) => game.prove(i, t)}
        />
      )}

      <AnimatePresence>
        {shown && (
          <motion.div
            className="fixed inset-0 z-20 flex flex-col items-center justify-center gap-4 bg-ink/85"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setShown(null)}
          >
            <p className="font-display text-[22px]">{shown.pid === me.id ? 'Você' : name(shown.pid)} mostrou:</p>
            <motion.div initial={{ scale: 0.6, rotate: -8 }} animate={{ scale: 1, rotate: 0 }}>
              <Carta role={shown.role} size="lg" />
            </motion.div>
            <span
              className={`-rotate-6 rounded-[8px] border-[4px] px-3 font-display text-[40px] ${
                shown.truth ? 'border-acid text-acid' : 'border-blood text-blood'
              }`}
            >
              {shown.truth ? 'VERDADE' : 'BLEFE'}
            </span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
