import { useState } from 'react';
import { motion } from 'motion/react';
import type { Game } from '../net';
import { Button } from '../components/Button';

const NAME_KEY = 'sn_name';
const AGE_KEY = 'sn_18';

export function Home({ game, onSair }: { game: Game; onSair: () => void }) {
  const params = new URLSearchParams(location.search);
  const [name, setName] = useState(() => localStorage.getItem(NAME_KEY) || '');
  const [code, setCode] = useState(() => (params.get('c') || '').toUpperCase().slice(0, 4));
  const [adult, setAdult] = useState(() => localStorage.getItem(AGE_KEY) === '1');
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

  if (!adult) {
    return (
      <div className="relative flex h-full flex-col items-center justify-center gap-6 px-8 text-center">
        <button onClick={onSair} className="absolute top-[max(1rem,env(safe-area-inset-top))] left-6 text-[14px] font-bold text-mute">
          ← Jogos
        </button>
        <h1 className="font-display text-[44px] leading-none tracking-[-0.03em]">
          Sem <span className="text-blood">Noção</span>
        </h1>
        <div className="rounded-[14px] border border-blood/50 bg-blood/10 p-5 text-[15px] leading-relaxed">
          <p className="mb-2 font-display text-[22px] text-blood">+18</p>
          Humor negro, palavrão e zero filtro. Se você se ofende fácil, esse jogo não é pra você.
        </div>
        <Button
          className="w-full"
          onClick={() => {
            localStorage.setItem(AGE_KEY, '1');
            setAdult(true);
          }}
        >
          Tenho 18+, bora
        </Button>
      </div>
    );
  }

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
        Sem
        <br />
        <span className="text-blood">Noção</span>
      </motion.h1>
      <p className="mt-3 text-[14px] text-mute">Cada um no seu celular, todo mundo na mesma mesa.</p>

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
            placeholder="Zé da Esquina"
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
