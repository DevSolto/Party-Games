import { useState, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { useGame } from './net';
import { Home } from './screens/Home';
import { Lobby } from './screens/Lobby';
import { Mesa } from './screens/Mesa';
import { End } from './screens/End';
import { Colinha } from './components/Colinha';
import { BOT_NAME, useBot } from './bot';

export default function App({ onSair }: { onSair: () => void }) {
  const game = useGame();
  useBot(game);
  const { view } = game;
  const [colinha, setColinha] = useState(false);
  const abrirColinha = () => setColinha(true);

  let screen: ReactNode;
  let key: string;
  if (!view) {
    key = game.resuming ? 'loading' : 'home';
    screen = BOT_NAME ? (
      <div className="flex h-full items-center justify-center font-display text-[20px] text-mute">{BOT_NAME} entrando na sala…</div>
    ) : game.resuming ? (
      <div className="flex h-full items-center justify-center font-display text-[20px] text-mute">Voltando pra sessão…</div>
    ) : (
      <Home game={game} onSair={onSair} />
    );
  } else if (view.phase === 'lobby') {
    key = 'lobby';
    screen = <Lobby game={game} view={view} onColinha={abrirColinha} />;
  } else if (view.phase === 'ended') {
    key = 'end';
    screen = <End game={game} view={view} />;
  } else {
    key = 'mesa-' + view.match;
    screen = <Mesa game={game} view={view} onColinha={abrirColinha} />;
  }

  return (
    <div className="relative mx-auto h-dvh max-w-md overflow-hidden">
      <AnimatePresence mode="wait">
        <motion.div
          key={key}
          className="h-full"
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -24 }}
          transition={{ duration: 0.2 }}
        >
          {screen}
        </motion.div>
      </AnimatePresence>

      <AnimatePresence>{colinha && <Colinha onClose={() => setColinha(false)} />}</AnimatePresence>

      <AnimatePresence>
        {game.error && (
          <motion.div
            key={game.error}
            initial={{ y: -80 }}
            animate={{ y: 0 }}
            exit={{ y: -80 }}
            className="absolute inset-x-3 top-[max(0.75rem,env(safe-area-inset-top))] z-40 rounded-[10px] bg-blood px-4 py-3 text-[14px] font-bold text-bone shadow-[0_5px_0_#7e1217]"
          >
            {game.error}
          </motion.div>
        )}
      </AnimatePresence>

      {view && game.conn !== 'open' && (
        <div className="absolute inset-x-0 bottom-0 z-40 bg-blood/90 py-1.5 text-center text-[12px] font-bold">Reconectando…</div>
      )}
    </div>
  );
}
