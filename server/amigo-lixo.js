// Amigo Lixo online: cada um no seu celular, a roda aponta de verdade e o juiz da rodada marca quem leva lixo.
// O juiz roda a cada rodada (igual ao Sem Noção) e escolhe a carta entre 3. Depois da rodada não tem timer:
// o próximo juiz começa quando a roda terminar de resenhar.
import { randomBytes, randomInt } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const CARTAS = JSON.parse(readFileSync(join(here, 'data/amigo-lixo.json'), 'utf8'));

export const MIN_PLAYERS = 3;
export const MAX_PLAYERS = 12;
const OPCOES = 3; // cartas que o juiz recebe pra escolher
const CONTAGEM_MS = Number(process.env.CONTAGEM_MS ?? 3200);
const TAGS = ['zoeira', 'constrangedora', 'absurda', 'picante', 'pesada'];
const IDADES = [0, 12, 16, 18];
const METAS = [5, 8, 12];

const PRENDAS = [
  'Lê em voz alta a última conversa do seu WhatsApp (a gente escolhe qual).',
  'Posta um story elogiando o jogador com menos lixo.',
  'Paga a próxima rodada.',
  'Liga pra alguém da família e diz que ama, sem explicar nada.',
  'Deixa o grupo mudar sua foto de perfil por 24 horas.',
  'Imita cada jogador até alguém adivinhar quem é.',
  'Conta o mico mais vergonhoso que você nunca contou pra ninguém aqui.',
  'Fica de garçom da roda até a próxima partida.',
  'Manda “saudade de você” pro terceiro contato da sua lista.',
  'Faz um discurso de 30 segundos pedindo desculpas por ser lixo.',
];

export const DEFAULT_SETTINGS = { tags: [...TAGS], idade: 18, meta: 8 };

const valor = (c) => (c.tags.includes('pesada') ? 2 : 1);

function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export class LixoRoom {
  constructor(code, onChange) {
    this.game = 'amigo-lixo';
    this.lateJoin = true; // dá pra entrar com a partida rolando
    this.code = code;
    this.onChange = onChange;
    this.players = [];
    this.host = null;
    // lobby | escolha (juiz escolhe a carta) | carta (todos leem) | contagem | marcar | resultado | ended
    this.phase = 'lobby';
    this.settings = { ...DEFAULT_SETTINGS, tags: [...DEFAULT_SETTINGS.tags] };
    this.round = 0;
    this.match = 0;
    this.judgeId = null;
    this.opcoes = [];
    this.carta = null;
    this.marcados = [];
    this.resultado = null; // { ids, valor }
    this.deck = [];
    this.usadas = new Set();
    this.prenda = null;
    this.notice = null;
    this.deadline = null;
    this.timer = null;
    this.lastActive = Date.now();
  }

  // ---- jogadores -------------------------------------------------------
  addPlayer(name) {
    let nome = String(name).trim().slice(0, 16) || 'Jogador';
    const base = nome;
    for (let n = 2; this.players.some((q) => q.name.toLowerCase() === nome.toLowerCase()); n++) nome = `${base.slice(0, 13)} ${n}`;
    const p = {
      id: randomBytes(3).toString('hex'),
      token: randomBytes(12).toString('hex'),
      name: nome,
      lixo: 0,
      connected: true,
      send: null,
    };
    this.players.push(p);
    if (!this.host) this.host = p.id;
    this.emit();
    return p;
  }
  byToken(token) {
    return this.players.find((p) => p.token === token);
  }
  byId(id) {
    return this.players.find((p) => p.id === id);
  }
  get connected() {
    return this.players.filter((p) => p.connected);
  }
  get judge() {
    return this.byId(this.judgeId);
  }
  get playing() {
    return !['lobby', 'ended'].includes(this.phase);
  }

  /** Próximo jogador conectado depois do juiz atual, na ordem da sala. */
  nextJudge() {
    const n = this.players.length;
    if (!n) return null;
    const i = this.players.findIndex((p) => p.id === this.judgeId);
    for (let k = 1; k <= n; k++) {
      const q = this.players[(i + k + n) % n];
      if (q.connected) return q;
    }
    return this.players[(i + 1 + n) % n];
  }

  setConnected(p, connected) {
    p.connected = connected;
    if (!connected) p.send = null;
    if (!connected && this.host === p.id) {
      const next = this.connected[0];
      if (next) this.host = next.id;
    }
    if (connected && !this.byId(this.host)?.connected) this.host = p.id;
    this.emit();
  }

  removePlayer(p) {
    const idx = this.players.indexOf(p);
    if (idx < 0) return;
    const eraJuiz = this.playing && this.judgeId === p.id;
    let proximo = null;
    if (eraJuiz) proximo = this.nextJudge();
    this.players.splice(idx, 1);
    this.marcados = this.marcados.filter((id) => id !== p.id);
    if (this.host === p.id) this.host = this.connected[0]?.id ?? this.players[0]?.id ?? null;
    if (this.playing && this.players.length < 2) {
      this.phase = 'lobby';
      this.setDeadline(null);
    } else if (eraJuiz && proximo && proximo !== p) {
      if (this.phase === 'resultado') {
        // a vez de começar passa pro seguinte; o juiz da rodada que acabou saiu
        this.judgeId = this.players[(this.players.indexOf(proximo) - 1 + this.players.length) % this.players.length].id;
      } else {
        this.notice = `${p.name} saiu. ${proximo.name} vira juiz.`;
        this.judgeId = this.players[(this.players.indexOf(proximo) - 1 + this.players.length) % this.players.length].id;
        return this.startRound();
      }
    }
    this.emit();
  }

  // ---- configuração e início ------------------------------------------
  configure(from, s = {}) {
    if (from.id !== this.host || this.playing) return;
    const tags = Array.isArray(s.tags) ? TAGS.filter((t) => s.tags.includes(t)) : this.settings.tags;
    this.settings = {
      tags: tags.length ? tags : this.settings.tags,
      idade: IDADES.includes(Number(s.idade)) ? Number(s.idade) : this.settings.idade,
      meta: METAS.includes(Number(s.meta)) ? Number(s.meta) : this.settings.meta,
    };
    this.deck = [];
    this.emit();
  }

  pool() {
    const { tags, idade } = this.settings;
    return CARTAS.filter((c) => c.classificacao <= idade && c.tags.some((t) => tags.includes(t)));
  }

  draw() {
    if (!this.deck.length) {
      const pool = this.pool();
      let livres = pool.filter((c) => !this.usadas.has(c.id));
      if (livres.length < OPCOES) {
        this.usadas.clear(); // acabaram as cartas: embaralha tudo de novo
        livres = pool;
      }
      this.deck = shuffle(livres);
    }
    const c = this.deck.pop();
    if (c) this.usadas.add(c.id);
    return c;
  }

  start(from) {
    if (from.id !== this.host) return 'Só o host começa a partida.';
    if (this.playing) return null;
    if (this.connected.length < MIN_PLAYERS) return `Precisa de pelo menos ${MIN_PLAYERS} pessoas.`;
    if (this.pool().length < OPCOES) return 'Poucas cartas com esses filtros. Libere mais tipos.';
    for (const p of this.players) p.lixo = 0;
    this.deck = [];
    this.round = 0;
    this.match += 1;
    this.prenda = null;
    this.resultado = null;
    // primeiro juiz é o host; startRound avança a partir do anterior
    const i = this.players.findIndex((p) => p.id === this.host);
    this.judgeId = this.players[(i - 1 + this.players.length) % this.players.length].id;
    this.startRound();
    return null;
  }

  startRound() {
    this.round += 1;
    this.judgeId = this.nextJudge()?.id ?? null;
    this.opcoes = [];
    for (let k = 0; k < OPCOES; k++) {
      const c = this.draw();
      if (c && !this.opcoes.some((o) => o.id === c.id)) this.opcoes.push(c);
    }
    this.carta = null;
    this.marcados = [];
    this.resultado = null;
    this.phase = 'escolha';
    this.setDeadline(null);
    this.emit();
  }

  backToLobby(from) {
    if (from.id !== this.host || this.phase !== 'ended') return;
    this.phase = 'lobby';
    for (const p of this.players) p.lixo = 0;
    this.emit();
  }

  setDeadline(ms, fn) {
    clearTimeout(this.timer);
    this.timer = null;
    this.deadline = ms ? Date.now() + ms : null;
    if (ms) this.timer = setTimeout(fn, ms);
  }

  // ---- jogadas ---------------------------------------------------------
  handle(p, m) {
    const juiz = p.id === this.judgeId;
    switch (m.t) {
      case 'choose': {
        if (this.phase !== 'escolha' || !juiz) return null;
        const c = this.opcoes.find((o) => o.id === Number(m.id));
        if (!c) return null;
        // as que não foram escolhidas voltam pro baralho
        for (const o of this.opcoes) if (o !== c) this.usadas.delete(o.id);
        this.deck.unshift(...this.opcoes.filter((o) => o !== c));
        this.carta = c;
        this.opcoes = [];
        this.notice = null;
        this.phase = 'carta';
        return this.emit();
      }
      case 'redraw': {
        if (this.phase !== 'escolha' || !juiz) return null;
        this.opcoes = [];
        for (let k = 0; k < OPCOES; k++) {
          const c = this.draw();
          if (c && !this.opcoes.some((o) => o.id === c.id)) this.opcoes.push(c);
        }
        return this.emit();
      }
      case 'point': {
        if (this.phase !== 'carta' || !juiz) return null;
        this.phase = 'contagem';
        this.setDeadline(CONTAGEM_MS, () => {
          this.phase = 'marcar';
          this.setDeadline(null);
          this.emit();
        });
        return this.emit();
      }
      case 'mark': {
        if (this.phase !== 'marcar' || !juiz) return null;
        const ids = Array.isArray(m.ids) ? m.ids.map(String) : [];
        this.marcados = [...new Set(ids)].filter((id) => this.byId(id));
        return this.emit();
      }
      case 'confirm': {
        if (this.phase !== 'marcar' || !juiz) return null;
        const v = valor(this.carta);
        for (const id of this.marcados) {
          const q = this.byId(id);
          if (q) q.lixo += v;
        }
        this.resultado = { ids: [...this.marcados], valor: v };
        const perdeu = this.players.some((q) => q.lixo >= this.settings.meta);
        if (perdeu) {
          this.phase = 'ended';
          this.prenda = PRENDAS[randomInt(PRENDAS.length)];
        } else {
          this.phase = 'resultado';
        }
        return this.emit();
      }
      case 'next': {
        // quem começa a próxima é o próximo juiz (ou o host, se ele sumiu)
        if (this.phase !== 'resultado') return null;
        const prox = this.nextJudge();
        if (p.id !== prox?.id && !(p.id === this.host && !prox?.connected)) return null; // clique atrasado: ignora
        this.startRound();
        return null;
      }
      case 'skip': {
        // juiz travado ou caiu: o host (ou o próprio juiz) passa a vez
        if (!['escolha', 'carta', 'marcar'].includes(this.phase)) return null;
        if (!juiz && p.id !== this.host) return null;
        this.notice = `${this.judge?.name ?? 'O juiz'} passou a vez.`;
        this.startRound();
        return null;
      }
      case 'prenda': {
        if (this.phase !== 'ended') return null;
        const outras = PRENDAS.filter((x) => x !== this.prenda);
        this.prenda = outras[randomInt(outras.length)];
        return this.emit();
      }
    }
    return null;
  }

  touch() {
    this.lastActive = Date.now();
  }
  emit() {
    this.touch();
    this.onChange?.(this);
    return null;
  }

  view(p) {
    const juiz = p.id === this.judgeId;
    const mostrarCarta = ['carta', 'contagem', 'marcar', 'resultado', 'ended'].includes(this.phase);
    const prox = this.phase === 'resultado' ? this.nextJudge() : null;
    return {
      game: 'amigo-lixo',
      code: this.code,
      phase: this.phase,
      round: this.round,
      match: this.match,
      settings: this.settings,
      deadline: this.deadline,
      serverNow: Date.now(),
      me: { id: p.id, isHost: p.id === this.host, isJudge: juiz },
      players: this.players.map((q) => ({
        id: q.id,
        name: q.name,
        lixo: q.lixo,
        connected: q.connected,
        isHost: q.id === this.host,
      })),
      judge: this.judgeId,
      nextJudge: prox?.id ?? null,
      opcoes: juiz && this.phase === 'escolha' ? this.opcoes : null,
      carta: mostrarCarta ? this.carta : null,
      marcados: this.marcados,
      resultado: this.resultado,
      prenda: this.phase === 'ended' ? this.prenda : null,
      notice: this.notice,
      cartas: this.pool().length,
    };
  }
}
