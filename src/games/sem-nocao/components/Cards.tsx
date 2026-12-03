import type { ReactNode } from 'react';
import Tilt from 'react-parallax-tilt';
import { fillParts } from '../util';

const shell = 'relative rounded-[14px] select-none';
const blackSkin = 'bg-slab text-bone border border-slab-edge shadow-[0_8px_0_#000,0_9px_0_#2a2a2a,0_18px_24px_rgba(0,0,0,.5)]';
const whiteSkin = 'bg-bone text-ink shadow-[0_7px_0_#b9b5a8,0_8px_0_#8e8a7e,0_16px_20px_rgba(0,0,0,.45)]';

interface TiltProps {
  children: ReactNode;
  disabled?: boolean;
  className?: string;
}

/** Inclinação 3D + reflexo; responde a mouse e toque. */
export function TiltWrap({ children, disabled, className }: TiltProps) {
  return (
    <Tilt
      className={className}
      tiltEnable={!disabled}
      tiltMaxAngleX={10}
      tiltMaxAngleY={12}
      perspective={700}
      glareEnable={!disabled}
      glareMaxOpacity={0.12}
      glareColor="#ffffff"
      glarePosition="all"
      glareBorderRadius="14px"
      transitionSpeed={500}
      tiltReverse
    >
      {children}
    </Tilt>
  );
}

export function Phrase({ text, fills, small }: { text: string; fills?: string[]; small?: boolean }) {
  const parts = fillParts(text, fills);
  return (
    <p className={`font-display leading-[1.22] tracking-[-0.01em] ${small ? 'text-[15px]' : 'text-[19px]'}`}>
      {parts.map((p, i) => {
        if (p.kind === 'text') return <span key={i}>{p.value}</span>;
        if (p.kind === 'blank')
          return (
            <span key={i} className="mx-0.5 inline-block w-16 translate-y-[-3px] border-b-[3px] border-blood align-baseline" />
          );
        if (p.kind === 'fill')
          return (
            <span key={i} className="text-acid underline decoration-blood decoration-[3px] underline-offset-4">
              {p.value}
            </span>
          );
        return (
          <span key={i} className="mt-2 block text-acid">
            {p.value}
          </span>
        );
      })}
    </p>
  );
}

export function BlackCard({
  text,
  fills,
  footer,
  className = '',
  tilt = true,
}: {
  text: string;
  fills?: string[];
  footer?: ReactNode;
  className?: string;
  tilt?: boolean;
}) {
  return (
    <TiltWrap disabled={!tilt} className={className}>
      <div className={`${shell} ${blackSkin} flex min-h-[180px] flex-col justify-between p-5`}>
        <Phrase text={text} fills={fills} />
        <div className="mt-4 flex items-center justify-between text-[11px] font-bold tracking-wide text-mute">
          <span>
            Sem <span className="text-blood">Noção</span>
          </span>
          {footer}
        </div>
      </div>
    </TiltWrap>
  );
}

export function WhiteCard({
  text,
  selected,
  badge,
  className = '',
  tilt = true,
}: {
  text: string;
  selected?: boolean;
  badge?: ReactNode;
  className?: string;
  tilt?: boolean;
}) {
  return (
    <TiltWrap disabled={!tilt} className={className}>
      <div
        className={`${shell} ${whiteSkin} flex h-full flex-col justify-between p-3 transition-[outline-color] ${
          selected ? 'outline-[3px] outline-offset-2 outline-acid' : 'outline-0 outline-transparent'
        }`}
      >
        <p className="font-display text-[15px] leading-[1.18]">{text}</p>
        <div className="flex items-end justify-between">
          <span className="text-[9px] font-bold text-[#6e6a60]">
            Sem <span className="text-blood">Noção</span>
          </span>
          {badge}
        </div>
      </div>
    </TiltWrap>
  );
}
