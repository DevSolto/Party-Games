export type Phase = 'lobby' | 'submitting' | 'judging' | 'reveal' | 'ended';

export interface WhiteCardData {
  id: number;
  texto: string;
}
export interface BlackCardData {
  id: number;
  texto: string;
  lacunas: number;
}
export interface PlayerView {
  id: string;
  name: string;
  score: number;
  connected: boolean;
  isHost: boolean;
  isJudge: boolean;
  done: boolean;
}
export interface SubView {
  index: number;
  cards: string[];
  owner: string | null;
  winner: boolean;
}
export interface Settings {
  target: number;
  submitSecs: number;
  judgeSecs: number;
}
export interface GameView {
  code: string;
  phase: Phase;
  round: number;
  settings: Settings;
  deadline: number | null;
  serverNow: number;
  notice: string | null;
  black: BlackCardData | null;
  me: { id: string; isHost: boolean; isJudge: boolean; hand: WhiteCardData[]; submitted: boolean };
  players: PlayerView[];
  subs: SubView[];
  winnerId: string | null;
}
