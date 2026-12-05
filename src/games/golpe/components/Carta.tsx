import { ROLES } from '../cast';
import type { Role } from '../types';

/** Monograma tipo charge: iniciais grandes num carimbo. Sem foto de ninguém. */
function Selo({ role, size }: { role: Role; size: number }) {
  const r = ROLES[role];
  const ini = r.curto.slice(0, 2).toUpperCase();
  return (
    <div
      className="flex shrink-0 items-center justify-center rounded-full border-[3px] font-display"
      style={{ width: size, height: size, borderColor: r.texto, color: r.texto, fontSize: size * 0.38 }}
    >
      {ini}
    </div>
  );
}

export function Carta({
  role,
  dead = false,
  size = 'md',
  selected = false,
  onClick,
  detail = true,
}: {
  role: Role | null;
  dead?: boolean;
  size?: 'sm' | 'md' | 'lg';
  selected?: boolean;
  onClick?: () => void;
  detail?: boolean;
}) {
  const dims = size === 'sm' ? 'h-[52px] w-[38px] rounded-[6px]' : size === 'md' ? 'h-[132px] w-full rounded-[12px]' : 'h-[300px] w-[220px] rounded-[18px]';
  const Tag = onClick ? 'button' : 'div';

  if (!role) {
    return (
      <div
        className={`${dims} flex items-center justify-center border border-slab-edge bg-[repeating-linear-gradient(45deg,#1d1d1d_0_6px,#151515_6px_12px)]`}
      >
        {size !== 'sm' && <span className="font-display text-[13px] text-mute">GOLPE</span>}
      </div>
    );
  }
  const r = ROLES[role];
  if (size === 'sm') {
    return (
      <div
        className={`${dims} relative flex items-center justify-center font-display text-[13px] ${dead ? 'opacity-45 grayscale' : ''}`}
        style={{ background: r.cor, color: r.texto }}
        title={r.nome}
      >
        {r.curto.slice(0, 2).toUpperCase()}
        {dead && <span className="absolute inset-x-0 top-1/2 h-[3px] -rotate-45 bg-ink" />}
      </div>
    );
  }
  return (
    <Tag
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      className={`${dims} relative flex flex-col overflow-hidden p-3 text-left transition-transform ${
        selected ? '-translate-y-2 ring-4 ring-bone' : ''
      } ${dead ? 'opacity-40 grayscale' : ''}`}
      style={{ background: r.cor, color: r.texto }}
    >
      <div className="flex items-start justify-between gap-2">
        <span className={`font-display leading-[0.95] ${size === 'lg' ? 'text-[26px]' : 'text-[17px]'}`}>{r.nome}</span>
        <Selo role={role} size={size === 'lg' ? 64 : 34} />
      </div>
      {detail && (
        <div className={`mt-auto ${size === 'lg' ? 'text-[15px]' : 'text-[11.5px]'} font-bold leading-snug`}>
          {r.acao && <p>{r.acao}</p>}
          {r.veto && <p className="mt-1 opacity-85">{r.veto}</p>}
          {size === 'lg' && <p className="mt-1.5 italic opacity-70">“{r.bordao}”</p>}
        </div>
      )}
      {dead && (
        <span className="absolute inset-0 flex items-center justify-center">
          <span className="-rotate-12 rounded-[6px] border-[3px] border-ink bg-bone px-2 py-0.5 font-display text-[16px] text-ink">
            CASSADO
          </span>
        </span>
      )}
    </Tag>
  );
}
