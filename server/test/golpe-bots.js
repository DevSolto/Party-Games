// Partidas completas do Golpe de Estado com bots aleatórios.
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import assert from 'node:assert/strict';
import WebSocket from 'ws';

const here = dirname(fileURLToPath(import.meta.url));
const PORT = 3998;
const srv = spawn(process.execPath, [join(here, '../index.js')], { env: { ...process.env, PORT }, stdio: 'inherit' });
await new Promise((r) => setTimeout(r, 600));

const pick = (a) => a[Math.floor(Math.random() * a.length)];
const BLOCKERS = { emenda: ['presidente'], tanques: ['juiz'], tomaladaca: ['deputado', 'espiao'] };
const CLAIM = { decreto: 'presidente', tanques: 'coronel', tomaladaca: 'deputado', infiltracao: 'espiao' };

function bot(name) {
  const ws = new WebSocket(`ws://localhost:${PORT}/ws`);
  const b = { name, ws, state: null, errors: [], invariants: [] };
  b.ready = new Promise((r) => ws.on('open', r));
  b.send = (o) => ws.readyState === 1 && ws.send(JSON.stringify(o));
  ws.on('message', (raw) => {
    const m = JSON.parse(raw);
    if (m.t === 'error') b.errors.push(m.msg);
    if (m.t !== 'state') return;
    b.state = m;
    if (m.phase === 'playing') setTimeout(() => play(b), Math.random() * 15);
  });
  return b;
}

function play(b) {
  const v = b.state;
  const s = v.step;
  if (!s || v.phase !== 'playing') return;
  const me = v.me;
  const mine = me.cards.filter((c) => !c.dead);
  const others = v.players.filter((p) => p.alive && p.id !== me.id);
  if (s.kind === 'action' && s.actor === me.id) {
    if (me.coins >= 10) return b.send({ t: 'act', action: 'golpe', target: pick(others).id });
    const opts = ['salario', 'emenda', 'decreto', 'tomaladaca', 'infiltracao'];
    if (me.coins >= 3) opts.push('tanques');
    if (me.coins >= 7) opts.push('golpe', 'golpe');
    // tendência a falar a verdade
    const honest = opts.filter((a) => !CLAIM[a] || mine.some((c) => c.role === CLAIM[a]));
    const action = Math.random() < 0.7 ? pick(honest) : pick(opts);
    return b.send({ t: 'act', action, target: pick(others).id });
  }
  if ((s.kind === 'respond' || s.kind === 'blockChallenge') && s.responders.includes(me.id) && !s.passed.includes(me.id)) {
    const r = Math.random();
    if ((s.kind === 'blockChallenge' || s.canChallenge) && r < 0.2) return b.send({ t: 'challenge' });
    if (s.kind === 'respond' && me.canBlock && r < 0.45) return b.send({ t: 'block', role: pick(BLOCKERS[s.action]) });
    return b.send({ t: 'pass' });
  }
  if (s.kind === 'prove' && s.pid === me.id) {
    const idx = me.cards.findIndex((c) => !c.dead && c.role === s.role);
    if (idx >= 0) return b.send({ t: 'prove', index: idx, truth: true });
    const any = me.cards.findIndex((c) => !c.dead);
    return b.send({ t: 'prove', index: any, truth: Math.random() < 0.3 }); // às vezes tenta enganar
  }
  if (s.kind === 'lose' && s.pid === me.id) return b.send({ t: 'reveal', index: me.cards.findIndex((c) => !c.dead) });
  if (s.kind === 'exchange' && s.actor === me.id) {
    return b.send({ t: 'keep', indices: Array.from({ length: s.keep }, (_, i) => s.options.length - 1 - i) });
  }
}

const wait = async (cond, label, ms = 60000) => {
  const t0 = Date.now();
  while (!cond()) {
    if (Date.now() - t0 > ms) throw new Error('timeout: ' + label);
    await new Promise((r) => setTimeout(r, 20));
  }
};

async function mesa(n, games) {
  const host = bot('Bot0');
  await host.ready;
  host.send({ t: 'create', game: 'golpe', name: 'Bot0' });
  await wait(() => host.state?.code, 'código');
  const bots = [host];
  for (let i = 1; i < n; i++) {
    const b = bot('Bot' + i);
    await b.ready;
    b.send({ t: 'join', game: 'golpe', code: host.state.code, name: b.name });
    bots.push(b);
  }
  await wait(() => host.state.players.length === n, 'todos entraram');

  // sala do Golpe não aceita cliente do Sem Noção
  const intruso = bot('X');
  await intruso.ready;
  intruso.send({ t: 'join', code: host.state.code, name: 'X' });
  await wait(() => intruso.errors.length, 'sem-noção barrado');
  intruso.ws.close();

  host.send({ t: 'settings', reactSecs: 5, decideSecs: 20 });
  const total = n <= 6 ? 15 : n <= 8 ? 20 : 25;
  for (let g = 0; g < games; g++) {
    host.send({ t: 'start' });
    await wait(() => host.state.phase === 'playing', 'começou');
    let turns = 0;
    let last = null;
    while (host.state.phase !== 'ended') {
      const v = host.state;
      if (v !== last) {
        last = v;
        turns++;
        const cards = v.players.reduce((a, p) => a + p.cards.length, 0) + v.deckSize + (v.step?.kind === 'exchange' ? 2 : 0);
        assert.equal(cards, total, 'cartas conservadas');
        assert.ok(v.players.every((p) => p.coins >= 0), 'verba nunca negativa');
        // ninguém vê carta viva dos outros
        for (const p of v.players) if (p.id !== v.me.id) assert.ok(p.cards.every((c) => c.dead || c.role === null), 'carta oculta vazou');
      }
      await new Promise((r) => setTimeout(r, 5));
      if (turns > 5000) throw new Error('partida não termina');
    }
    const win = host.state.players.filter((p) => p.alive);
    assert.equal(win.length, 1, 'um vencedor');
    assert.equal(host.state.winnerId, win[0].id);
    console.log(`  ${n} jogadores, partida ${g + 1}: ${win[0].name} venceu (${turns} estados)`);
  }
  const bad = bots.flatMap((b) => b.errors).filter((e) => !/Fora de hora|Não é sua vez|não pode/.test(e));
  assert.deepEqual(bad, [], 'erros inesperados');
  bots.forEach((b) => b.ws.close());
}

try {
  await mesa(2, 3);
  await mesa(4, 4);
  await mesa(7, 2);
  console.log('Golpe de Estado: ok');
} catch (e) {
  console.error(e);
  process.exitCode = 1;
} finally {
  srv.kill();
}
