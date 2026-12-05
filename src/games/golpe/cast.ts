import type { ActionId, Role } from './types';

/** Elenco: cargos de um golpe de estado. `original` é a colinha pra quem já jogou o jogo de blefe clássico. */
export const ROLES: Record<
  Role,
  { nome: string; curto: string; acao: string | null; veto: string | null; bordao: string; original: string; cor: string; texto: string }
> = {
  presidente: {
    nome: 'Presidente',
    curto: 'Presidente',
    acao: 'Decreto: pega 3 de verba.',
    veto: 'Veta a Emenda de qualquer um.',
    bordao: 'Assino embaixo e pronto.',
    original: 'Duque',
    cor: '#2a9d4f',
    texto: '#f2f0ea',
  },
  coronel: {
    nome: 'Coronel',
    curto: 'Coronel',
    acao: 'Tanques na Rua: paga 3, o alvo perde 1 apoio.',
    veto: null,
    bordao: 'Os tanques já estão na rua.',
    original: 'Assassino',
    cor: '#6b7a2a',
    texto: '#f2f0ea',
  },
  deputado: {
    nome: 'Deputado',
    curto: 'Deputado',
    acao: 'Toma lá, dá cá: pega 2 de verba de alguém.',
    veto: 'Veta o Toma lá, dá cá contra você.',
    bordao: 'Meu voto tem preço.',
    original: 'Capitão',
    cor: '#f4a261',
    texto: '#0e0e0e',
  },
  espiao: {
    nome: 'Espião',
    curto: 'Espião',
    acao: 'Infiltração: puxa 2 dos bastidores e troca suas cartas.',
    veto: 'Veta o Toma lá, dá cá contra você.',
    bordao: 'Tenho um dossiê sobre você.',
    original: 'Embaixador',
    cor: '#8338ec',
    texto: '#f2f0ea',
  },
  juiz: {
    nome: 'Juiz',
    curto: 'Juiz',
    acao: null,
    veto: 'Habeas Corpus: veta Tanques na Rua contra você.',
    bordao: 'Liminar concedida.',
    original: 'Condessa',
    cor: '#3a3a44',
    texto: '#f2f0ea',
  },
};

export const ROLE_IDS = Object.keys(ROLES) as Role[];

export const ACTIONS: Record<
  ActionId,
  { label: string; desc: string; cost: number; claim: Role | null; target: boolean; blockers: Role[]; original: string }
> = {
  salario: { label: 'Salário', desc: '+1 de verba. Ninguém impede.', cost: 0, claim: null, target: false, blockers: [], original: 'Renda' },
  emenda: { label: 'Emenda', desc: '+2 de verba. O Presidente pode vetar.', cost: 0, claim: null, target: false, blockers: ['presidente'], original: 'Ajuda Externa' },
  golpe: { label: 'Golpe de Estado', desc: 'Paga 7, alvo perde 1 apoio. Não tem veto.', cost: 7, claim: null, target: true, blockers: [], original: 'Golpe' },
  decreto: { label: 'Decreto', desc: '+3 de verba.', cost: 0, claim: 'presidente', target: false, blockers: [], original: 'Taxar' },
  tanques: { label: 'Tanques na Rua', desc: 'Paga 3, alvo perde 1 apoio.', cost: 3, claim: 'coronel', target: true, blockers: ['juiz'], original: 'Assassinar' },
  tomaladaca: { label: 'Toma lá, dá cá', desc: 'Pega 2 de verba do alvo.', cost: 0, claim: 'deputado', target: true, blockers: ['deputado', 'espiao'], original: 'Extorquir' },
  infiltracao: { label: 'Infiltração', desc: 'Troca cartas com os bastidores.', cost: 0, claim: 'espiao', target: false, blockers: [], original: 'Trocar' },
};
export const ACTION_IDS = Object.keys(ACTIONS) as ActionId[];
