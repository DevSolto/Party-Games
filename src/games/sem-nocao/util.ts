export const BLANK = '_____';

export function vibrate(ms: number | number[] = 12) {
  try {
    navigator.vibrate?.(ms);
  } catch {
    /* sem suporte */
  }
}

export function reducedMotion() {
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
}

export const stripDot = (s: string) => s.replace(/\.$/, '');

/** Monta partes da frase: texto fixo e preenchimentos. */
export function fillParts(text: string, fills: string[] = []) {
  const chunks = text.split(BLANK);
  const parts: { kind: 'text' | 'blank' | 'fill' | 'tail'; value: string }[] = [];
  chunks.forEach((chunk, i) => {
    if (chunk) parts.push({ kind: 'text', value: chunk });
    if (i < chunks.length - 1) {
      const f = fills[i];
      parts.push(f ? { kind: 'fill', value: stripDot(f) } : { kind: 'blank', value: BLANK });
    }
  });
  if (chunks.length === 1 && fills.length) {
    // frase sem lacuna (pergunta): resposta vem depois
    parts.push({ kind: 'tail', value: fills.join(' + ') });
  }
  return parts;
}

export function copy(text: string) {
  if (navigator.clipboard?.writeText) return navigator.clipboard.writeText(text);
  const ta = document.createElement('textarea');
  ta.value = text;
  document.body.appendChild(ta);
  ta.select();
  document.execCommand('copy');
  ta.remove();
  return Promise.resolve();
}
