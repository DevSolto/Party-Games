import type { Idade, Tag } from './types';

const KEY = 'cabeluda:v1';

export interface Saved {
  jogadas: number[];
  tags: Tag[];
  idade: Idade;
}

const vazio: Saved = { jogadas: [], tags: ['pesada', 'picante', 'absurda', 'vergonhosa'], idade: 18 };

export function load(): Saved {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return vazio;
    const s = JSON.parse(raw) as Partial<Saved>;
    return {
      jogadas: Array.isArray(s.jogadas) ? s.jogadas : [],
      tags: Array.isArray(s.tags) && s.tags.length ? s.tags : vazio.tags,
      idade: [0, 12, 16, 18].includes(s.idade as number) ? (s.idade as Idade) : vazio.idade,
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
