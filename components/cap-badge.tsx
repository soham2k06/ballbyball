import { Cap } from "lucide-react";

import { useCaps } from "@/contexts/caps-context";
import { cn } from "@/lib/utils";

const STYLES = {
  orange: { tone: "text-orange-500", label: "Orange cap" },
  purple: { tone: "text-purple-500 dark:text-purple-400", label: "Purple cap" },
} as const;

/** Orange / purple cap marks next to a player's name; renders nothing for everyone else. */
function CapBadge({ playerId, className }: { playerId: string | null | undefined; className?: string }) {
  const { orange, purple } = useCaps();
  if (!playerId) return null;
  const caps = [
    orange?.id === playerId && { kind: "orange" as const, detail: `most runs (${orange.runs})` },
    purple?.id === playerId && { kind: "purple" as const, detail: `most wickets (${purple.wickets})` },
  ].filter((c): c is { kind: "orange" | "purple"; detail: string } => !!c);
  if (!caps.length) return null;
  return (
    <span className={cn("inline-flex shrink-0 items-center gap-0.5 align-middle", className)}>
      {caps.map(({ kind, detail }) => (
        <span key={kind} title={`${STYLES[kind].label}: ${detail}`} aria-label={`${STYLES[kind].label}, ${detail}`} role="img">
          <Cap className={cn("size-3.5", STYLES[kind].tone)} strokeWidth={2.5} />
        </span>
      ))}
    </span>
  );
}

export default CapBadge;
