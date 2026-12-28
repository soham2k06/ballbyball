import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

/** A titled card, the building block of the match page. */
function SectionCard({
  title,
  aside,
  children,
  className,
}: {
  title: ReactNode;
  /** Right side of the header, e.g. a score. */
  aside?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={cn(
        "min-w-0 overflow-hidden rounded-xl border bg-card",
        className,
      )}
    >
      <header className="flex min-h-11 items-center justify-between gap-3 border-b bg-muted/40 px-3 py-1.5">
        <h2 className="min-w-0 truncate text-sm font-semibold">{title}</h2>
        {aside && <div className="shrink-0 text-sm tabular-nums">{aside}</div>}
      </header>
      {children}
    </section>
  );
}

export default SectionCard;
