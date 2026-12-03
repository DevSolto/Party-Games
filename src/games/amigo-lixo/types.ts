export type Tag = 'zoeira' | 'constrangedora' | 'absurda' | 'picante' | 'pesada';
export type Tipo = 'aponta' | 'maos';
export type Idade = 0 | 12 | 16 | 18;

export interface Carta {
  id: number;
  tipo: Tipo;
  /** Frase completa da carta. */
  texto: string;
  tags: Tag[];
  /** Classificação indicativa: 0 = livre. */
  classificacao: Idade;
}

export interface Jogador {
  nome: string;
  lixo: number;
}


export const TAGS: { id: Tag; label: string }[] = [
  { id: 'zoeira', label: 'Zoeira' },
  { id: 'constrangedora', label: 'Constrangedora' },
  { id: 'absurda', label: 'Absurda' },
  { id: 'picante', label: 'Picante' },
  { id: 'pesada', label: 'Pesada' },
];

export const IDADES: { id: Idade; label: string }[] = [
  { id: 0, label: 'Livre' },
  { id: 12, label: '12+' },
  { id: 16, label: '16+' },
  { id: 18, label: '18+' },
];

export const METAS = [5, 8, 12] as const;
export type Meta = (typeof METAS)[number];

/** Carta pesada vale 2 de lixo. */
export const valor = (c: Carta) => (c.tags.includes('pesada') ? 2 : 1);
