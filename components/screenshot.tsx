import { cn } from "@/lib/utils";

/** Screens in public/screens, each saved as `<name>-light.webp` and `<name>-dark.webp`. */
export type ScreenName =
  | "desktop"
  | "match"
  | "player"
  | "players"
  | "records"
  | "rivalries"
  | "scorer"
  | "start"
  | "stats"
  | "teams"
  | "wicket";

interface ScreenshotProps {
  name: ScreenName;
  alt: string;
  className?: string;
}

/**
 * A picture of the app in the reader's theme. CSS picks the theme, so the right
 * one shows before the page hydrates; lazy loading skips the hidden one.
 */
function Screenshot({ name, alt, className }: ScreenshotProps) {
  const [width, height] = name === "desktop" ? [1800, 1240] : [780, 1600];
  return (["light", "dark"] as const).map((theme) => (
    <img
      key={theme}
      src={`/screens/${name}-${theme}.webp`}
      alt={alt}
      width={width}
      height={height}
      loading="lazy"
      decoding="async"
      draggable="false"
      className={cn(
        "h-auto w-full",
        theme === "light" ? "dark:hidden" : "hidden dark:block",
        className,
      )}
    />
  ));
}

/** A screenshot in a phone body. Size it with a width class. */
export function PhoneShot({ className, ...props }: ScreenshotProps) {
  return (
    <div
      className={cn(
        "overflow-hidden rounded-[2.25rem] border-[7px] border-slate-900 bg-background shadow-2xl shadow-slate-900/20 ring-1 ring-slate-900/10 dark:border-slate-700 dark:shadow-black/50 dark:ring-white/10",
        className,
      )}
    >
      <Screenshot {...props} />
    </div>
  );
}

/** A desktop screenshot in a browser window. */
export function BrowserShot({ className, ...props }: ScreenshotProps) {
  return (
    <div
      className={cn(
        "overflow-hidden rounded-xl border bg-background shadow-2xl shadow-slate-900/15 dark:shadow-black/50",
        className,
      )}
    >
      <div className="flex h-8 items-center gap-1.5 border-b bg-muted px-3">
        {[0, 1, 2].map((i) => (
          <span key={i} className="size-2.5 rounded-full bg-foreground/15" />
        ))}
      </div>
      <Screenshot {...props} />
    </div>
  );
}
