import { useState } from 'react';
import { motion } from 'motion/react';
import type { Game } from '../net';
import { Button } from '../components/Button';

const NAME_KEY = 'sn_name'; // mesmo nome do Sem Noção

export function Home({ game, onSair }: { game: Game; onSair: () => void }) {
  const params = new URLSearchParams(location.search);
  const [name, setName] = useState(() => localStorage.getItem(NAME_KEY) || '');
  const [code, setCode] = useState(() => (params.get('g') || '').toUpperCase().slice(0, 4));
  const [hint, setHint] = useState<string | null>(null);

  const ready = game.conn === 'open';
  const check = () => {
    if (!name.trim()) {
      setHint('Coloca teu nome primeiro.');
      return false;
    }
    localStorage.setItem(NAME_KEY, name.trim());
    return true;
  };

  return (
    <div className="flex h-full flex-col px-6 pb-8 pt-[max(1rem,env(safe-area-inset-top))]">
      <button onClick={onSair} className="mb-4 self-start text-[14px] font-bold text-mute">
        ← Jogos
      </button>
      <motion.h1
        className="font-display text-[52px] leading-[0.9] tracking-[-0.035em]"
        initial={{ y: -30, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
      >
        Golpe
        <br />
        <span className="text-blood">de Estado</span>
      </motion.h1>
      <p className="mt-3 text-[14px] text-mute">Blefe, fake news e conchavo. Cada um no seu celular, 2 a 10 pessoas.</p>

      <div className="mt-auto flex flex-col gap-4">
        <label className="flex flex-col gap-1.5">
          <span className="text-[12px] font-bold tracking-wider text-mute">SEU NOME</span>
          <input
            value={name}
            maxLength={16}
            onChange={(e) => {
              setName(e.target.value);
              setHint(null);
            }}
            placeholder="Deputado Fulano"
            className="rounded-[10px] border border-slab-edge bg-slab px-4 py-3.5 text-[17px] font-bold text-bone outline-none placeholder:text-[#555] focus:border-bone"
          />
        </label>

        <Button disabled={!ready} onClick={() => check() && game.create(name.trim())}>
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
              setHint(null);
            }}
            placeholder="CÓDIGO"
            inputMode="text"
            autoCapitalize="characters"
            className="w-0 flex-1 rounded-[10px] border border-slab-edge bg-slab px-4 py-3.5 text-center font-display text-[22px] tracking-[0.3em] text-bone outline-none placeholder:text-[16px] placeholder:tracking-widest placeholder:text-[#555] focus:border-bone"
          />
          <Button
            variant="bone"
            disabled={!ready}
            onClick={() => {
              if (!check()) return;
              if (code.length !== 4) return setHint('O código tem 4 letras.');
              game.join(code, name.trim());
            }}
          >
            Entrar
          </Button>
        </div>
        {hint && <p className="text-[13px] font-bold text-blood">{hint}</p>}
        {!ready && (
          <p className="text-center text-[12px] text-mute">
            Acordando o servidor… na primeira vez do dia pode levar até 1 minuto.
          </p>
        )}
      </div>
    </div>
  );
}
