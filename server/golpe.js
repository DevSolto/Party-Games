// Golpe de Estado: blefe e dedução social. Servidor autoritativo: só ele conhece as cartas ocultas.
import { randomBytes, randomInt } from 'node:crypto';

export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 10;
const LOG_SIZE = 40;

export const ROLES = {
  presidente: 'o Presidente',
  coronel: 'o Coronel',
  deputado: 'o Deputado',
  espiao: 'o Espião',
  juiz: 'o Juiz',
};

// claim: personagem que o jogador diz ter. blockers: quem pode vetar. anyoneBlocks: qualquer um (não só o alvo).
export const ACTIONS = {
  salario: { cost: 0, claim: null, blockers: null, target: false, label: 'Salário' },
  emenda: { cost: 0, claim: null, blockers: ['presidente'], anyoneBlocks: true, target: false, label: 'Emenda' },
  golpe: { cost: 7, claim: null, blockers: null, target: true, label: 'Golpe de Estado' },
  decreto: { cost: 0, claim: 'presidente', blockers: null, target: false, label: 'Decreto' },
  tanques: { cost: 3, claim: 'coronel', blockers: ['juiz'], target: true, label: 'Tanques na Rua' },
  tomaladaca: { cost: 0, claim: 'deputado', blockers: ['deputado', 'espiao'], target: true, label: 'Toma lá, dá cá' },
  infiltracao: { cost: 0, claim: 'espiao', blockers: null, target: false, label: 'Infiltração' },
};

export const DEFAULT_SETTINGS = { reactSecs: 12, decideSecs: 45 };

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

export class GolpeRoom {
  constructor(code, onChange) {
    this.game = 'golpe';
    this.code = code;
    this.onChange = onChange;
    this.players = [];
    this.host = null;
    this.phase = 'lobby'; // lobby | playing | ended
    this.settings = { ...DEFAULT_SETTINGS };
    this.deck = [];
    this.turnIdx = 0;
    this.step = null;
    this.log = [];
    this.shown = null;
    this.winnerId = null;
    this.deadline = null;
    this.timer = null;
    this.match = 0;
    this.lastActive = Date.now();
  }

  // ---- jogadores -------------------------------------------------------
  addPlayer(name) {
    const p = {
      id: randomBytes(3).toString('hex'),
      token: randomBytes(12).toString('hex'),
      name: String(name).trim().slice(0, 16) || 'Jogador',
      coins: 0,
      cards: [],
      left: false,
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
  get connected() {
    return this.players.filter((p) => p.connected);
  }
  alive(p) {
    return !!p && !p.left && p.cards.some((c) => !c.dead);
  }
  get alivePlayers() {
    return this.players.filter((p) => this.alive(p));
  }
  get actor() {
    return this.players[this.turnIdx];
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
    if (this.phase === 'playing' && this.alive(p)) {
      // no meio da partida: vira cassado, a mesa segue
      p.left = true;
      p.connected = false;
      p.cards.forEach((c) => (c.dead = true));
      this.addLog(`${p.name} saiu da mesa e foi cassado.`);
      if (this.host === p.id) this.host = this.connected[0]?.id ?? null;
      this.onLeft(p);
      return;
    }
    if (this.phase === 'playing') {
      p.left = true;
      p.connected = false;
    } else {
      this.players.splice(idx, 1);
      if (idx < this.turnIdx) this.turnIdx -= 1;
    }
    if (this.host === p.id) this.host = this.connected[0]?.id ?? this.players[0]?.id ?? null;
    this.emit();
  }

  onLeft(p) {
    if (this.checkWin()) return;
    const s = this.step;
    if (!s) return this.emit();
    if (s.actor === p.id) return this.nextTurn();
    if (s.kind === 'lose' && s.pid === p.id) return s.after();
    if (s.kind === 'prove' && s.pid === p.id) return s.onFalse();
    if (s.kind === 'blockChallenge' && s.blocker === p.id) {
      // veto de quem saiu não vale
      this.step = { ...s, kind: 'respond', canChallenge: false, canBlock: false, passed: new Set() };
      return this.resolveAction(this.step);
    }
    if (s.kind === 'respond' || s.kind === 'blockChallenge') return this.checkPassed();
    this.emit();
  }

  // ---- configuração e início ------------------------------------------
  configure(from, s = {}) {
    if (this.phase !== 'lobby' || from.id !== this.host) return;
    this.settings = {
      reactSecs: clamp(s.reactSecs, 5, 30, this.settings.reactSecs),
      decideSecs: clamp(s.decideSecs, 20, 120, this.settings.decideSecs),
    };
    this.emit();
  }

  start(from) {
    if (from.id !== this.host) return 'Só o host inicia a partida.';
    if (this.phase === 'playing') return null;
    // quem saiu numa partida anterior sai de vez
    this.players = this.players.filter((p) => !p.left);
    const n = this.players.length;
    if (n < MIN_PLAYERS) return `Precisa de pelo menos ${MIN_PLAYERS} jogadores.`;
    if (n > MAX_PLAYERS) return `No máximo ${MAX_PLAYERS} jogadores.`;
    const copies = n <= 6 ? 3 : n <= 8 ? 4 : 5;
    this.deck = shuffle(Object.keys(ROLES).flatMap((r) => Array(copies).fill(r)));
    for (const p of this.players) {
      p.cards = [this.draw(), this.draw()].map((role) => ({ role, dead: false }));
      p.coins = 2;
    }
    this.turnIdx = randomInt(n);
    if (n === 2) this.actor.coins = 1; // quem começa no mano a mano leva 1 a menos
    this.log = [];
    this.shown = null;
    this.winnerId = null;
    this.match += 1;
    this.phase = 'playing';
    this.addLog(`Começou! ${this.actor.name} abre a sessão.`);
    this.beginTurn();
    return null;
  }

  backToLobby(from) {
    if (from.id !== this.host || this.phase !== 'ended') return;
    this.players = this.players.filter((p) => !p.left);
    this.phase = 'lobby';
    this.step = null;
    this.setDeadline(null);
    this.emit();
  }

  draw() {
    return this.deck.pop();
  }
  returnToDeck(role) {
    this.deck.push(role);
    this.deck = shuffle(this.deck);
  }

  // ---- turno -----------------------------------------------------------
  beginTurn() {
    const actor = this.actor;
    const step = { kind: 'action', actor: actor.id };
    this.step = step;
    this.setDeadline(this.settings.decideSecs, () => {
      if (this.step !== step) return;
      // dormiu no ponto: golpe obrigatório ou salário
      if (actor.coins >= 10) {
        const t = this.alivePlayers.find((q) => q !== actor);
        this.act(actor, 'golpe', t?.id);
      } else this.act(actor, 'salario');
    });
    this.emit();
  }

  nextTurn() {
    if (this.checkWin()) return;
    for (let i = 0; i < this.players.length; i++) {
      this.turnIdx = (this.turnIdx + 1) % this.players.length;
      if (this.alive(this.actor)) break;
    }
    this.beginTurn();
  }

  checkWin() {
    if (this.phase !== 'playing') return true;
    const alive = this.alivePlayers;
    if (alive.length > 1) return false;
    this.phase = 'ended';
    this.winnerId = alive[0]?.id ?? null;
    this.step = null;
    this.setDeadline(null);
    if (alive[0]) this.addLog(`${alive[0].name} tomou o poder!`);
    this.emit();
    return true;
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

  // ---- mensagens do jogo ----------------------------------------------
  handle(p, m) {
    if (this.phase !== 'playing') return 'Fora de hora.';
    switch (m.t) {
      case 'act':
        return this.act(p, String(m.action), m.target);
      case 'challenge':
        return this.challenge(p);
      case 'block':
        return this.block(p, String(m.role));
      case 'pass':
        return this.pass(p);
      case 'reveal':
        return this.reveal(p, Number(m.index));
      case 'prove':
        return this.prove(p, Number(m.index), !!m.truth);
      case 'keep':
        return this.keep(p, m.indices);
    }
    return null;
  }

  act(p, action, targetId) {
    const s = this.step;
    if (s?.kind !== 'action' || s.actor !== p.id) return 'Não é sua vez.';
    const def = ACTIONS[action];
    if (!def) return 'Ação inválida.';
    if (p.coins >= 10 && action !== 'golpe') return 'Com 10 ou mais de verba, o golpe é obrigatório.';
    if (p.coins < def.cost) return `Precisa de ${def.cost} de verba.`;
    let t = null;
    if (def.target) {
      t = this.byId(targetId);
      if (!t || t === p || !this.alive(t)) return 'Escolha um alvo válido.';
    }
    p.coins -= def.cost;
    const alvo = t ? ` em ${t.name}` : '';

    if (action === 'salario') {
      p.coins += 1;
      this.addLog(`${p.name} pegou o salário (+1).`);
      this.nextTurn();
      return null;
    }
    if (action === 'golpe') {
      this.addLog(`${p.name} deu um Golpe de Estado${alvo}!`);
      this.loseInfluence(t, () => this.nextTurn());
      return null;
    }
    this.addLog(
      def.claim
        ? `${p.name} diz ser ${ROLES[def.claim]} e quer ${def.label}${alvo}.`
        : `${p.name} pediu uma ${def.label} (+2).`,
    );
    this.openRespond({
      kind: 'respond',
      action,
      actor: p.id,
      target: t?.id ?? null,
      canChallenge: !!def.claim,
      canBlock: !!def.blockers,
      passed: new Set(),
    });
    return null;
  }

  openRespond(step) {
    this.step = step;
    this.setDeadline(this.settings.reactSecs, () => {
      if (this.step !== step) return;
      if (step.kind === 'respond') this.resolveAction(step);
      else this.blockStands(step);
    });
    this.emit();
  }

  /** Quem pode reagir na janela atual. */
  responders(s = this.step) {
    if (s?.kind === 'respond') {
      if (!s.canChallenge) {
        // só veto: emenda (qualquer um) ou alvo
        if (!s.canBlock) return [];
        if (ACTIONS[s.action].anyoneBlocks) return this.alivePlayers.filter((q) => q.id !== s.actor);
        const t = this.byId(s.target);
        return this.alive(t) ? [t] : [];
      }
      return this.alivePlayers.filter((q) => q.id !== s.actor);
    }
    if (s?.kind === 'blockChallenge') return this.alivePlayers.filter((q) => q.id !== s.blocker);
    return [];
  }

  canBlockNow(p, s = this.step) {
    if (s?.kind !== 'respond' || !s.canBlock || p.id === s.actor || !this.alive(p)) return false;
    return ACTIONS[s.action].anyoneBlocks || s.target === p.id;
  }

  pass(p) {
    const s = this.step;
    if (!(s?.kind === 'respond' || s?.kind === 'blockChallenge')) return null;
    if (!this.responders().includes(p)) return null;
    s.passed.add(p.id);
    this.checkPassed();
    return null;
  }

  checkPassed() {
    const s = this.step;
    if (!(s?.kind === 'respond' || s?.kind === 'blockChallenge')) return;
    const pending = this.responders(s).filter((q) => !s.passed.has(q.id) && !q.left);
    if (pending.length) return this.emit();
    if (s.kind === 'respond') this.resolveAction(s);
    else this.blockStands(s);
  }

  challenge(p) {
    const s = this.step;
    if (s?.kind === 'respond') {
      if (!s.canChallenge) return 'Essa ação não dá pra contestar.';
      if (p.id === s.actor || !this.alive(p)) return 'Você não pode contestar.';
      const actor = this.byId(s.actor);
      const def = ACTIONS[s.action];
      this.resolveChallenge(
        actor,
        def.claim,
        p,
        () => {
          // era verdade: ainda pode haver veto
          const t = this.byId(s.target);
          if (s.canBlock && (def.anyoneBlocks || this.alive(t)) && this.alive(actor)) {
            this.openRespond({ ...s, canChallenge: false, passed: new Set() });
          } else this.resolveAction(s);
        },
        () => {
          actor.coins += def.cost; // contestação vencida devolve o custo
          this.nextTurn();
        },
      );
      return null;
    }
    if (s?.kind === 'blockChallenge') {
      if (p.id === s.blocker || !this.alive(p)) return 'Você não pode contestar.';
      const blocker = this.byId(s.blocker);
      this.resolveChallenge(
        blocker,
        s.blockRole,
        p,
        () => {
          this.addLog(`O veto de ${blocker.name} se manteve.`);
          this.nextTurn();
        },
        () => this.resolveAction(s),
      );
      return null;
    }
    return 'Fora de hora.';
  }

  /** onTrue: o personagem era verdade (quem contestou perdeu). onFalse: era blefe. */
  resolveChallenge(claimant, role, challenger, onTrue, onFalse) {
    // Contestado escolhe a carta, mostra o celular pra mesa e desliza:
    // direita = "falei a verdade", esquerda = "blefei".
    this.addLog(`${challenger.name} gritou FAKE NEWS pra ${claimant.name}!`);
    const step = {
      kind: 'prove',
      actor: this.step?.actor ?? null,
      pid: claimant.id,
      challenger: challenger.id,
      role,
      onTrue,
      onFalse,
    };
    this.step = step;
    this.setDeadline(this.settings.decideSecs, () => {
      if (this.step !== step) return;
      const idx = claimant.cards.findIndex((c) => !c.dead && c.role === role);
      this.prove(claimant, idx >= 0 ? idx : claimant.cards.findIndex((c) => !c.dead), idx >= 0);
    });
    this.emit();
  }

  prove(p, index, truth) {
    const s = this.step;
    if (s?.kind !== 'prove' || s.pid !== p.id) return 'Fora de hora.';
    const card = p.cards[index];
    if (!card || card.dead) return 'Escolha uma das suas cartas.';
    const challenger = this.byId(s.challenger);
    this.setDeadline(null);
    if (truth && card.role === s.role) {
      this.shown = { pid: p.id, role: card.role, truth: true, n: (this.shown?.n ?? 0) + 1 };
      this.addLog(`${p.name} mostrou ${ROLES[s.role]}: era verdade! ${challenger?.name ?? 'Quem contestou'} perde um apoio.`);
      this.returnToDeck(card.role);
      p.cards[index] = { role: this.draw(), dead: false };
      this.loseInfluence(challenger, s.onTrue);
    } else {
      this.shown = { pid: p.id, role: card.role, truth: false, n: (this.shown?.n ?? 0) + 1 };
      this.addLog(
        truth
          ? `${p.name} mostrou ${ROLES[card.role]}, não ${ROLES[s.role]}. Blefe pego!`
          : `${p.name} admitiu o blefe.`,
      );
      this.loseInfluence(p, s.onFalse);
    }
    return null;
  }

  block(p, role) {
    const s = this.step;
    if (!this.canBlockNow(p, s)) return 'Você não pode vetar isso.';
    if (!ACTIONS[s.action].blockers.includes(role)) return 'Esse personagem não veta essa ação.';
    this.addLog(`${p.name} vetou dizendo ser ${ROLES[role]}.`);
    this.openRespond({ ...s, kind: 'blockChallenge', blocker: p.id, blockRole: role, passed: new Set() });
    return null;
  }

  blockStands(s) {
    this.addLog(`Ação vetada.`);
    this.nextTurn();
  }

  resolveAction(s) {
    this.setDeadline(null);
    const actor = this.byId(s.actor);
    const t = this.byId(s.target);
    if (!this.alive(actor)) return this.nextTurn();
    switch (s.action) {
      case 'emenda':
        actor.coins += 2;
        this.addLog(`${actor.name} levou a emenda (+2).`);
        return this.nextTurn();
      case 'decreto':
        actor.coins += 3;
        this.addLog(`${actor.name} assinou um decreto (+3).`);
        return this.nextTurn();
      case 'tomaladaca': {
        const n = Math.min(2, t?.coins ?? 0);
        if (t) t.coins -= n;
        actor.coins += n;
        this.addLog(`${actor.name} tirou ${n} de ${t?.name ?? '?'}.`);
        return this.nextTurn();
      }
      case 'tanques':
        if (!this.alive(t)) return this.nextTurn();
        this.addLog(`Tanques na rua! ${t.name} perde um apoio.`);
        return this.loseInfluence(t, () => this.nextTurn());
      case 'infiltracao': {
        const own = actor.cards.filter((c) => !c.dead).map((c) => c.role);
        const drawn = [this.draw(), this.draw()].filter(Boolean);
        const step = { kind: 'exchange', actor: actor.id, options: [...own, ...drawn], keep: own.length };
        this.step = step;
        this.setDeadline(this.settings.decideSecs, () => {
          if (this.step === step) this.keep(actor, own.map((_, i) => i));
        });
        return this.emit();
      }
    }
    this.nextTurn();
  }

  keep(p, indices) {
    const s = this.step;
    if (s?.kind !== 'exchange' || s.actor !== p.id) return 'Fora de hora.';
    if (!Array.isArray(indices) || indices.length !== s.keep) return `Escolha ${s.keep} carta(s).`;
    const set = new Set(indices.map(Number));
    if (set.size !== s.keep || [...set].some((i) => !Number.isInteger(i) || i < 0 || i >= s.options.length))
      return 'Escolha inválida.';
    const kept = [...set].map((i) => s.options[i]);
    s.options.forEach((r, i) => !set.has(i) && this.deck.push(r));
    this.deck = shuffle(this.deck);
    let k = 0;
    p.cards = p.cards.map((c) => (c.dead ? c : { role: kept[k++], dead: false }));
    this.addLog(`${p.name} infiltrou-se nos bastidores.`);
    this.nextTurn();
    return null;
  }

  // ---- perder apoio ---------------------------------------------------
  loseInfluence(p, then) {
    const after = () => {
      if (this.checkWin()) return;
      then();
    };
    if (!this.alive(p)) return after();
    const live = p.cards.map((c, i) => (c.dead ? -1 : i)).filter((i) => i >= 0);
    if (live.length === 1) {
      this.kill(p, live[0]);
      return after();
    }
    const step = { kind: 'lose', pid: p.id, actor: this.step?.actor ?? null, after };
    this.step = step;
    this.setDeadline(this.settings.decideSecs, () => {
      if (this.step === step) this.reveal(p, live[0]);
    });
    this.emit();
  }

  reveal(p, index) {
    const s = this.step;
    if (s?.kind !== 'lose' || s.pid !== p.id) return 'Fora de hora.';
    const c = p.cards[index];
    if (!c || c.dead) return 'Carta inválida.';
    this.kill(p, index);
    s.after();
    return null;
  }

  kill(p, index) {
    p.cards[index].dead = true;
    const out = !this.alive(p);
    this.addLog(`${p.name} perdeu ${ROLES[p.cards[index].role]}${out ? ' e foi CASSADO.' : '.'}`);
  }

  // ---- views ----------------------------------------------------------
  addLog(text) {
    this.log.push({ id: (this.log.at(-1)?.id ?? 0) + 1, text });
    if (this.log.length > LOG_SIZE) this.log.shift();
  }
  touch() {
    this.lastActive = Date.now();
  }
  emit() {
    this.touch();
    this.onChange?.(this);
  }

  view(p) {
    const s = this.step;
    let step = null;
    if (s) {
      step = {
        kind: s.kind,
        actor: s.actor ?? null,
        action: s.action ?? null,
        target: s.target ?? null,
        blocker: s.blocker ?? null,
        blockRole: s.blockRole ?? null,
        canChallenge: !!s.canChallenge,
        canBlock: !!s.canBlock,
        passed: s.passed ? [...s.passed] : [],
        pid: s.pid ?? null,
        challenger: s.challenger ?? null,
        role: s.role ?? null,
        responders: this.responders(s).map((q) => q.id),
        options: s.kind === 'exchange' && s.actor === p.id ? s.options : null,
        keep: s.kind === 'exchange' ? s.keep : null,
      };
    }
    return {
      game: 'golpe',
      code: this.code,
      phase: this.phase,
      match: this.match,
      settings: this.settings,
      deadline: this.deadline,
      serverNow: Date.now(),
      me: {
        id: p.id,
        isHost: p.id === this.host,
        coins: p.coins,
        cards: p.cards,
        canBlock: !!s && this.canBlockNow(p, s),
      },
      players: this.players.map((q) => ({
        id: q.id,
        name: q.name,
        coins: q.coins,
        connected: q.connected,
        isHost: q.id === this.host,
        alive: this.phase === 'lobby' || this.alive(q),
        left: q.left,
        cards: q.cards.map((c) => ({ role: c.dead || this.phase === 'ended' || q === p ? c.role : null, dead: c.dead })),
      })),
      turn: this.phase === 'playing' ? this.actor?.id ?? null : null,
      step,
      log: this.log.slice(-12),
      deckSize: this.deck.length,
      winnerId: this.winnerId,
      shown: this.shown ?? null,
    };
  }
}
