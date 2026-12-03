import { useEffect } from 'react';
import { motion } from 'motion/react';
import type { Game } from '../net';
import type { GameView } from '../types';
import { Button } from '../components/Button';
import { BlackCard } from '../components/Cards';
import { vibrate } from '../util';

export function End({ game, view }: { game: Game; view: GameView }) {
  const ranking = [...view.players].sort((a, b) => b.score - a.score);
  const champ = view.players.find((p) => p.id === view.winnerId) ?? ranking[0];
  const last = view.subs.find((s) => s.winner);

  useEffect(() => {
    vibrate([40, 60, 40, 60, 120]);
  }, []);

  return (
    <div className="flex h-full flex-col px-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-[max(2rem,env(safe-area-inset-top))]">
      <p className="text-[12px] font-bold tracking-widest text-mute">FIM DE JOGO</p>
      <motion.h1
        className="font-display text-[46px] leading-[0.95] tracking-[-0.03em]"
        initial={{ scale: 2.5, opacity: 0, rotate: -6 }}
        animate={{ scale: 1, opacity: 1, rotate: 0 }}
        transition={{ duration: 0.3, ease: [0.3, 0, 0.2, 1] }}
      >
        <span className="text-blood">{champ?.name}</span>
        <br />é o mais sem noção.
      </motion.h1>

      {view.black && last && (
        <motion.div className="mt-5" initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.35 }}>
          <BlackCard text={view.black.texto} fills={last.cards} footer={<span>jogada da vitória</span>} />
        </motion.div>
      )}

      <div className="mt-6 flex flex-col gap-2">
        {ranking.map((p, i) => (
          <motion.div
            key={p.id}
            initial={{ x: -30, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            transition={{ delay: 0.5 + i * 0.08 }}
            className={`flex items-center gap-3 rounded-[10px] border px-3 py-2.5 ${
              i === 0 ? 'border-acid bg-acid/10' : 'border-slab-edge bg-slab'
            }`}
          >
            <span className="w-6 font-display text-[16px] text-mute">{i + 1}</span>
            <span className="flex-1 truncate text-[16px] font-bold">{p.name}</span>
            <span className="font-display text-[18px]">{p.score}</span>
          </motion.div>
        ))}
      </div>

      <div className="mt-auto flex flex-col gap-3 pt-6">
        {view.me.isHost ? (
          <>
            <Button onClick={game.start}>Mais uma</Button>
            <Button variant="ghost" onClick={game.lobby}>
              Voltar pro lobby
            </Button>
          </>
        ) : (
          <p className="text-center text-[14px] font-bold text-mute">Esperando o host decidir…</p>
        )}
        <button onClick={game.leave} className="py-2 text-[13px] font-bold text-mute">
          Sair da sala
        </button>
      </div>
    </div>
  );
}
