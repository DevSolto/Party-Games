// Valida server/data/amigo-lixo.json (cartas do Amigo Lixo, usadas pelo site e pelo servidor): campos, ids únicos, tags conhecidas.
import { readFileSync } from 'node:fs';
const data = JSON.parse(readFileSync(new URL('../server/data/amigo-lixo.json', import.meta.url), 'utf8'));
const TAGS = new Set(['zoeira', 'constrangedora', 'absurda', 'picante', 'pesada']);
const ids = new Set();
const textos = new Set();
const erros = [];
for (const c of data) {
  const ref = `#${c.id} ${c.texto ?? ''}`;
  if (!Number.isInteger(c.id)) erros.push(`${ref}: id inválido`);
  if (ids.has(c.id)) erros.push(`${ref}: id repetido`);
  ids.add(c.id);
  if (!['aponta', 'maos'].includes(c.tipo)) erros.push(`${ref}: tipo inválido`);
  if (typeof c.texto !== 'string' || !c.texto.trim()) erros.push(`${ref}: falta texto`);
  if (textos.has(c.texto)) erros.push(`${ref}: texto repetido`);
  textos.add(c.texto);
  if (!Array.isArray(c.tags) || !c.tags.length || c.tags.some((t) => !TAGS.has(t))) erros.push(`${ref}: tags inválidas`);
  if (![0, 12, 16, 18].includes(c.classificacao)) erros.push(`${ref}: classificacao inválida`);
}
if (erros.length) {
  console.error(erros.join('\n'));
  process.exit(1);
}
console.log(`${data.length} cartas ok`);
