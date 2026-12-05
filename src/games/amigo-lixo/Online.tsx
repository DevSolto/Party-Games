import { useEffect, useState, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { useLixo, type Lixo } from './net';
import type { PlayerView, View } from './tipos-online';
import type { Carta } from './types';
import { IDADES, METAS, TAGS, valor } from './types';
import { Button } from './Button';
import { Card } from './Card';
import { Contagem, Logo, Rotulo, Segmento } from './Local';
import { vibrate } from './store';
import { BOT_NAME, useBotLixo } from './bot';

const NAME_KEY = 'sn_name'; // mesmo nome do Sem Noção e do Golpe

export default function Online({ onSair }: { onSair: () => void }) {
  const game = useLixo();
  useBotLixo(game);
  const { view } = game;

  let tela: ReactNode;
  let key: string;
  if (!view) {
    key = game.resuming ? 'loading' : 'home';
    tela = BOT_NAME ? (
      <div className="flex flex-1 items-center justify-center font-display text-[20px] text-mute">{BOT_NAME} entrando na sala…</div>
    ) : game.resuming ? (
      <div className="flex flex-1 items-center justify-center font-display text-[20px] text-mute">Voltando pra sala…</div>
    ) : (
      <Entrar game={game} onSair={onSair} />
    );
  } else if (view.phase === 'lobby') {
    key = 'lobby';
    tela = <Lobby game={game} view={view} />;
  } else if (view.phase === 'ended') {
    key = 'fim-' + view.match;
    tela = <Fim game={game} view={view} />;
  } else {
    key = 'rodada';
    tela = <Rodada game={game} view={view} />;
  }

  return (
    <div className="relative mx-auto flex min-h-full max-w-[480px] flex-col px-5 pt-[max(env(safe-area-inset-top),20px)] pb-[max(env(safe-area-inset-bottom),20px)]">
      <AnimatePresence mode="wait">
        <motion.div
          key={key}
          className="flex flex-1 flex-col"
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -24 }}
          transition={{ duration: 0.2 }}
        >
          {tela}
        </motion.div>
      </AnimatePresence>

      <AnimatePresence>
        {game.error && (
          <motion.div
            key={game.error}
            initial={{ y: -80 }}
            animate={{ y: 0 }}
            exit={{ y: -80 }}
            className="fixed inset-x-3 top-[max(0.75rem,env(safe-area-inset-top))] z-40 mx-auto max-w-[460px] rounded-[10px] bg-rot px-4 py-3 text-[14px] font-bold text-bone"
          >
            {game.error}
          </motion.div>
        )}
      </AnimatePresence>

      {view && game.conn !== 'open' && (
        <div className="fixed inset-x-0 bottom-0 z-40 bg-rot/90 py-1.5 text-center text-[12px] font-bold">Reconectando…</div>
      )}
    </div>
  );
}

// ---- entrar / criar sala ------------------------------------------------
function Entrar({ game, onSair }: { game: Lixo; onSair: () => void }) {
  const params = new URLSearchParams(location.search);
  const [nome, setNome] = useState(() => localStorage.getItem(NAME_KEY) || '');
  const [code, setCode] = useState(() => (params.get('l') || '').toUpperCase().slice(0, 4));
  const [dica, setDica] = useState<string | null>(null);
  const pronto = game.conn === 'open';
  const ok = () => {
    if (!nome.trim()) {
      setDica('Coloca teu nome primeiro.');
      return false;
    }
    localStorage.setItem(NAME_KEY, nome.trim());
    return true;
  };
  const input =
    'rounded-[10px] border border-slab-edge bg-slab px-4 py-3.5 text-bone outline-none placeholder:text-mute focus:border-slime';

  return (
    <main className="flex flex-1 flex-col">
      <button onClick={onSair} className="mb-4 self-start text-[14px] font-bold text-mute">
        ← Voltar
      </button>
      <Logo />
      <p className="mt-3 text-[15px] text-mute">Cada um no seu celular. A roda aponta de verdade e o juiz da rodada dá o lixo.</p>

      <div className="mt-auto flex flex-col gap-4 pt-8">
        <label className="flex flex-col gap-1.5">
          <Rotulo>SEU NOME</Rotulo>
          <input
            value={nome}
            maxLength={16}
            onChange={(e) => {
              setNome(e.target.value);
              setDica(null);
            }}
            placeholder="Seu nome"
            className={`${input} text-[17px] font-bold`}
          />
        </label>
        <Button disabled={!pronto} onClick={() => ok() && game.create(nome.trim())}>
          Criar sala
        </Button>
        <div className="flex items-center gap-3 text-[12px] font-bold tracking-widest text-mute">
          <div className="h-px flex-1 bg-slab-edge" /> OU <div className="h-px flex-1 bg-slab-edge" />
        </div>
        <div className="flex gap-3">
          <input
            value={code}
            onChange={(e) => {
              setCode(e.target.value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4));
              setDica(null);
            }}
            placeholder="CÓDIGO"
            autoCapitalize="characters"
            className={`${input} w-0 flex-1 text-center font-display text-[22px] tracking-[0.3em] placeholder:text-[16px] placeholder:tracking-widest`}
          />
          <Button
            variant="bone"
            disabled={!pronto}
            onClick={() => {
              if (!ok()) return;
              if (code.length !== 4) return setDica('O código tem 4 letras.');
              game.join(code, nome.trim());
            }}
          >
            Entrar
          </Button>
        </div>
        {dica && <p className="text-[13px] font-bold text-rot">{dica}</p>}
        {!pronto && (
          <p className="text-center text-[12px] text-mute">Acordando o servidor… na primeira vez do dia pode levar até 1 minuto.</p>
        )}
      </div>
    </main>
  );
}

// ---- lobby ---------------------------------------------------------------
function Lobby({ game, view }: { game: Lixo; view: View }) {
  const [copiado, setCopiado] = useState(false);
  const host = view.me.isHost;
  const s = view.settings;
  const conectados = view.players.filter((p) => p.connected).length;
  const link = `${location.origin}/?l=${view.code}#amigo-lixo`;

  const convidar = async () => {
    vibrate(10);
    if (navigator.share) {
      try {
        await navigator.share({ title: 'Amigo Lixo', text: `Entra na sala ${view.code}`, url: link });
        return;
      } catch {
        /* cancelado */
      }
    }
    try {
      await navigator.clipboard.writeText(link);
    } catch {
      /* sem clipboard */
    }
    setCopiado(true);
    setTimeout(() => setCopiado(false), 1500);
  };

  return (
    <main className="flex flex-1 flex-col">
      <div className="flex items-start justify-between">
        <div>
          <Rotulo>SALA</Rotulo>
          <motion.p
            className="font-display text-[56px] leading-none tracking-[0.12em]"
            initial={{ scale: 1.6, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
          >
            {view.code}
          </motion.p>
        </div>
        <button onClick={convidar} className="mt-2 rounded-[10px] border border-slab-edge px-3 py-2 text-[13px] font-bold">
          {copiado ? 'Link copiado' : 'Convidar'}
        </button>
      </div>

      <section className="mt-6">
        <Rotulo>{`QUEM ESTÁ NA RODA (${view.players.length})`}</Rotulo>
        <div className="flex flex-wrap gap-2">
          <AnimatePresence initial={false}>
            {view.players.map((p) => (
              <motion.span
                key={p.id}
                layout
                initial={{ scale: 0.6, opacity: 0 }}
                animate={{ scale: 1, opacity: p.connected ? 1 : 0.4 }}
                exit={{ scale: 0.6, opacity: 0 }}
                className={`rounded-full border px-3.5 py-1.5 text-[14px] font-bold ${
                  p.id === view.me.id ? 'border-slime text-slime' : 'border-slab-edge'
                }`}
              >
                {p.name}
                {p.isHost && <span className="ml-1.5 text-[10px] tracking-wider text-mute">HOST</span>}
              </motion.span>
            ))}
          </AnimatePresence>
        </div>
        <p className="mt-2 text-[13px] text-mute">O juiz muda a cada rodada, na ordem de quem entrou. Dá pra entrar com o jogo rolando.</p>
      </section>

      <section className="mt-6">
        <Rotulo>QUE TIPO DE CARTA</Rotulo>
        <div className="flex flex-wrap gap-2">
          {TAGS.map((t) => {
            const on = s.tags.includes(t.id);
            return (
              <button
                key={t.id}
                disabled={!host}
                onClick={() => {
                  const tags = on ? s.tags.filter((x) => x !== t.id) : [...s.tags, t.id];
                  if (tags.length) game.settings({ ...s, tags });
                }}
                aria-pressed={on}
                className={`rounded-full border px-4 py-2 text-[14px] font-bold transition-colors ${
                  on ? 'border-slime bg-slime text-ink' : 'border-slab-edge text-mute'
                }`}
              >
                {t.label}
              </button>
            );
          })}
        </div>
      </section>

      <section className={`mt-6 grid grid-cols-1 gap-5 ${host ? '' : 'pointer-events-none opacity-70'}`}>
        <div>
          <Rotulo>IDADE DA RODA</Rotulo>
          <Segmento opcoes={IDADES.map((i) => ({ id: i.id, label: i.label }))} valor={s.idade} onChange={(idade) => game.settings({ ...s, idade })} />
        </div>
        <div>
          <Rotulo>PERDE QUEM CHEGAR EM</Rotulo>
          <Segmento opcoes={METAS.map((m) => ({ id: m, label: `${m} 🗑` }))} valor={s.meta} onChange={(meta) => game.settings({ ...s, meta })} />
        </div>
      </section>
      <p className="mt-3 text-[13px] text-mute">{view.cartas} cartas com esses filtros.</p>

      <div className="mt-auto flex flex-col gap-3 pt-8">
        {host ? (
          <>
            <Button disabled={conectados < 3} onClick={game.start}>
              Começar
            </Button>
            {conectados < 3 && <p className="text-center text-[13px] text-mute">Precisa de pelo menos 3 pessoas. Faltam {3 - conectados}.</p>}
          </>
        ) : (
          <p className="text-center text-[14px] font-bold text-mute">Esperando o host começar…</p>
        )}
        <button onClick={game.leave} className="py-2 text-[13px] font-bold text-mute">
          Sair da sala
        </button>
      </div>
    </main>
  );
}

// ---- rodada --------------------------------------------------------------
function Placar({ view }: { view: View }) {
  const max = Math.max(0, ...view.players.map((p) => p.lixo));
  const meta = view.settings.meta;
  return (
    <div className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none]">
      {view.players.map((p) => {
        const lider = max > 0 && p.lixo === max;
        const perto = p.lixo >= meta - 2 && p.lixo > 0;
        const juiz = p.id === view.judge;
        return (
          <div
            key={p.id}
            className={`flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1 text-[13px] font-bold ${
              lider ? 'border-slime bg-slime text-ink' : juiz ? 'border-bone text-bone' : 'border-slab-edge text-bone'
            } ${p.connected ? '' : 'opacity-40'}`}
          >
            {juiz && <span aria-label="juiz">⚖️</span>}
            {p.name}
            <span className={lider ? '' : perto ? 'text-rot' : 'text-mute'}>{p.lixo}</span>
          </div>
        );
      })}
    </div>
  );
}

function MiniCarta({ c, onClick, i = 0 }: { c: Carta; onClick?: () => void; i?: number }) {
  const maos = c.tipo === 'maos';
  const v = valor(c);
  return (
    <motion.button
      onClick={onClick}
      disabled={!onClick}
      className="btn-press w-full rounded-[8px] bg-bone p-4 text-left text-ink shadow-[0_5px_0_#8e8b7e]"
      initial={{ x: 40, opacity: 0, rotate: 2 }}
      animate={{ x: 0, opacity: 1, rotate: 0 }}
      transition={{ delay: i * 0.08, type: 'spring', stiffness: 260, damping: 24 }}
    >
      <div className="flex items-center justify-between">
        <span className={`rounded-full px-2 py-0.5 text-[9px] font-bold tracking-[0.18em] ${maos ? 'bg-rot text-bone' : 'bg-ink text-slime'}`}>
          {maos ? 'MÃOS PRO ALTO' : 'APONTA'}
        </span>
        <span className="font-display text-[12px]">{'🗑'.repeat(v)} +{v}</span>
      </div>
      <p className="mt-2 font-display text-[17px] leading-[1.12] tracking-[-0.01em]">{c.texto}</p>
    </motion.button>
  );
}

function Espera({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center text-center">
      <motion.p
        className="font-display text-[26px] leading-[1.05]"
        animate={{ opacity: [0.55, 1, 0.55] }}
        transition={{ duration: 1.6, repeat: Infinity }}
      >
        {children}
      </motion.p>
    </div>
  );
}

function Rodada({ game, view }: { game: Lixo; view: View }) {
  const juiz = view.players.find((p) => p.id === view.judge);
  const souJuiz = view.me.isJudge;
  const nomeJuiz = juiz?.name ?? 'O juiz';
  const juizCaiu = !!juiz && !juiz.connected;
  const podePular = ['escolha', 'carta', 'marcar'].includes(view.phase) && (souJuiz || view.me.isHost);
  const c = view.carta;

  // vibra quando vira a sua vez de juiz
  useEffect(() => {
    if (souJuiz && view.phase === 'escolha') vibrate([40, 60, 40]);
  }, [souJuiz, view.phase, view.round]);

  return (
    <main className="flex flex-1 flex-col">
      <div className="flex items-center justify-between pb-3">
        <span className="text-[12px] font-bold text-mute">
          RODADA {view.round} · SALA {view.code}
        </span>
        <span className="text-[12px] font-bold text-mute">meta {view.settings.meta} 🗑</span>
      </div>
      <Placar view={view} />

      <div className="mt-4 rounded-[10px] border border-slab-edge bg-slab px-4 py-2.5 text-[14px] font-bold">
        {souJuiz ? (
          <span>
            ⚖️ <span className="text-slime">Você é o juiz</span> desta rodada.
          </span>
        ) : (
          <span>
            ⚖️ Juiz: <span className="text-slime">{nomeJuiz}</span>
            {juizCaiu && <span className="text-rot"> (caiu)</span>}
          </span>
        )}
      </div>
      {view.notice && <p className="mt-2 text-[13px] text-mute">{view.notice}</p>}

      {view.phase === 'escolha' &&
        (souJuiz && view.opcoes ? (
          <section className="flex flex-1 flex-col pt-5">
            <p className="font-display text-[24px] leading-[1.05]">Escolha a carta da rodada</p>
            <p className="mt-1 text-[14px] text-mute">Mira em alguém. Ninguém vê as outras.</p>
            <div className="mt-4 flex flex-col gap-3">
              {view.opcoes.map((o, i) => (
                <MiniCarta key={o.id} c={o} i={i} onClick={() => game.choose(o.id)} />
              ))}
            </div>
            <Button variant="ghost" className="mt-4" onClick={game.redraw}>
              Trocar as 3 cartas
            </Button>
          </section>
        ) : (
          <Espera>{nomeJuiz} está escolhendo a carta… 👀</Espera>
        ))}

      {(view.phase === 'carta' || view.phase === 'contagem') && c && (
        <section className="flex flex-1 flex-col">
          <motion.div
            key={c.id}
            className="flex flex-1 items-center py-4"
            initial={{ y: 60, opacity: 0, rotate: -3 }}
            animate={{ y: 0, opacity: 1, rotate: 0 }}
            transition={{ type: 'spring', stiffness: 260, damping: 24 }}
          >
            <Card c={c} />
          </motion.div>
          {souJuiz ? (
            <div className="flex flex-col gap-2 pt-2">
              <p className="text-center text-[13px] text-mute">Lê em voz alta e solta a contagem pra todo mundo.</p>
              <Button onClick={game.point}>{c.tipo === 'maos' ? '3, 2, 1… mãos pro alto!' : '3, 2, 1… apontem!'}</Button>
            </div>
          ) : (
            <p className="pt-2 text-center text-[15px] font-bold text-mute">
              {nomeJuiz} vai ler. {c.tipo === 'maos' ? 'Prepara a mão.' : 'Prepara o dedo.'}
            </p>
          )}
        </section>
      )}

      {view.phase === 'marcar' && c && <Marcar game={game} view={view} c={c} nomeJuiz={nomeJuiz} />}

      {view.phase === 'resultado' && <Resultado game={game} view={view} />}

      {podePular && (
        <button onClick={game.skip} className="mt-3 self-center py-1 text-[12px] font-bold text-mute underline underline-offset-4">
          {souJuiz ? 'Passar a vez de juiz' : juizCaiu ? `${nomeJuiz} caiu. Pular juiz` : 'Pular juiz (host)'}
        </button>
      )}

      <AnimatePresence>
        {view.phase === 'contagem' && c && <Contagem key={'c' + view.round} maos={c.tipo === 'maos'} onFim={() => {}} />}
      </AnimatePresence>
    </main>
  );
}

function Marcar({ game, view, c, nomeJuiz }: { game: Lixo; view: View; c: Carta; nomeJuiz: string }) {
  const souJuiz = view.me.isJudge;
  const maos = c.tipo === 'maos';
  const v = valor(c);
  const [marcados, setMarcados] = useState<string[]>(view.marcados);
  const lista = souJuiz ? marcados : view.marcados;
  const toggle = (id: string) => {
    vibrate(8);
    const novo = marcados.includes(id) ? marcados.filter((x) => x !== id) : [...marcados, id];
    setMarcados(novo);
    game.mark(novo);
  };
  const nomes = view.players.filter((p) => lista.includes(p.id)).map((p) => p.name);

  return (
    <motion.section className="flex flex-1 flex-col pt-5" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
      <p className="font-display text-[26px] leading-[1.05]">
        {souJuiz ? (maos ? 'Quem levantou a mão?' : 'Quem levou mais dedo?') : `${nomeJuiz} está decidindo…`}
      </p>
      <p className="mt-2 text-[14px] text-mute">
        {souJuiz
          ? `${maos ? 'Marque todo mundo que levantou.' : 'Deu empate? Marque todos.'} Cada um leva +${v} 🗑`
          : 'Pode protestar à vontade. Quem marca é o juiz.'}
      </p>
      <p className="mt-3 line-clamp-3 text-[13px] text-bone/70 italic">“{c.texto}”</p>

      <div className="mt-5 grid grid-cols-2 gap-2.5">
        {view.players.map((p) => {
          const on = lista.includes(p.id);
          return (
            <motion.button
              key={p.id}
              layout
              onClick={() => souJuiz && toggle(p.id)}
              disabled={!souJuiz}
              aria-pressed={on}
              animate={on && !souJuiz ? { scale: [1, 1.06, 1] } : { scale: 1 }}
              className={`btn-press flex min-h-[64px] items-center justify-between rounded-[10px] border-2 px-4 text-left font-display text-[17px] ${
                on ? 'border-slime bg-slime text-ink shadow-[0_4px_0_#5f7a12]' : 'border-slab-edge bg-slab text-bone'
              }`}
            >
              <span className="truncate">
                {p.name}
                {p.id === view.me.id && !souJuiz && <span className="text-[12px]"> (você)</span>}
              </span>
              <span className={`text-[13px] ${on ? 'text-ink' : 'text-mute'}`}>{on ? `+${v}` : p.lixo}</span>
            </motion.button>
          );
        })}
      </div>

      {souJuiz && (
        <div className="mt-auto flex flex-col gap-3 pt-6">
          <Button onClick={game.confirm} disabled={!marcados.length}>
            {marcados.length ? `Dar lixo pra ${marcados.length === 1 ? nomes[0] : `${marcados.length} pessoas`}` : 'Marque alguém'}
          </Button>
          <Button variant="ghost" onClick={game.confirm} disabled={!!marcados.length}>
            {maos ? 'Ninguém levantou' : 'Anular rodada'}
          </Button>
        </div>
      )}
    </motion.section>
  );
}

function Resultado({ game, view }: { game: Lixo; view: View }) {
  const r = view.resultado;
  const lixos: PlayerView[] = view.players.filter((p) => r?.ids.includes(p.id));
  const prox = view.players.find((p) => p.id === view.nextJudge);
  const souProx = view.nextJudge === view.me.id;
  const hostAssume = view.me.isHost && !!prox && !prox.connected;
  const levei = lixos.some((p) => p.id === view.me.id);

  useEffect(() => {
    if (levei) vibrate([30, 40, 30]);
  }, [levei]);

  return (
    <section className="flex flex-1 flex-col pt-6">
      <p className="text-[12px] font-bold tracking-[0.25em] text-mute">{lixos.length ? 'LEVOU LIXO' : 'RESULTADO'}</p>
      <motion.h2
        className="mt-3 font-display text-[44px] leading-[0.95] tracking-[-0.03em] break-words"
        initial={{ scale: 2.2, opacity: 0, rotate: -6 }}
        animate={{ scale: 1, opacity: 1, rotate: -2 }}
        transition={{ type: 'spring', stiffness: 220, damping: 16 }}
      >
        {lixos.length ? (
          <span className="rounded-[8px] bg-slime px-2 text-ink [box-decoration-break:clone] [-webkit-box-decoration-break:clone]">
            {lixos.map((p) => p.name).join(', ')} +{r?.valor} 🗑
          </span>
        ) : (
          'Ninguém levou lixo'
        )}
      </motion.h2>
      {view.carta && <p className="mt-4 line-clamp-3 text-[13px] text-bone/70 italic">“{view.carta.texto}”</p>}

      <div className="mt-6 rounded-[12px] border border-slab-edge bg-slab p-4">
        <p className="font-display text-[20px]">Resenha liberada 🗣️</p>
        <p className="mt-1 text-[14px] text-mute">
          {levei ? 'Se defende aí. ' : ''}Sem pressa: a próxima rodada só começa quando {souProx ? 'você' : prox?.name ?? 'o próximo juiz'} quiser.
        </p>
      </div>

      <div className="mt-auto flex flex-col gap-3 pt-8">
        {souProx || hostAssume ? (
          <Button onClick={game.next}>{souProx ? 'Começar a próxima (você é o juiz)' : `${prox?.name} caiu. Começar mesmo assim`}</Button>
        ) : (
          <p className="text-center text-[14px] font-bold text-mute">⚖️ Próximo juiz: {prox?.name ?? '…'}</p>
        )}
      </div>
    </section>
  );
}

// ---- fim ---------------------------------------------------------------
function Fim({ game, view }: { game: Lixo; view: View }) {
  const ranking = [...view.players].sort((a, b) => b.lixo - a.lixo);
  const top = ranking[0]?.lixo ?? 0;
  const lixos = ranking.filter((j) => j.lixo === top && top > 0);
  useEffect(() => vibrate([80, 60, 80, 60, 200]), []);
  return (
    <main className="flex flex-1 flex-col pt-6">
      <p className="text-[12px] font-bold tracking-[0.25em] text-mute">{lixos.length > 1 ? 'OS AMIGOS LIXO DA NOITE' : 'O AMIGO LIXO DA NOITE'}</p>
      <motion.h1
        className="mt-3 font-display text-[54px] leading-[0.92] tracking-[-0.03em] break-words"
        initial={{ scale: 2.4, opacity: 0, rotate: -6 }}
        animate={{ scale: 1, opacity: 1, rotate: -2 }}
        transition={{ type: 'spring', stiffness: 220, damping: 16 }}
      >
        <span className="rounded-[8px] bg-slime px-2 text-ink [box-decoration-break:clone] [-webkit-box-decoration-break:clone]">
          {lixos.length ? lixos.map((j) => j.name).join(' e ') : 'Ninguém'}
        </span>
      </motion.h1>
      {top > 0 && <p className="mt-4 text-[15px] text-mute">com {top} de lixo acumulado. Parabéns, eu acho.</p>}

      {view.prenda && (
        <section className="mt-6 rounded-[12px] border border-slab-edge bg-slab p-4">
          <p className="text-[11px] font-bold tracking-[0.2em] text-rot">PRENDA</p>
          <p className="mt-2 text-[17px] leading-snug font-bold">{view.prenda}</p>
          <button onClick={game.prenda} className="mt-3 text-[13px] font-bold text-slime underline underline-offset-4">
            Sortear outra
          </button>
        </section>
      )}

      <ol className="mt-6 flex flex-col gap-1.5">
        {ranking.map((j, i) => (
          <li key={j.id} className="flex items-center justify-between border-b border-slab-edge py-2 text-[16px]">
            <span>
              <span className="mr-3 inline-block w-5 text-mute">{i + 1}</span>
              <span className="font-bold">{j.name}</span>
            </span>
            <span className="font-display">{j.lixo} 🗑</span>
          </li>
        ))}
      </ol>

      <div className="mt-auto flex flex-col gap-3 pt-8">
        {view.me.isHost ? (
          <>
            <Button onClick={game.start}>Revanche</Button>
            <Button variant="ghost" onClick={game.lobby}>
              Voltar pra sala
            </Button>
          </>
        ) : (
          <p className="text-center text-[14px] font-bold text-mute">Esperando o host: revanche ou voltar pra sala.</p>
        )}
        <button onClick={game.leave} className="py-2 text-[13px] font-bold text-mute">
          Sair da sala
        </button>
      </div>
    </main>
  );
}
