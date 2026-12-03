// Valida src/games/cabeluda/historias.json: campos, ids únicos, tags conhecidas.
import { readFileSync } from 'node:fs';
const data = JSON.parse(readFileSync(new URL('../src/games/cabeluda/historias.json', import.meta.url), 'utf8'));
const TAGS = new Set(['pesada', 'picante', 'absurda', 'vergonhosa']);
const ids = new Set();
const erros = [];
for (const h of data) {
  const ref = `#${h.id} ${h.titulo ?? ''}`;
  if (!Number.isInteger(h.id)) erros.push(`${ref}: id inválido`);
  if (ids.has(h.id)) erros.push(`${ref}: id repetido`);
  ids.add(h.id);
  for (const k of ['titulo', 'enigma', 'solucao']) if (typeof h[k] !== 'string' || !h[k].trim()) erros.push(`${ref}: falta ${k}`);
  if (!Array.isArray(h.tags) || !h.tags.length || h.tags.some((t) => !TAGS.has(t))) erros.push(`${ref}: tags inválidas`);
  if (![0, 12, 16, 18].includes(h.classificacao)) erros.push(`${ref}: classificacao inválida`);
  if (![1, 2, 3].includes(h.dificuldade)) erros.push(`${ref}: dificuldade inválida`);
}
if (erros.length) {
  console.error(erros.join('\n'));
  process.exit(1);
}
console.log(`${data.length} histórias ok`);
