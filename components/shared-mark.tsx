import { Eye, PenLine } from "lucide-react";

import { useCanEdit } from "@/lib/hooks/use-can-edit";
import { useUserRef } from "@/lib/hooks/use-user-ref";
import { cn } from "@/lib/utils";

/** On someone else's profile: an eye when it's read only, a pen when you score for them. Nothing on your own pages. */
function SharedMark({ className }: { className?: string }) {
  const userRef = useUserRef();
  const { isCollaborator } = useCanEdit();
  if (!userRef) return null;

  const Icon = isCollaborator ? PenLine : Eye;
  const label = isCollaborator ? "Scoring on a shared profile" : "Read only";
  return (
    <span
      role="img"
      aria-label={label}
      title={label}
      className={cn(
        "flex size-8 shrink-0 items-center justify-center rounded-full border bg-muted/40 text-foreground",
        className,
      )}
    >
      <Icon aria-hidden className="size-4" />
    </span>
  );
}

export default SharedMark;
