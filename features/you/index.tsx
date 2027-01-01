import { useEffect, useState } from "react";

import { Link, useNavigate } from "@tanstack/react-router";

import { BookOpen, ChevronRight, Link2, LogOut, PenLine, Trophy, Users, Zap, type LucideIcon } from "lucide-react";
import { useTheme } from "next-themes";

import { useCollaborators } from "@/api-hooks/use-collaborators";
import { useSettings } from "@/api-hooks/use-settings";
import { track } from "@/lib/analytics";
import { signOut } from "@/lib/auth/client";
import { useAppSession } from "@/lib/auth/use-session";
import { CAP_PERIOD_TEXT } from "@/lib/cap-period";
import { useCopyShareLink } from "@/lib/hooks/use-copy-share-link";
import { useUserRef } from "@/lib/hooks/use-user-ref";
import { abbreviateEntity, cn } from "@/lib/utils";

import GoogleButton from "@/components/google-button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { segmentClass, segmentsClass } from "@/components/ui/segments";

import ScorersDialog from "@/features/collaborators/scorers-dialog";
import CapsDialog from "@/features/settings/caps-dialog";

const THEMES = [
  { value: "system", label: "System" },
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
];

const rowClass =
  "flex min-h-14 w-full items-center gap-3 px-4 text-left font-medium transition-colors hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring";

function RowBody({
  icon: Icon,
  color,
  value,
  children,
}: {
  icon: LucideIcon;
  color: string;
  /** The current choice, on the right. */
  value?: string;
  children: React.ReactNode;
}) {
  return (
    <>
      <span className={cn("flex size-8 shrink-0 items-center justify-center rounded-full text-white", color)}>
        <Icon aria-hidden className="size-4" />
      </span>
      <span className="min-w-0 flex-1 truncate">{children}</span>
      {value && <span className="shrink-0 text-sm font-normal text-muted-foreground">{value}</span>}
      <ChevronRight aria-hidden className="size-4 shrink-0 text-muted-foreground" />
    </>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="mb-2 text-sm font-semibold text-muted-foreground">{title}</h2>
      <div className="bleed surface divide-y overflow-hidden">{children}</div>
    </section>
  );
}

/** Account, sharing, appearance and help: everything that isn't cricket. */
function You() {
  const session = useAppSession();
  const userRef = useUserRef();
  const navigate = useNavigate();
  const copyLink = useCopyShareLink();
  const { data: collab } = useCollaborators();
  const { data: settings } = useSettings();
  const { theme, setTheme } = useTheme();
  const [scorersOpen, setScorersOpen] = useState(false);
  const [capsOpen, setCapsOpen] = useState(false);
  // The saved theme is only known in the browser.
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const user = session?.user;
  const search = { user: userRef ?? undefined };

  return (
    <div className="mx-auto max-w-xl space-y-6">
      <div className="bleed surface flex items-center gap-4 p-4">
        <h1 className="sr-only">You</h1>
        {user ? (
          <>
            <Avatar className="size-14">
              <AvatarImage src={user.image ?? ""} />
              <AvatarFallback>{abbreviateEntity(user.name ?? "")}</AvatarFallback>
            </Avatar>
            <div className="min-w-0">
              <p className="truncate text-lg font-bold">{user.name}</p>
              <p className="truncate text-sm text-muted-foreground">{user.email}</p>
            </div>
          </>
        ) : (
          <>
            <p className="min-w-0 flex-1 text-sm text-muted-foreground">
              Sign in to save matches, teams and everyone&apos;s stats.
            </p>
            <GoogleButton />
          </>
        )}
      </div>

      {user && (
        <Section title="Your profile">
          <button type="button" className={rowClass} onClick={() => setScorersOpen(true)}>
            <RowBody icon={Users} color="bg-blue-600">
              Scorers
            </RowBody>
          </button>
          <button type="button" className={rowClass} onClick={copyLink}>
            <RowBody icon={Link2} color="bg-slate-500">
              Copy share link
            </RowBody>
          </button>
          <button type="button" className={rowClass} onClick={() => setCapsOpen(true)}>
            <RowBody
              icon={Trophy}
              color="bg-amber-600"
              value={settings && CAP_PERIOD_TEXT[settings.capPeriod].label}
            >
              Stats period
            </RowBody>
          </button>
        </Section>
      )}

      {!!collab?.profiles.length && (
        <Section title="You score for">
          {collab.profiles.map((p) => (
            <button
              key={p.id}
              type="button"
              className={rowClass}
              onClick={() => navigate({ to: "/matches", search: { user: p.code } })}
            >
              <RowBody icon={PenLine} color="bg-violet-600">
                {p.name ?? p.code}
              </RowBody>
            </button>
          ))}
        </Section>
      )}

      <section>
        <h2 className="mb-2 text-sm font-semibold text-muted-foreground">Appearance</h2>
        <div role="group" aria-label="Appearance" className={cn(segmentsClass, "grid-cols-3")}>
          {THEMES.map(({ value, label }) => {
            const on = mounted && theme === value;
            return (
              <button
                key={value}
                type="button"
                aria-pressed={on}
                className={segmentClass(on)}
                onClick={() => {
                  setTheme(value);
                  track("theme_changed", { theme: value });
                }}
              >
                {label}
              </button>
            );
          })}
        </div>
      </section>

      <Section title="More">
        <Link to="/scorer" search={search} className={rowClass}>
          <RowBody icon={Zap} color="bg-amber-600">
            Instant scoring
          </RowBody>
        </Link>
        <Link to="/guide" search={search} className={rowClass}>
          <RowBody icon={BookOpen} color="bg-emerald-700">
            How to use BallByBall
          </RowBody>
        </Link>
      </Section>

      {user && (
        <div className="bleed surface overflow-hidden">
          <button type="button" className={cn(rowClass, "justify-center text-destructive")} onClick={() => signOut()}>
            <LogOut aria-hidden className="size-4" /> Sign out
          </button>
        </div>
      )}

      <p className="text-center text-sm text-muted-foreground">
        Made with ❤️ by{" "}
        <a href="https://sohamb.com" target="_blank" rel="noopener noreferrer" className="underline">
          Soham Bhikadiya
        </a>
      </p>

      {user && <ScorersDialog open={scorersOpen} setOpen={setScorersOpen} />}
      {user && <CapsDialog open={capsOpen} setOpen={setCapsOpen} />}
    </div>
  );
}

export default You;
