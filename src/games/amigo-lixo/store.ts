import type { Idade, Jogador, Meta, Tag } from './types';

const KEY = 'amigo-lixo:v1';

export interface Saved {
  jogadores: Jogador[];
  jogadas: number[];
  tags: Tag[];
  idade: Idade;
  meta: Meta;
}

const vazio: Saved = {
  jogadores: [],
  jogadas: [],
  tags: ['zoeira', 'constrangedora', 'absurda', 'picante', 'pesada'],
  idade: 18,
  meta: 8,
};

export function load(): Saved {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return vazio;
    const s = JSON.parse(raw) as Partial<Saved>;
    return {
      jogadores: Array.isArray(s.jogadores)
        ? s.jogadores.filter((j) => j && typeof j.nome === 'string').map((j) => ({ nome: j.nome, lixo: Number(j.lixo) || 0 }))
        : [],
      jogadas: Array.isArray(s.jogadas) ? s.jogadas : [],
      tags: Array.isArray(s.tags) && s.tags.some((t) => vazio.tags.includes(t)) ? s.tags.filter((t) => vazio.tags.includes(t)) : vazio.tags,
      idade: [0, 12, 16, 18].includes(s.idade as number) ? (s.idade as Idade) : vazio.idade,
      meta: [5, 8, 12].includes(s.meta as number) ? (s.meta as Meta) : vazio.meta,
    };
  } catch {
    return vazio;
  }
}

export function save(s: Saved) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* modo privado: segue sem salvar */
  }
}

export function vibrate(ms: number | number[]) {
  try {
    navigator.vibrate?.(ms);
  } catch {
    /* sem vibração */
  }
}
