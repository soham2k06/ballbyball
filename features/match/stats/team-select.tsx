import { abbreviateEntity, cn } from "@/lib/utils";

interface TeamSelectProps {
  /** Selected option id. */
  value: string;
  // eslint-disable-next-line no-unused-vars
  onChange: (id: string) => void;
  options: { id: string; name: string }[];
  className?: string;
  /** Fill the available width, splitting it evenly. */
  stretch?: boolean;
}

/** Segmented switch between the two innings (or any short list of options). */
function TeamSelect({ value, onChange, options, className, stretch }: TeamSelectProps) {
  // Abbreviate all or none, so the two sides look alike.
  const short = !stretch && options.some((o) => o.name.length > 12);
  return (
    <div
      role="tablist"
      // A tap with a little finger movement shouldn't start dragging the drawer.
      data-base-ui-swipe-ignore=""
      className={cn("inline-flex shrink-0 rounded-lg bg-muted p-1", stretch && "flex w-full", className)}
    >
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          role="tab"
          aria-selected={value === o.id}
          title={o.name}
          onClick={() => onChange(o.id)}
          className={cn(
            "truncate rounded-md px-3 py-1 text-sm font-medium text-muted-foreground transition-colors",
            stretch ? "flex-1" : "max-w-32",
            value === o.id && "bg-background text-foreground shadow-sm",
          )}
        >
          {short ? abbreviateEntity(o.name) : o.name}
        </button>
      ))}
    </div>
  );
}

export default TeamSelect;
