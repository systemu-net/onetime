// The section headings of the public pages (home, about): a small violet
// label, a big title and a lead paragraph.
import type { ReactNode } from "react";

export function Eyebrow({ children }: { children: ReactNode }) {
  return (
    <div className="font-mono text-[11px] uppercase tracking-[0.1em] text-violetBrand dark:text-violetBrand-2">{children}</div>
  );
}

export default function SectionHead({ eyebrow, title, lead }: { eyebrow: string; title: string; lead: string }) {
  return (
    <div className="max-w-3xl">
      <Eyebrow>{eyebrow}</Eyebrow>
      <h2 className="mt-3 font-display text-[34px] font-bold leading-[1.08] tracking-[-0.03em] sm:text-[44px]">{title}</h2>
      <p className="mt-4 text-[16.5px] leading-relaxed text-ink-2 dark:text-zinc-300">{lead}</p>
    </div>
  );
}
