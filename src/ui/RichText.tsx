import { Fragment } from 'react';

const CLASS: Record<string, string> = {
  c: 'chip-tag',
  m: 'mult-tag',
  x: 'xmult-tag',
  $: 'money-tag',
  k: 'kw-tag',
};

/** Renders rules text with inline markup like "[m:+4 Mult]" or "[$:$1]". */
export function RichText({ text }: { text: string }) {
  const parts = text.split(/(\[[cmx$k]:[^\]]+\])/g);
  return (
    <>
      {parts.map((part, i) => {
        const m = /^\[([cmx$k]):([^\]]+)\]$/.exec(part);
        if (!m) return <Fragment key={i}>{part}</Fragment>;
        return (
          <span key={i} className={CLASS[m[1]]}>
            {m[2]}
          </span>
        );
      })}
    </>
  );
}
