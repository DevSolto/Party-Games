import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import type { Game } from '../net';
import type { GameView, Settings } from '../types';
import { Button } from '../components/Button';
import { copy, vibrate } from '../util';

function Stepper({
  label,
  value,
  step,
  min,
  max,
  suffix = '',
  onChange,
  disabled,
}: {
  label: string;
  value: number;
  step: number;
  min: number;
  max: number;
  suffix?: string;
  onChange: (v: number) => void;
  disabled: boolean;
}) {
  const btn = 'h-9 w-9 rounded-[8px] bg-slab-edge font-display text-[18px] disabled:opacity-30';
  return (
    <div className="flex items-center justify-between py-2">
      <span className="text-[14px] font-bold">{label}</span>
      <div className="flex items-center gap-3">
        {!disabled && (
          <button className={btn} disabled={value <= min} onClick={() => onChange(Math.max(min, value - step))}>
            −
          </button>
        )}
        <span className="w-12 text-center font-display text-[17px]">
          {value}
          {suffix}
        </span>
        {!disabled && (
          <button className={btn} disabled={value >= max} onClick={() => onChange(Math.min(max, value + step))}>
            +
          </button>
        )}
      </div>
    </div>
  );
}

export function Lobby({ game, view, onColinha }: { game: Game; view: GameView; onColinha: () => void }) {
  const [copied, setCopied] = useState(false);
  const isHost = view.me.isHost;
  const s = view.settings;
  const enough = view.players.filter((p) => p.connected).length >= 2;
  const link = `${location.origin}/?g=${view.code}#golpe`;
  const set = (patch: Partial<Settings>) => game.settings({ ...s, ...patch });

  const share = async () => {
    vibrate(10);
    if (navigator.share) {
      try {
        await navigator.share({ title: 'Golpe de Estado', text: `Entra na sala ${view.code}`, url: link });
        return;
      } catch {
        /* cancelado */
      }
    }
    await copy(link);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className="flex h-full flex-col px-5 pb-6 pt-[max(1.5rem,env(safe-area-inset-top))]">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-[12px] font-bold tracking-widest text-mute">SALA</p>
          <motion.p
            className="font-display text-[56px] leading-none tracking-[0.12em]"
            initial={{ scale: 1.6, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
          >
            {view.code}
          </motion.p>
        </div>
        <button onClick={share} className="mt-2 rounded-[10px] border border-slab-edge px-3 py-2 text-[13px] font-bold">
          {copied ? 'Link copiado' : 'Convidar'}
        </button>
      </div>

      <p className="mt-6 text-[12px] font-bold tracking-widest text-mute">JOGADORES ({view.players.length}/10)</p>
      <div className="mt-2 flex flex-col gap-2">
        <AnimatePresence initial={false}>
          {view.players.map((p, i) => (
            <motion.div
              key={p.id}
              layout
              initial={{ x: -40, opacity: 0 }}
              animate={{ x: 0, opacity: p.connected ? 1 : 0.4 }}
              exit={{ x: 60, opacity: 0 }}
              className="flex items-center gap-3 rounded-[10px] border border-slab-edge bg-slab px-3 py-2.5"
            >
              <span
                className={`flex h-8 w-8 items-center justify-center rounded-[8px] font-display text-[15px] ${
                  i % 3 === 0 ? 'bg-blood text-bone' : i % 3 === 1 ? 'bg-bone text-ink' : 'bg-acid text-ink'
                }`}
              >
                {p.name[0]?.toUpperCase()}
              </span>
              <span className="flex-1 truncate text-[16px] font-bold">
                {p.name}
                {p.id === view.me.id && <span className="text-mute"> (você)</span>}
              </span>
              {p.isHost && <span className="text-[11px] font-black tracking-wider text-acid">HOST</span>}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      <div className="mt-6 rounded-[12px] border border-slab-edge bg-slab px-4 py-2">
        <Stepper label="Tempo pra reagir" value={s.reactSecs} step={1} min={5} max={30} suffix="s" disabled={!isHost} onChange={(v) => set({ reactSecs: v })} />
        <Stepper label="Tempo pra decidir" value={s.decideSecs} step={5} min={20} max={120} suffix="s" disabled={!isHost} onChange={(v) => set({ decideSecs: v })} />
      </div>
      <button onClick={onColinha} className="mt-3 self-start text-[13px] font-bold text-acid underline underline-offset-4">
        Como joga? Ver a colinha
      </button>

      <div className="mt-auto flex flex-col gap-3 pt-6">
        {isHost ? (
          <>
            <Button disabled={!enough} onClick={game.start}>
              Dar o golpe
            </Button>
            {!enough && <p className="text-center text-[13px] text-mute">Precisa de pelo menos 2 pessoas.</p>}
          </>
        ) : (
          <p className="text-center text-[14px] font-bold text-mute">Esperando o host começar…</p>
        )}
        <button onClick={game.leave} className="py-2 text-[13px] font-bold text-mute">
          Sair da sala
        </button>
      </div>
    </div>
  );
}
