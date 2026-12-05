import { randomBytes, randomInt } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const BLACK = JSON.parse(readFileSync(join(here, 'data/frases.json'), 'utf8'));
const WHITE = JSON.parse(readFileSync(join(here, 'data/complementos.json'), 'utf8'));

export const HAND_SIZE = 10;
export const MIN_PLAYERS = 3;
export const MAX_PLAYERS = 10;
const REVEAL_MS = 9000;
const DISCONNECT_GRACE_MS = Number(process.env.GRACE_MS ?? 15000);
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';

export const DEFAULT_SETTINGS = { target: 7, submitSecs: 60, judgeSecs: 45 };

function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function clamp(n, min, max, fallback) {
  const v = Number(n);
  if (!Number.isFinite(v)) return fallback;
  return Math.min(max, Math.max(min, Math.round(v)));
}

export class Room {
  constructor(code, onChange) {
    this.code = code;
    this.onChange = onChange; // called whenever state changed -> server broadcasts
    this.players = [];
    this.host = null;
    this.phase = 'lobby'; // lobby | submitting | judging | reveal | ended
    this.settings = { ...DEFAULT_SETTINGS };
    this.round = 0;
    this.judgeIdx = -1;
    this.black = null;
    this.subs = [];
    this.winnerPid = null;
    this.winnerSub = null;
    this.deadline = null;
    this.notice = null;
    this.timer = null;
    this.blackDeck = [];
    this.whiteDeck = [];
    this.lastActive = Date.now();
  }

  // ---- players -------------------------------------------------------
  addPlayer(name) {
    const p = {
      id: randomBytes(3).toString('hex'),
      token: randomBytes(12).toString('hex'),
      name: String(name).trim().slice(0, 16) || 'Jogador',
      score: 0,
      hand: [],
      submitted: null,
      connected: true,
      send: null,
    };
    this.players.push(p);
    if (!this.host) this.host = p.id;
    this.touch();
    return p;
  }

  byToken(token) {
    return this.players.find((p) => p.token === token);
  }
  byId(id) {
    return this.players.find((p) => p.id === id);
  }
  get judge() {
    return this.players[this.judgeIdx];
  }
  get connected() {
    return this.players.filter((p) => p.connected);
  }

  /** Conectado agora ou caiu há pouco (ainda dentro da tolerância). */
  isPresent(p) {
    return p.connected || Date.now() - (p.disconnectedAt ?? 0) < DISCONNECT_GRACE_MS;
  }

  setConnected(p, connected) {
    p.connected = connected;
    if (!connected) {
      p.send = null;
      p.disconnectedAt = Date.now();
    }
    if (!connected && this.host === p.id) {
      const next = this.connected[0];
      if (next) this.host = next.id;
    }
    if (connected && !this.byId(this.host)?.connected) this.host = p.id;
    this.touch();
    // tolerância: celular que apagou a tela ou recarregou a página não perde a vez na hora
    if (!connected) setTimeout(() => !p.connected && this.checkProgress(), DISCONNECT_GRACE_MS + 50);
    this.emit();
  }

  removePlayer(p) {
    const wasJudge = this.judge === p;
    const idx = this.players.indexOf(p);
    if (idx < 0) return;
    this.players.splice(idx, 1);
    if (this.host === p.id) this.host = this.connected[0]?.id ?? this.players[0]?.id ?? null;
    if (this.phase !== 'lobby' && this.phase !== 'ended') {
      if (idx < this.judgeIdx) this.judgeIdx -= 1;
      else if (wasJudge) {
        this.judgeIdx -= 1; // next round advances to the player now at idx
        if (this.phase === 'submitting' || this.phase === 'judging') {
          this.pendingNotice = `${p.name} saiu. Rodada anulada.`;
          this.startRound();
          return;
        }
      }
    }
    this.touch();
    this.checkProgress();
    this.emit();
  }

  // ---- decks ---------------------------------------------------------
  drawBlack() {
    if (!this.blackDeck.length) this.blackDeck = shuffle(BLACK);
    return this.blackDeck.pop();
  }
  drawWhite() {
    if (!this.whiteDeck.length) {
      const inPlay = new Set();
      for (const p of this.players) {
        p.hand.forEach((c) => inPlay.add(c.id));
        p.submitted?.forEach((c) => inPlay.add(c.id));
      }
      this.whiteDeck = shuffle(WHITE.filter((c) => !inPlay.has(c.id)));
    }
    return this.whiteDeck.pop();
  }
  refill(p) {
    while (p.hand.length < HAND_SIZE) p.hand.push(this.drawWhite());
  }
  // devolve as mãos de todos ao monte, embaralha e distribui de novo
  reshuffleHands() {
    const pool = this.whiteDeck.slice();
    for (const p of this.players) {
      pool.push(...p.hand);
      p.hand = [];
    }
    this.whiteDeck = shuffle(pool);
  }

  // ---- flow ----------------------------------------------------------
  configure(from, s = {}) {
    if (this.phase !== 'lobby' || from.id !== this.host) return;
    this.settings = {
      target: clamp(s.target, 3, 20, this.settings.target),
      submitSecs: clamp(s.submitSecs, 20, 180, this.settings.submitSecs),
      judgeSecs: clamp(s.judgeSecs, 15, 120, this.settings.judgeSecs),
    };
    this.emit();
  }

  start(from) {
    if (from.id !== this.host) return 'Só o host inicia a partida.';
    if (!(this.phase === 'lobby' || this.phase === 'ended')) return null;
    if (this.connected.length < MIN_PLAYERS) return `Precisa de pelo menos ${MIN_PLAYERS} jogadores.`;
    this.blackDeck = shuffle(BLACK);
    this.whiteDeck = shuffle(WHITE);
    this.round = 0;
    this.judgeIdx = -1;
    this.winnerPid = null;
    for (const p of this.players) {
      p.score = 0;
      p.hand = [];
      p.submitted = null;
    }
    this.startRound();
    return null;
  }

  startRound() {
    clearTimeout(this.timer);
    this.round += 1;
    this.notice = this.pendingNotice ?? null;
    this.pendingNotice = null;
    // next connected judge
    for (let i = 0; i < this.players.length; i++) {
      this.judgeIdx = (this.judgeIdx + 1) % this.players.length;
      if (this.judge.connected) break;
    }
    this.black = this.drawBlack();
    this.subs = [];
    this.winnerPid = null;
    this.winnerSub = null;
    if (this.round > 1) this.reshuffleHands();
    for (const p of this.players) {
      p.submitted = null;
      this.refill(p);
    }
    this.phase = 'submitting';
    this.setDeadline(this.settings.submitSecs, () => this.endSubmitting());
    this.emit();
  }

  setDeadline(secs, fn) {
    clearTimeout(this.timer);
    if (secs == null) {
      this.deadline = null;
      return;
    }
    this.deadline = Date.now() + secs * 1000;
    this.timer = setTimeout(fn, secs * 1000 + 50);
  }

  submit(p, cardIds) {
    if (this.phase !== 'submitting') return 'Fora de hora.';
    if (p === this.judge) return 'O juiz não joga carta.';
    if (p.submitted) return 'Você já enviou.';
    if (!Array.isArray(cardIds) || cardIds.length !== this.black.lacunas) return 'Quantidade de cartas errada.';
    if (new Set(cardIds).size !== cardIds.length) return 'Cartas repetidas.';
    const cards = cardIds.map((id) => p.hand.find((c) => c.id === id));
    if (cards.some((c) => !c)) return 'Carta inválida.';
    p.hand = p.hand.filter((c) => !cardIds.includes(c.id));
    p.submitted = cards;
    this.touch();
    this.checkProgress();
    this.emit();
    return null;
  }

  checkProgress() {
    if (this.phase !== 'submitting') return;
    const waiting = this.players.filter((p) => p !== this.judge && !p.submitted && this.isPresent(p));
    if (waiting.length === 0) this.endSubmitting();
  }

  endSubmitting() {
    if (this.phase !== 'submitting') return;
    const subs = this.players
      .filter((p) => p !== this.judge && p.submitted)
      .map((p) => ({ pid: p.id, cards: p.submitted }));
    if (!subs.length) {
      this.pendingNotice = 'Ninguém jogou. Próxima rodada.';
      this.startRound();
      return;
    }
    this.subs = shuffle(subs);
    this.phase = 'judging';
    this.setDeadline(this.settings.judgeSecs, () => {
      this.pendingNotice = `${this.judge?.name ?? 'O juiz'} dormiu no ponto. Rodada anulada.`;
      this.startRound();
    });
    this.emit();
  }

  pick(from, index) {
    if (this.phase !== 'judging') return 'Fora de hora.';
    if (from !== this.judge) return 'Só o juiz escolhe.';
    const sub = this.subs[index];
    if (!sub) return 'Resposta inválida.';
    const winner = this.byId(sub.pid);
    if (winner) winner.score += 1;
    this.winnerPid = sub.pid;
    this.winnerSub = index;
    if (winner && winner.score >= this.settings.target) {
      this.phase = 'ended';
      this.setDeadline(null);
    } else {
      this.phase = 'reveal';
      this.setDeadline(REVEAL_MS / 1000, () => this.startRound());
    }
    this.emit();
    return null;
  }

  next(from) {
    if (this.phase !== 'reveal') return null;
    if (from !== this.judge && from.id !== this.host) return null;
    this.startRound();
    return null;
  }

  skipRound(from) {
    if (from && from.id !== this.host) return 'Só o host pula a rodada.';
    if (!(this.phase === 'submitting' || this.phase === 'judging')) return null;
    this.pendingNotice = 'Rodada pulada pelo host.';
    this.startRound();
    return null;
  }

  backToLobby(from) {
    if (from.id !== this.host || this.phase !== 'ended') return;
    clearTimeout(this.timer);
    this.deadline = null;
    this.phase = 'lobby';
    this.black = null;
    this.subs = [];
    this.notice = null;
    this.emit();
  }

  // ---- views ---------------------------------------------------------
  touch() {
    this.lastActive = Date.now();
  }
  emit() {
    this.touch();
    this.onChange?.(this);
  }

  view(p) {
    const showSubs = this.phase === 'judging' || this.phase === 'reveal' || this.phase === 'ended';
    const revealed = this.phase === 'reveal' || this.phase === 'ended';
    return {
      code: this.code,
      phase: this.phase,
      round: this.round,
      settings: this.settings,
      deadline: this.deadline,
      serverNow: Date.now(),
      notice: this.notice,
      black: this.black,
      me: {
        id: p.id,
        isHost: p.id === this.host,
        isJudge: this.phase !== 'lobby' && p === this.judge,
        hand: p.hand,
        submitted: !!p.submitted,
      },
      players: this.players.map((q) => ({
        id: q.id,
        name: q.name,
        score: q.score,
        connected: q.connected,
        isHost: q.id === this.host,
        isJudge: this.phase !== 'lobby' && q === this.judge,
        done: !!q.submitted,
      })),
      subs: showSubs
        ? this.subs.map((s, index) => ({
            index,
            cards: s.cards.map((c) => c.texto),
            owner: revealed ? s.pid : null,
            winner: revealed && s.pid === this.winnerPid,
          }))
        : [],
      winnerId: revealed ? this.winnerPid : null,
    };
  }
}

export function newCode(rooms) {
  for (let tries = 0; tries < 50; tries++) {
    let code = '';
    for (let i = 0; i < 4; i++) code += CODE_CHARS[randomInt(CODE_CHARS.length)];
    if (!rooms.has(code)) return code;
  }
  throw new Error('sem códigos livres');
}
