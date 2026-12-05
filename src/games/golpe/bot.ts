import { useEffect, useRef } from 'react';
import type { Game } from './net';
import type { ActionId, GameView, Role } from './types';
import { ACTIONS } from './cast';

/**
 * Modo bot, pra assistir partidas: /?g=DEMO&bot=Nome&n=4&host=1#golpe
 * - host=1 cria a sala com o código de ?g e começa quando tiver n jogadores
 * - os outros entram (tentando de novo até a sala existir)
 * - cada bot joga sozinho, devagar o bastante pra dar pra acompanhar
 */
const params = new URLSearchParams(location.search);
export const BOT_NAME = params.get('bot');
const IS_HOST = params.get('host') === '1';
const N = Math.max(2, Math.min(10, Number(params.get('n')) || 4));
const CODE = (params.get('g') || 'DEMO').toUpperCase();
const SPEED = Math.max(0.2, Number(params.get('vel')) || 1); // ?vel=2 = duas vezes mais rápido

const pick = <T,>(a: T[]): T => a[Math.floor(Math.random() * a.length)];
const wait = (min: number, max: number) => (min + Math.random() * (max - min)) / SPEED;

function decide(game: Game, v: GameView) {
  const s = v.step;
  if (!s || v.phase !== 'playing') return;
  const me = v.me;
  const mine = me.cards.filter((c) => !c.dead).map((c) => c.role);
  const others = v.players.filter((p) => p.alive && p.id !== me.id);
  const rich = [...others].sort((a, b) => b.coins - a.coins)[0];

  if (s.kind === 'action' && s.actor === me.id) {
    if (me.coins >= 7 && (me.coins >= 10 || Math.random() < 0.7)) return game.act('golpe', rich.id);
    const opts: ActionId[] = ['salario', 'emenda', 'decreto', 'tomaladaca', 'infiltracao'];
    if (me.coins >= 3) opts.push('tanques', 'tanques');
    const honest = opts.filter((a) => !ACTIONS[a].claim || mine.includes(ACTIONS[a].claim!));
    const a = Math.random() < 0.75 && honest.length ? pick(honest) : pick(opts);
    return game.act(a, ACTIONS[a].target ? (a === 'tomaladaca' ? rich.id : pick(others).id) : undefined);
  }
  if ((s.kind === 'respond' || s.kind === 'blockChallenge') && s.responders.includes(me.id) && !s.passed.includes(me.id)) {
    const claim = s.kind === 'blockChallenge' ? s.blockRole : s.action ? ACTIONS[s.action].claim : null;
    const canChallenge = s.kind === 'blockChallenge' || s.canChallenge;
    // contesta mais quando tem a carta que o outro diz ter (fica mais improvável)
    const doubt = claim && mine.includes(claim as Role) ? 0.45 : 0.15;
    if (canChallenge && Math.random() < doubt) return game.challenge();
    if (s.kind === 'respond' && me.canBlock) {
      const bl = ACTIONS[s.action!].blockers;
      const real = bl.filter((r) => mine.includes(r));
      const hurts = s.target === me.id;
      if (real.length && (hurts || Math.random() < 0.5)) return game.block(pick(real));
      if (hurts && s.action === 'tanques' && Math.random() < 0.5) return game.block(pick(bl));
      if (Math.random() < 0.12) return game.block(pick(bl));
    }
    return game.pass();
  }
  if (s.kind === 'prove' && s.pid === me.id) {
    const idx = me.cards.findIndex((c) => !c.dead && c.role === s.role);
    if (idx >= 0) return game.prove(idx, true);
    return game.prove(
      me.cards.findIndex((c) => !c.dead),
      false,
    );
  }
  if (s.kind === 'lose' && s.pid === me.id) return game.reveal(me.cards.findIndex((c) => !c.dead));
  if (s.kind === 'exchange' && s.actor === me.id && s.options) {
    const k = s.keep ?? 1;
    // fica com personagens diferentes, preferindo ação de verba
    const pref: Role[] = ['presidente', 'coronel', 'deputado', 'juiz', 'espiao'];
    const order = s.options.map((r, i) => ({ r, i })).sort((a, b) => pref.indexOf(a.r) - pref.indexOf(b.r));
    const chosen: number[] = [];
    for (const o of order) if (chosen.length < k && !chosen.some((i) => s.options![i] === o.r)) chosen.push(o.i);
    for (const o of order) if (chosen.length < k && !chosen.includes(o.i)) chosen.push(o.i);
    return game.keep(chosen);
  }
}

export function useBot(game: Game) {
  const { view, conn } = game;
  const timer = useRef<number | undefined>(undefined);

  // entrar / criar a sala
  useEffect(() => {
    if (!BOT_NAME || conn !== 'open' || view) return;
    const go = () => (IS_HOST ? game.create(BOT_NAME, CODE) : game.join(CODE, BOT_NAME));
    const first = window.setTimeout(go, IS_HOST ? 100 : 700);
    const retry = window.setInterval(go, 1500);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(retry);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conn, !!view]);

  // host começa quando a mesa enche, e recomeça depois do fim
  useEffect(() => {
    if (!BOT_NAME || !view?.me.isHost) return;
    if (view.phase === 'lobby' && view.players.length >= N) {
      const id = window.setTimeout(() => game.start(), 1500);
      return () => window.clearTimeout(id);
    }
    if (view.phase === 'ended') {
      const id = window.setTimeout(() => game.start(), 8000 / SPEED);
      return () => window.clearTimeout(id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view?.phase, view?.players.length, view?.me.isHost]);

  // jogar
  useEffect(() => {
    if (!BOT_NAME || !view) return;
    window.clearTimeout(timer.current);
    const s = view.step;
    const slow = s?.kind === 'action' || s?.kind === 'prove' ? wait(1800, 3200) : wait(900, 2200);
    timer.current = window.setTimeout(() => decide(game, view), slow);
    return () => window.clearTimeout(timer.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view]);
}
