import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import assert from 'node:assert/strict';
import WebSocket from 'ws';

const here = dirname(fileURLToPath(import.meta.url));
const PORT = 3999;
const srv = spawn(process.execPath, [join(here, '../index.js')], { env: { ...process.env, PORT }, stdio: 'inherit' });
await new Promise((r) => setTimeout(r, 2500));

function bot(name) {
  const ws = new WebSocket(`ws://localhost:${PORT}/ws`);
  const b = { name, ws, state: null, token: null, errors: [] };
  b.ready = new Promise((r) => ws.on('open', r));
  ws.on('message', (raw) => {
    const m = JSON.parse(raw);
    if (m.t === 'state') b.state = m;
    if (m.t === 'joined') b.token = m.token;
    if (m.t === 'error') b.errors.push(m.msg);
  });
  b.send = (o) => ws.send(JSON.stringify(o));
  return b;
}
const wait = async (cond, label, ms = 8000) => {
  const t0 = Date.now();
  while (!cond()) {
    if (Date.now() - t0 > ms) throw new Error('timeout: ' + label);
    await new Promise((r) => setTimeout(r, 20));
  }
};

try {
  const host = bot('Ana');
  await host.ready;
  host.send({ t: 'create', name: 'Ana' });
  await wait(() => host.state?.code, 'room code');
  const code = host.state.code;

  const bots = [host];
  for (const n of ['Beto', 'Cris', 'Duda']) {
    const b = bot(n);
    await b.ready;
    b.send({ t: 'join', code, name: n });
    bots.push(b);
  }
  await wait(() => host.state.players.length === 4, 'all joined');

  // not enough settings / permissions
  bots[1].send({ t: 'start' });
  await wait(() => bots[1].errors.length, 'non-host start refused');

  host.send({ t: 'settings', target: 3, submitSecs: 30, judgeSecs: 30 });
  await wait(() => host.state.settings.target === 3, 'settings applied');
  host.send({ t: 'start' });
  await wait(() => host.state.phase === 'submitting', 'started');
  assert.equal(host.state.players.length, 4);

  let rounds = 0;
  let kept = null; // cartas que ficaram na mão de um jogador após jogar
  let reshuffled = 0;
  while (host.state.phase !== 'ended') {
    await wait(() => bots.every((b) => b.state.phase === 'submitting' || b.state.phase === 'ended'), 'submitting');
    if (host.state.phase === 'ended') break;
    const judge = bots.find((b) => b.state.me.isJudge);
    assert.ok(judge, 'has judge');
    const allIds = bots.flatMap((b) => b.state.me.hand.map((c) => c.id));
    assert.equal(new Set(allIds).size, allIds.length, 'sem carta repetida entre mãos');
    if (kept) {
      const now = new Set(bots[1].state.me.hand.map((c) => c.id));
      if (!kept.every((id) => now.has(id))) reshuffled++;
    }
    const n = judge.state.black.lacunas;
    for (const b of bots) {
      if (b === judge) continue;
      assert.equal(b.state.me.hand.length, 10, 'hand size 10');
      b.send({ t: 'submit', cards: b.state.me.hand.slice(0, n).map((c) => c.id) });
    }
    if (bots[1] !== judge) {
      const n1 = bots[1].state.black.lacunas;
      kept = bots[1].state.me.hand.slice(n1).map((c) => c.id);
    } else kept = bots[1].state.me.hand.map((c) => c.id);
    // judge cannot submit
    judge.send({ t: 'submit', cards: judge.state.me.hand.slice(0, n).map((c) => c.id) });
    await wait(() => judge.state.phase === 'judging', 'judging');
    assert.equal(judge.state.subs.length, 3);
    assert.ok(judge.state.subs.every((s) => s.owner === null), 'owners hidden while judging');
    // non-judge cannot pick
    const other = bots.find((b) => b !== judge);
    other.send({ t: 'pick', index: 0 });
    await wait(() => other.errors.length, 'non-judge pick refused');
    other.errors.length = 0;
    judge.send({ t: 'pick', index: 0 });
    await wait(() => judge.state.phase === 'reveal' || judge.state.phase === 'ended', 'reveal');
    assert.ok(judge.state.subs.some((s) => s.winner && s.owner), 'winner revealed');
    rounds++;
    if (judge.state.phase === 'reveal') {
      judge.send({ t: 'next' });
      await wait(() => host.state.phase === 'submitting' && host.state.round === rounds + 1, 'next round');
    }
  }
  const top = Math.max(...host.state.players.map((p) => p.score));
  assert.equal(top, 3);
  console.log(`OK: partida completa em ${rounds} rodadas`);
  assert.ok(rounds < 2 || reshuffled > 0, 'mãos reembaralhadas entre rodadas');
  console.log(`OK: mão reembaralhada em ${reshuffled} de ${rounds - 1} trocas de rodada`);

  // rejoin
  const ana = host;
  ana.ws.close();
  await wait(() => bots[1].state.players.find((p) => p.name === 'Ana')?.connected === false, 'disconnect seen');
  const again = bot('Ana');
  await again.ready;
  again.send({ t: 'rejoin', code, token: ana.token });
  await wait(() => again.state?.me?.id === ana.state.me.id, 'rejoin ok');
  console.log('OK: reconexão');

  // queda rápida durante a rodada não pula o jogador
  const live = [again, ...bots.slice(1)];
  live.find((b) => b.state.me.isHost).send({ t: 'start' });
  await wait(() => live.every((b) => b.state.phase === 'submitting'), 'restart');
  const victim = bots.slice(1).find((b) => !b.state.me.isJudge);
  victim.ws.close();
  for (const b of [again, ...bots.slice(1)]) {
    if (b === victim || b.state.me.isJudge) continue;
    b.send({ t: 'submit', cards: b.state.me.hand.slice(0, b.state.black.lacunas).map((c) => c.id) });
  }
  await new Promise((r) => setTimeout(r, 400));
  assert.equal(again.state.phase, 'submitting', 'ainda esperando quem caiu');
  const back = bot(victim.name);
  await back.ready;
  back.send({ t: 'rejoin', code, token: victim.token });
  await wait(() => back.state?.phase === 'submitting', 'victim back');
  back.send({ t: 'submit', cards: back.state.me.hand.slice(0, back.state.black.lacunas).map((c) => c.id) });
  await wait(() => again.state.phase === 'judging', 'judging after victim');
  console.log('OK: queda rápida não pula a vez');
} catch (e) {
  console.error('FALHOU:', e.message);
  process.exitCode = 1;
} finally {
  srv.kill();
  setTimeout(() => process.exit(process.exitCode ?? 0), 100);
}
