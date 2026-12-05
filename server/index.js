import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join, extname, normalize } from 'node:path';
import { WebSocketServer } from 'ws';
import { Room, newCode, MAX_PLAYERS } from './game.js';
import { GolpeRoom } from './golpe.js';
import { LixoRoom, MAX_PLAYERS as LIXO_MAX } from './amigo-lixo.js';

// Cada sala é de um jogo. Sem `game` na mensagem = Sem Noção (compatível com clientes antigos).
const GAMES = { 'sem-nocao': Room, golpe: GolpeRoom, 'amigo-lixo': LixoRoom };
const gameOf = (r) => r.game || 'sem-nocao';
const GOLPE_MSGS = new Set(['act', 'challenge', 'block', 'pass', 'reveal', 'prove', 'keep']);
const LIXO_MSGS = new Set(['choose', 'redraw', 'point', 'mark', 'confirm', 'next', 'skip', 'prenda']);

const PORT = process.env.PORT || 3001;
const here = dirname(fileURLToPath(import.meta.url));
const DIST = join(here, '../dist');
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
};

const rooms = new Map();

function broadcast(room) {
  for (const p of room.players) {
    if (p.send) p.send({ t: 'state', ...room.view(p) });
  }
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://x');
    if (url.pathname === '/health') {
      res.writeHead(200, { 'Content-Type': 'text/plain', 'Access-Control-Allow-Origin': '*' });
      res.end(`ok ${rooms.size}`);
      return;
    }
    let rel = normalize(decodeURIComponent(url.pathname)).replace(/^([/\\])+/, '');
    if (rel.includes('..')) rel = '';
    let file = join(DIST, rel || 'index.html');
    let st = await stat(file).catch(() => null);
    if (st?.isDirectory()) {
      file = join(file, 'index.html');
      st = await stat(file).catch(() => null);
    }
    if (!st) file = join(DIST, 'index.html'); // SPA fallback
    const body = await readFile(file);
    res.writeHead(200, {
      'Content-Type': MIME[extname(file)] || 'application/octet-stream',
      'Cache-Control': file.endsWith('index.html') || file.endsWith('sw.js') ? 'no-cache' : 'public, max-age=3600',
    });
    res.end(body);
  } catch {
    res.writeHead(404, { 'Content-Type': 'text/plain' });
    res.end('Cliente não compilado. Rode: npm run build');
  }
});

// ALLOWED_ORIGINS="https://sem-nocao.vercel.app,https://outro.dominio" restringe quem pode conectar.
// Vazio = aceita qualquer origem (bom pra desenvolvimento).
const ALLOWED = (process.env.ALLOWED_ORIGINS || '')
  .split(',')
  .map((s) => s.trim().replace(/\/$/, ''))
  .filter(Boolean);

const wss = new WebSocketServer({
  server,
  path: '/ws',
  maxPayload: 4096,
  verifyClient: ({ origin }) => !ALLOWED.length || ALLOWED.includes(origin),
});

wss.on('connection', (ws) => {
  let room = null;
  let player = null;
  ws.isAlive = true;
  ws.on('pong', () => (ws.isAlive = true));

  const send = (msg) => ws.readyState === 1 && ws.send(JSON.stringify(msg));
  const fail = (msg) => send({ t: 'error', msg });

  const attach = (r, p) => {
    if (p.send && p.send !== send) {
      // kicked old socket of same player
    }
    room = r;
    player = p;
    p.send = send;
    send({ t: 'joined', code: r.code, token: p.token });
    r.setConnected(p, true);
  };

  ws.on('message', (raw) => {
    let m;
    try {
      m = JSON.parse(raw.toString());
    } catch {
      return;
    }
    if (!m || typeof m.t !== 'string') return;

    if (m.t === 'create') {
      if (player) return;
      // modo demo (Golpe e Amigo Lixo): os bots combinam um código fixo
      const want = String(m.code || '').toUpperCase();
      const code = (m.game === 'golpe' || m.game === 'amigo-lixo') && /^[A-Z]{4}$/.test(want) && !rooms.has(want) ? want : newCode(rooms);
      const Cls = GAMES[m.game] || Room;
      const r = new Cls(code, broadcast);
      rooms.set(code, r);
      attach(r, r.addPlayer(m.name));
      return;
    }
    if (m.t === 'join') {
      if (player) return;
      const r = rooms.get(String(m.code || '').toUpperCase());
      if (!r || gameOf(r) !== (m.game || 'sem-nocao')) return fail('Sala não encontrada.');
      if (r.phase !== 'lobby' && !r.lateJoin) return fail('A partida já começou.');
      if (r.players.length >= (r.game === 'amigo-lixo' ? LIXO_MAX : MAX_PLAYERS)) return fail('Sala cheia.');
      attach(r, r.addPlayer(m.name));
      return;
    }
    if (m.t === 'rejoin') {
      if (player) return;
      const r = rooms.get(String(m.code || '').toUpperCase());
      const p = r?.byToken(String(m.token || ''));
      if (!r || !p || p.left || gameOf(r) !== (m.game || 'sem-nocao')) return send({ t: 'gone' });
      attach(r, p);
      return;
    }

    if (!room || !player) return;
    let err = null;
    if (room.game === 'amigo-lixo' && LIXO_MSGS.has(m.t)) {
      err = room.handle(player, m);
      if (err) fail(err);
      return;
    }
    if (room.game === 'golpe' && GOLPE_MSGS.has(m.t)) {
      err = room.handle(player, m);
      if (err) fail(err);
      return;
    }
    switch (m.t) {
      case 'settings':
        room.configure(player, m);
        break;
      case 'start':
        err = room.start(player);
        break;
      case 'submit':
        err = room.submit(player, m.cards);
        break;
      case 'pick':
        err = room.pick(player, m.index);
        break;
      case 'next':
        err = room.next(player);
        break;
      case 'skip':
        err = room.skipRound(player);
        break;
      case 'lobby':
        room.backToLobby(player);
        break;
      case 'leave': {
        const r = room;
        const p = player;
        room = player = null;
        p.send = null;
        r.removePlayer(p);
        if (!r.players.length) rooms.delete(r.code);
        send({ t: 'gone' });
        break;
      }
      case 'ping':
        send({ t: 'pong' });
        break;
    }
    if (err) fail(err);
  });

  ws.on('close', () => {
    if (room && player && player.send === send) room.setConnected(player, false);
  });
});

// heartbeat + room cleanup
setInterval(() => {
  for (const ws of wss.clients) {
    if (!ws.isAlive) {
      ws.terminate();
      continue;
    }
    ws.isAlive = false;
    ws.ping();
  }
  const now = Date.now();
  for (const [code, r] of rooms) {
    if (!r.connected.length && now - r.lastActive > 30 * 60_000) rooms.delete(code);
  }
}, 20_000);

server.listen(PORT, '0.0.0.0', () => console.log(`Party Games server on :${PORT}`));
