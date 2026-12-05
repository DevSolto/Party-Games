export type Role = 'presidente' | 'coronel' | 'deputado' | 'espiao' | 'juiz';
export type ActionId = 'salario' | 'emenda' | 'golpe' | 'decreto' | 'tanques' | 'tomaladaca' | 'infiltracao';
export type Phase = 'lobby' | 'playing' | 'ended';

export interface Card {
  role: Role | null;
  dead: boolean;
}
export interface PlayerView {
  id: string;
  name: string;
  coins: number;
  connected: boolean;
  isHost: boolean;
  alive: boolean;
  left: boolean;
  cards: Card[];
}
export interface StepView {
  kind: 'action' | 'respond' | 'blockChallenge' | 'prove' | 'lose' | 'exchange';
  actor: string | null;
  action: ActionId | null;
  target: string | null;
  blocker: string | null;
  blockRole: Role | null;
  canChallenge: boolean;
  canBlock: boolean;
  passed: string[];
  pid: string | null;
  challenger: string | null;
  role: Role | null;
  responders: string[];
  options: Role[] | null;
  keep: number | null;
}
export interface Settings {
  reactSecs: number;
  decideSecs: number;
}
export interface GameView {
  game: 'golpe';
  code: string;
  phase: Phase;
  match: number;
  settings: Settings;
  deadline: number | null;
  serverNow: number;
  me: { id: string; isHost: boolean; coins: number; cards: { role: Role; dead: boolean }[]; canBlock: boolean };
  players: PlayerView[];
  turn: string | null;
  step: StepView | null;
  log: { id: number; text: string }[];
  deckSize: number;
  winnerId: string | null;
  shown: { pid: string; role: Role | null; truth: boolean; n: number } | null;
}
