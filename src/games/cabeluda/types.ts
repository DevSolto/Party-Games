export type Tag = 'pesada' | 'picante' | 'absurda' | 'vergonhosa';

export type Idade = 0 | 12 | 16 | 18;

export const IDADES: { id: Idade; label: string }[] = [
  { id: 0, label: 'Livre' },
  { id: 12, label: '12+' },
  { id: 16, label: '16+' },
  { id: 18, label: '18+' },
];

export interface Historia {
  id: number;
  titulo: string;
  enigma: string;
  solucao: string;
  tags: Tag[];
  dificuldade: 1 | 2 | 3;
  /** Classificação indicativa: 0 = livre (pode com crianças). */
  classificacao: Idade;
}

export const TAGS: { id: Tag; label: string }[] = [
  { id: 'pesada', label: 'Pesada' },
  { id: 'picante', label: 'Picante' },
  { id: 'absurda', label: 'Absurda' },
  { id: 'vergonhosa', label: 'Vergonhosa' },
];
