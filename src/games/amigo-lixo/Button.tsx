import type { ButtonHTMLAttributes, CSSProperties } from 'react';
import { vibrate } from './store';

type Variant = 'slime' | 'bone' | 'ghost';

const styles: Record<Variant, { cls: string; edge: string }> = {
  slime: { cls: 'bg-slime text-ink', edge: '#5f7a12' },
  bone: { cls: 'bg-bone text-ink', edge: '#8e8b7e' },
  ghost: { cls: 'bg-transparent text-bone border border-slab-edge', edge: '#000' },
};

export function Button({
  variant = 'slime',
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
      style={
        {
          ...style,
          boxShadow: variant === 'ghost' ? undefined : `0 5px 0 ${s.edge}`,
          ['--btn-edge' as string]: s.edge,
        } as CSSProperties
      }
      className={`btn-press rounded-[10px] px-5 py-3.5 font-display text-[16px] tracking-wide disabled:opacity-40 ${s.cls} ${className}`}
    />
  );
}
