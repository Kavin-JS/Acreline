import { ReactNode } from "react";
import { Icon } from "./icons";

export function Faq({ items }: { items: [string, ReactNode][] }) {
  return (
    <div className="divide-y divide-slate/15 overflow-hidden rounded-md border border-slate/15 bg-white">
      {items.map(([q, a]) => (
        <details key={q} className="group px-4 py-1 sm:px-6">
          <summary className="flex min-h-[52px] cursor-pointer list-none items-center justify-between gap-4 font-semibold text-ink [&::-webkit-details-marker]:hidden">
            {q}<Icon name="chevron" size={20} className="shrink-0 transition-transform duration-200 group-open:rotate-180" />
          </summary>
          <div className="pb-4 pr-6 text-sm leading-relaxed">{a}</div>
        </details>
      ))}
    </div>
  );
}
