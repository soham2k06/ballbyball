import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

/** A titled card, the building block of the match page. */
function SectionCard({
  title,
  subtitle,
  aside,
  children,
  className,
}: {
  title: ReactNode;
  /** What the card shows, in small text under the title. */
  subtitle?: ReactNode;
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
        <div className="min-w-0">
          <h2 className="truncate text-sm font-semibold">{title}</h2>
          {subtitle && (
            <p className="truncate text-xs text-muted-foreground">{subtitle}</p>
          )}
        </div>
        {aside && <div className="shrink-0 text-sm tabular-nums">{aside}</div>}
      </header>
      {children}
    </section>
  );
}

export default SectionCard;
