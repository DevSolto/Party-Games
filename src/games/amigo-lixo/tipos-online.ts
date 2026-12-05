import type { Carta, Idade, Meta, Tag } from './types';

export type Phase = 'lobby' | 'escolha' | 'carta' | 'contagem' | 'marcar' | 'resultado' | 'ended';

export interface Settings {
  tags: Tag[];
  idade: Idade;
  meta: Meta;
}

export interface PlayerView {
  id: string;
  name: string;
  lixo: number;
  connected: boolean;
  isHost: boolean;
}

export interface View {
  game: 'amigo-lixo';
  code: string;
  phase: Phase;
  round: number;
  match: number;
  settings: Settings;
  deadline: number | null;
  serverNow: number;
  me: { id: string; isHost: boolean; isJudge: boolean };
  players: PlayerView[];
  judge: string | null;
  nextJudge: string | null;
  /** As 3 cartas pra escolher: só o juiz recebe. */
  opcoes: Carta[] | null;
  carta: Carta | null;
  marcados: string[];
  resultado: { ids: string[]; valor: number } | null;
  prenda: string | null;
  notice: string | null;
  cartas: number;
}
