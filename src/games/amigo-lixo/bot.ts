import { useEffect, useRef } from 'react';
import type { Lixo } from './net';
import type { View } from './tipos-online';

/**
 * Modo demo, pra testar com bots: /?l=CODIGO&bot=Nome#amigo-lixo
 * - ?demo=host&nome=Você cria a sala com o código de ?l (é você jogando, sem bot)
 * - ?bot=Nome entra na sala (tentando de novo até ela existir) e joga sozinho
 */
const params = new URLSearchParams(location.search);
export const BOT_NAME = params.get('bot');
const DEMO_HOST = params.get('demo') === 'host';
const NOME = params.get('nome') || 'Você';
const CODE = (params.get('l') || 'DEMO').toUpperCase();
const SPEED = Math.max(0.2, Number(params.get('vel')) || 1);

const pick = <T,>(a: T[]): T => a[Math.floor(Math.random() * a.length)];
const wait = (min: number, max: number) => (min + Math.random() * (max - min)) / SPEED;

function decide(game: Lixo, v: View) {
  if (!v.me.isJudge && !(v.phase === 'resultado' && v.nextJudge === v.me.id)) return;
  switch (v.phase) {
    case 'escolha':
      if (v.opcoes?.length) return game.choose(pick(v.opcoes).id);
      return;
    case 'carta':
      return game.point();
    case 'marcar': {
      const r = Math.random();
      const n = r < 0.1 ? 0 : r < 0.75 ? 1 : 2;
      const alvos = [...v.players].sort(() => Math.random() - 0.5).slice(0, n).map((p) => p.id);
      game.mark(alvos);
      return void setTimeout(() => game.confirm(), wait(900, 1500));
    }
    case 'resultado':
      return game.next();
  }
}

// tempo de "pensar" de cada fase (a resenha depois da rodada é mais longa)
const TEMPO: Record<string, [number, number]> = {
  escolha: [1500, 3000],
  carta: [2500, 4000],
  marcar: [1200, 2500],
  resultado: [4000, 6000],
};

export function useBotLixo(game: Lixo) {
  const ref = useRef(game);
  ref.current = game;
  const { view, conn } = game;

  // entrar na sala
  useEffect(() => {
    if ((!BOT_NAME && !DEMO_HOST) || view || conn !== 'open') return;
    const tentar = () => {
      if (DEMO_HOST) ref.current.create(NOME, CODE);
      else ref.current.join(CODE, BOT_NAME!);
    };
    tentar();
    const id = window.setInterval(tentar, DEMO_HOST ? 4000 : 1200);
    return () => window.clearInterval(id);
  }, [view, conn]);

  // jogar
  const chave = view ? `${view.round}:${view.phase}:${view.me.isJudge}:${view.nextJudge}` : '';
  useEffect(() => {
    if (!BOT_NAME || !view) return;
    const t = TEMPO[view.phase];
    if (!t) return;
    const id = window.setTimeout(() => {
      const v = ref.current.view;
      if (v) decide(ref.current, v);
    }, wait(t[0], t[1]));
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chave]);
}
