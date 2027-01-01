import { cn } from "@/lib/utils";

import { Initials } from "./list-page";

const COLORS = ["#2563eb", "#7c3aed", "#db2777", "#c2410c", "#047857", "#0e7490", "#4f46e5", "#a16207"];

/** Same colour for a name everywhere, and the same one as in the apps. */
function colorOf(name: string) {
  let hash = 0;
  for (const c of name) hash = (hash * 31 + c.codePointAt(0)!) & 0xffff;
  return COLORS[hash % COLORS.length];
}

/** Initials on the player's own colour. */
function PlayerAvatar({ name, className }: { name: string; className?: string }) {
  return (
    <span aria-hidden className="inline-flex shrink-0 rounded-full" style={{ backgroundColor: colorOf(name) }}>
      <Initials name={name} className={cn("bg-transparent text-white", className)} />
    </span>
  );
}

export default PlayerAvatar;
