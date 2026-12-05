// Partida completa do Amigo Lixo online com bots: juiz rotativo, escolha de carta, marcação e fim.
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import assert from 'node:assert/strict';
import WebSocket from 'ws';

const here = dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.TEST_PORT || 3997);
const srv = spawn(process.execPath, [join(here, '../index.js')], { env: { ...process.env, PORT, CONTAGEM_MS: 50 }, stdio: 'inherit' });
await new Promise((r) => setTimeout(r, Number(process.env.BOOT_MS || 600)));

const juizes = [];
let fim = null;

function bot(name) {
  const ws = new WebSocket(`ws://localhost:${PORT}/ws`);
  const b = { name, ws, state: null, errors: [] };
  b.ready = new Promise((r) => ws.on('open', r));
  b.send = (o) => ws.readyState === 1 && ws.send(JSON.stringify(o));
  ws.on('message', (raw) => {
    const m = JSON.parse(raw);
    if (m.t === 'error') b.errors.push(m.msg);
    if (m.t !== 'state') return;
    b.state = m;
    setTimeout(() => play(b), 5);
  });
  return b;
}

const feito = new Set();
function play(b) {
  const v = b.state;
  const k = `${b.name}:${v.round}:${v.phase}`;
  if (v.phase === 'ended') {
    fim = v;
    return;
  }
  if (feito.has(k)) return;
  if (v.phase === 'escolha' && v.me.isJudge) {
    feito.add(k);
    juizes.push(b.name);
    assert.equal(v.opcoes.length, 3);
    b.send({ t: 'choose', id: v.opcoes[1].id });
  } else if (v.phase === 'escolha') {
    assert.equal(v.opcoes, null, 'só o juiz vê as opções');
  } else if (v.phase === 'carta' && v.me.isJudge) {
    feito.add(k);
    b.send({ t: 'point' });
  } else if (v.phase === 'marcar' && v.me.isJudge) {
    feito.add(k);
    const alvo = v.players[v.round % v.players.length].id;
    b.send({ t: 'mark', ids: [alvo] });
    setTimeout(() => b.send({ t: 'confirm' }), 10);
  } else if (v.phase === 'resultado' && v.nextJudge === v.me.id) {
    feito.add(k);
    b.send({ t: 'next' });
  }
}

const bots = ['Ana', 'Beto', 'Caio', 'Duda'].map(bot);
await Promise.all(bots.map((b) => b.ready));
bots[0].send({ t: 'create', game: 'amigo-lixo', name: 'Ana' });
await new Promise((r) => setTimeout(r, 150));
const code = bots[0].state.code;
for (const b of bots.slice(1, 3)) b.send({ t: 'join', game: 'amigo-lixo', code, name: b.name });
await new Promise((r) => setTimeout(r, 150));
bots[0].send({ t: 'settings', tags: ['zoeira'], idade: 18, meta: 5 });
bots[0].send({ t: 'start' });
await new Promise((r) => setTimeout(r, 300));
// entra alguém no meio da partida
bots[3].send({ t: 'join', game: 'amigo-lixo', code, name: 'Duda' });

for (let i = 0; i < 300 && !fim; i++) await new Promise((r) => setTimeout(r, 100));
if (!fim) for (const b of bots) console.log(b.name, b.errors, JSON.stringify({ ...b.state, opcoes: undefined, carta: undefined, players: b.state?.players?.map((p) => p.name + p.lixo) }));
assert.ok(fim, 'partida terminou');
assert.ok(fim.players.some((p) => p.lixo >= 5), 'alguém chegou na meta');
assert.ok(fim.prenda, 'tem prenda');
assert.deepEqual(juizes.slice(0, 3), ['Ana', 'Beto', 'Caio'], 'juiz roda na ordem da sala');
assert.ok(juizes.includes('Duda'), 'quem entrou no meio também vira juiz');
const errs = bots.flatMap((b) => b.errors);
assert.deepEqual(errs, []);
console.log(`Amigo Lixo ok: ${fim.round} rodadas, juízes ${juizes.join(' → ')}`);
for (const b of bots) b.ws.close();
srv.kill();
process.exit(0);
