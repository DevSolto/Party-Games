import type { ButtonHTMLAttributes, CSSProperties } from 'react';
import { vibrate } from '../util';

type Variant = 'blood' | 'bone' | 'acid' | 'ghost';

const styles: Record<Variant, { cls: string; edge: string }> = {
  blood: { cls: 'bg-blood text-bone', edge: '#7e1217' },
  bone: { cls: 'bg-bone text-ink', edge: '#8e8a7e' },
  acid: { cls: 'bg-acid text-ink', edge: '#1d7a3c' },
  ghost: { cls: 'bg-transparent text-bone border border-slab-edge', edge: '#000' },
};

export function Button({
  variant = 'blood',
  className = '',
  onClick,
  style,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  const s = styles[variant];
  return (
    <button
      {...rest}
      onClick={(e) => {
        vibrate(10);
        onClick?.(e);
      }}
      style={{ ...style, boxShadow: variant === 'ghost' ? undefined : `0 5px 0 ${s.edge}`, ['--btn-edge' as string]: s.edge } as CSSProperties}
      className={`btn-press rounded-[10px] px-5 py-3.5 font-display text-[16px] tracking-wide disabled:opacity-40 ${s.cls} ${className}`}
    />
  );
}
