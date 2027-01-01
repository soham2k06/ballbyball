import { cn } from "@/lib/utils";

/** One of a few round buttons, where the one that's on is filled in. */
export function Choice({ on, className, ...props }: React.ComponentProps<"button"> & { on: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      className={cn(
        "h-10 rounded-full border px-4 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        on ? "border-primary bg-primary text-primary-foreground" : "hover:bg-muted",
        className,
      )}
      {...props}
    />
  );
}
