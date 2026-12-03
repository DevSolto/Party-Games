// Junta frases/*.json ({texto, categoria}) em src/games/amigo-lixo/cartas.json.
// Mantém as cartas que já existem (e seus ids) e ignora textos repetidos.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';

const CARTAS = new URL('../src/games/amigo-lixo/cartas.json', import.meta.url);
const DIR = new URL('../frases/', import.meta.url);

// categoria do arquivo -> tag do jogo e classificação indicativa
const MAPA = {
  'zoeira-leve': { tag: 'zoeira', classificacao: 12 },
  absurdas: { tag: 'absurda', classificacao: 12 },
  constrangedoras: { tag: 'constrangedora', classificacao: 16 },
  picante: { tag: 'picante', classificacao: 18 },
};

const norm = (s) => s.toLowerCase().normalize('NFD').replace(/[^a-z0-9 ]/g, '').replace(/\s+/g, ' ').trim();

const cartas = JSON.parse(readFileSync(CARTAS, 'utf8'));
const vistos = new Set(cartas.map((c) => norm(c.texto)));
let id = Math.max(0, ...cartas.map((c) => c.id));
let novas = 0;
const pulos = [];

for (const arq of readdirSync(DIR).filter((f) => f.endsWith('.json')).sort()) {
  for (const f of JSON.parse(readFileSync(new URL(arq, DIR), 'utf8'))) {
    const m = MAPA[f.categoria];
    const texto = String(f.texto ?? '').trim();
    if (!m || !texto) {
      pulos.push(`${arq}: ${JSON.stringify(f)}`);
      continue;
    }
    const k = norm(texto);
    if (vistos.has(k)) continue;
    vistos.add(k);
    cartas.push({ id: ++id, tipo: 'aponta', texto, tags: [m.tag], classificacao: m.classificacao });
    novas++;
  }
}

writeFileSync(CARTAS, JSON.stringify(cartas, null, 2) + '\n');
console.log(`${novas} cartas novas, ${cartas.length} no total`);
if (pulos.length) console.warn(`ignoradas:\n${pulos.join('\n')}`);
