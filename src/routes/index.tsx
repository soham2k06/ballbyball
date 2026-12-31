import { createFileRoute, Link } from "@tanstack/react-router";

import {
  ArrowRight,
  Check,
  CloudOff,
  Share2,
  Swords,
  Trophy,
  UserPlus,
  Wand2,
} from "lucide-react";

import { getSiteStats } from "@/lib/server-data.functions";
import { cn } from "@/lib/utils";

import BallDot from "@/components/ball-dot";
import Footer from "@/components/footer";
import Nav from "@/components/nav";
import {
  BrowserShot,
  PhoneShot,
  type ScreenName,
} from "@/components/screenshot";
import StartLink from "@/components/start-link";
import { buttonVariants } from "@/components/ui/button";

const scoringPoints = [
  "Wides, no-balls and byes, with the runs taken off them",
  "Every kind of dismissal, plus retired hurt",
  "Undo any ball, as far back as you need",
  "Target, required rate and where the other side was at this stage",
];

const screens: {
  name: ScreenName;
  title: string;
  description: string;
  alt: string;
  className: string;
}[] = [
  {
    name: "match",
    title: "The full story of the match",
    description:
      "Result, scorecard, player of the match and MVP points, ready the moment the last ball is bowled.",
    alt: "Finished match page with the result, player of the match and both innings",
    className: "bg-blue-100/70 dark:bg-blue-950/50 lg:col-span-3",
  },
  {
    name: "stats",
    title: "See where it turned",
    description:
      "A worm chart of both innings, runs in every over, and how the teams compare phase by phase.",
    alt: "Worm chart comparing both innings of a match",
    className: "bg-emerald-100/60 dark:bg-emerald-950/40 lg:col-span-3",
  },
  {
    name: "player",
    title: "A profile for every player",
    description: "Form, averages, strike rate and honours across all matches.",
    alt: "Player profile with runs, wickets, win rate and recent form",
    className: "bg-secondary lg:col-span-2",
  },
  {
    name: "records",
    title: "Orange cap, purple cap",
    description: "Leaderboards for runs, wickets and MVP points.",
    alt: "Records page with all-time leaders and the most runs table",
    className: "bg-amber-100/60 dark:bg-amber-950/40 lg:col-span-2",
  },
  {
    name: "rivalries",
    title: "Settle the argument",
    description: "Any batter against any bowler, ball by ball.",
    alt: "Rivalries page with head-to-head records between batters and bowlers",
    className: "bg-rose-100/60 dark:bg-rose-950/40 lg:col-span-2",
  },
];

const steps = [
  {
    title: "Add players",
    description: "Type or paste everyone's names, one per line.",
    to: "/players",
  },
  {
    title: "Make teams",
    description: "Pick two sides yourself, or split whoever turned up.",
    to: "/teams",
  },
  {
    title: "Start the match",
    description: "Choose who bats first and the overs, then score.",
    to: "/matches",
  },
] as const;

const extras = [
  {
    Icon: CloudOff,
    title: "Survives bad signal",
    description:
      "Balls are saved on your phone first and sync when you're back online.",
  },
  {
    Icon: Share2,
    title: "Share the result",
    description:
      "Send a match card to the group, with a link to the full scorecard.",
  },
  {
    Icon: UserPlus,
    title: "Score together",
    description: "Invite friends to score matches on your profile.",
  },
  {
    Icon: Wand2,
    title: "Team builder",
    description: "Tick who's at the ground and sort them by performance.",
  },
  {
    Icon: Swords,
    title: "Super overs",
    description: "Match tied? Play one, or as many as it takes.",
  },
  {
    Icon: Trophy,
    title: "Free",
    description: "Every feature, for as many matches as you play.",
  },
];

function formatStat(n: number) {
  if (n >= 1000) return `${(n / 1000).toFixed(1)}k+`;
  return `${n}+`;
}

export const Route = createFileRoute("/")({
  loader: () => getSiteStats(),
  component: HomePage,
});

function SectionHeading({
  title,
  children,
}: {
  title: string;
  children: string;
}) {
  return (
    <div className="mb-8 max-w-2xl md:mb-10">
      <h2 className="text-balance text-3xl font-bold tracking-tight md:text-4xl">
        {title}
      </h2>
      <p className="mt-3 text-lg text-muted-foreground">{children}</p>
    </div>
  );
}

function HomePage() {
  const stats = Route.useLoaderData();
  const { user } = Route.useSearch();

  const statItems = [
    { label: "matches scored", value: formatStat(stats.matches) },
    { label: "players added", value: formatStat(stats.players) },
    { label: "teams created", value: formatStat(stats.teams) },
    { label: "people signed up", value: formatStat(stats.users) },
  ];

  return (
    <>
      <Nav />
      <main className="overflow-x-clip">
        {/* Hero */}
        <section className="relative overflow-hidden border-b bg-gradient-to-b from-primary/10 to-background">
          <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-4 pb-14 pt-12 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:gap-10 lg:py-20">
            <div>
              <h1 className="text-balance text-5xl font-bold leading-[1.05] tracking-tight sm:text-6xl xl:text-7xl">
                Cricket scoring,{" "}
                <span className="text-primary">ball by ball</span>
              </h1>
              <p className="mt-5 max-w-lg text-lg text-muted-foreground sm:text-xl">
                Score your match from your phone. The scorecard, charts and
                everyone&apos;s stats take care of themselves.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <StartLink
                  to="/players"
                  className={cn(
                    buttonVariants({ size: "lg" }),
                    "h-12 px-6 text-base",
                  )}
                >
                  Set up a match
                </StartLink>
                <Link
                  to="/scorer"
                  search={{ user }}
                  className={cn(
                    buttonVariants({ variant: "outline", size: "lg" }),
                    "h-12 px-6 text-base",
                  )}
                >
                  Instant scoring
                </Link>
              </div>
              <p className="mt-4 text-sm text-muted-foreground">
                Free to use. Instant scoring doesn&apos;t need an account.
              </p>
            </div>

            <div className="relative mx-auto w-full max-w-[17rem] sm:max-w-none">
              <BrowserShot
                name="desktop"
                alt="Match page on a computer, with the result, awards and both innings"
                className="relative ml-auto w-[92%] max-sm:hidden"
              />
              <PhoneShot
                name="scorer"
                alt="Live scorer on a phone: 92 for 4, 13 needed off 8 balls"
                className="relative sm:absolute sm:-bottom-8 sm:left-0 sm:w-[34%] sm:rounded-[1.75rem] sm:border-[5px]"
              />
            </div>
          </div>
        </section>

        <div className="mx-auto max-w-7xl px-4">
          {/* Stats */}
          <section
            aria-label="BallByBall in numbers"
            className="py-12 lg:pt-16"
          >
            <dl className="grid grid-cols-2 gap-y-8 lg:grid-cols-4">
              {statItems.map(({ label, value }) => (
                <div
                  key={label}
                  className="flex flex-col-reverse border-l-2 border-primary pl-4"
                >
                  <dt className="text-muted-foreground">{label}</dt>
                  <dd className="text-4xl font-bold tabular-nums tracking-tight md:text-5xl">
                    {value}
                  </dd>
                </div>
              ))}
            </dl>
          </section>

          <div className="sr-only">
            <h2>BallByBall</h2>
            <h2>Cricket scoring</h2>
            <h2>How to count score online</h2>
            <h2>How to count cricket score online</h2>
            <h2>Cricket scorer</h2>
            <h2>Cricket scorer online</h2>
            <h2>Your cricket scoring partner</h2>
            <p>
              BallByBall is a cricket scoring app that makes scoring matches
              easy and fun. Share your scores and relive the excitement with
              friends and teammates.
            </p>
          </div>

          {/* Scoring */}
          <section className="grid items-center gap-10 py-14 md:grid-cols-2 lg:gap-20 lg:py-20">
            <div>
              <h2 className="text-balance text-3xl font-bold tracking-tight md:text-4xl">
                One tap for most balls
              </h2>
              <p className="mt-3 max-w-lg text-lg text-muted-foreground">
                Big buttons you can hit without taking your eyes off the game.
                Strike, overs and bowling figures update on their own.
              </p>
              <div
                aria-hidden="true"
                className="mt-6 flex items-center gap-2 border-y py-4"
              >
                {["1", "4", "0", "6", "W", "2"].map((ball, i) => (
                  <BallDot key={i} ball={ball} />
                ))}
                <span className="ml-auto text-sm text-muted-foreground">
                  <b className="text-foreground">13</b> this over
                </span>
              </div>
              <ul className="mt-6 space-y-3">
                {scoringPoints.map((point) => (
                  <li key={point} className="flex gap-3">
                    <Check className="mt-0.5 size-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                    {point}
                  </li>
                ))}
              </ul>
            </div>
            <PhoneShot
              name="wicket"
              alt="Choosing how the batter was out: bowled, LBW, caught, run out and more"
              className="mx-auto w-full max-w-[17rem] lg:max-w-xs"
            />
          </section>

          {/* Screens */}
          <section className="py-14 lg:py-20">
            <SectionHeading title="Then relive all of it">
              You only score the balls. These pages build themselves.
            </SectionHeading>
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-6">
              {screens.map(({ name, title, description, alt, className }) => (
                <div
                  key={name}
                  className={cn(
                    "flex flex-col overflow-hidden rounded-2xl px-6 pt-6 md:px-8 md:pt-8 md:last:col-span-2",
                    className,
                  )}
                >
                  <h3 className="text-xl font-bold">{title}</h3>
                  <p className="mb-8 mt-1 max-w-md text-foreground/70">
                    {description}
                  </p>
                  <div className="mx-auto mt-auto h-80 w-full max-w-[19rem] overflow-hidden lg:h-96">
                    <PhoneShot name={name} alt={alt} className="shadow-none" />
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="sr-only">
            <p>
              Cricket scoring has never been easier with BallByBall, your
              ultimate cricket scoring partner. Our platform allows you to
              effortlessly add players, teams, and matches, and keep track of
              the score ball by ball. Whether you&apos;re playing a friendly
              match or an intense tournament, BallByBall ensures that every
              moment is recorded accurately and conveniently. Share the
              scorecard with your friends and teammates, and relive the
              excitement of every match with ease.
            </p>
            <p>
              With BallByBall, you don&apos;t need to worry about complex setups
              or hidden fees. Our service is completely free, providing you with
              all the tools you need to manage your cricket scoring efficiently.
              Simply sign in and start scoring – it&apos;s that simple! The
              intuitive interface and comprehensive features make BallByBall the
              perfect choice for both amateur cricketers and seasoned
              professionals. Cheers to making every match memorable with
              BallByBall!
            </p>
            <p>
              From detailed scorecards to real-time updates, BallByBall covers
              all your cricket scoring needs. Our platform is designed to
              enhance your cricket experience, offering features like scorecard
              generators, templates, and live scoring options. Whether you
              prefer using our app, software, or online tools, BallByBall is
              here to support your cricket journey. Join us today and see why
              we&apos;re the preferred cricket scoring partner for enthusiasts
              worldwide.
            </p>
          </section>

          {/* Steps */}
          <section className="py-14 lg:py-20">
            <SectionHeading title="Ready before the toss">
              Set your players up once. After that, a new match takes a few
              taps.
            </SectionHeading>
            <ol className="grid border-y max-md:divide-y md:grid-cols-3 md:divide-x">
              {steps.map(({ title, description, to }, index) => (
                <li key={to}>
                  <StartLink
                    to={to}
                    className="group flex h-full w-full items-start gap-4 px-2 py-6 text-left transition-colors hover:bg-muted/60 md:p-8"
                  >
                    <BallDot
                      ball={String(index + 1)}
                      className="bg-primary text-primary-foreground dark:bg-primary"
                    />
                    <span className="flex-1">
                      <span className="flex items-center gap-2 pt-1 text-xl font-bold">
                        {title}
                        <ArrowRight className="size-4 text-primary transition-transform group-hover:translate-x-1" />
                      </span>
                      <span className="mt-1 block text-muted-foreground">
                        {description}
                      </span>
                    </span>
                  </StartLink>
                </li>
              ))}
            </ol>
            <Link
              to="/guide"
              search={{ user }}
              className="mt-6 inline-flex min-h-10 items-center gap-1.5 font-medium text-primary hover:underline"
            >
              Read the full guide <ArrowRight className="size-4" />
            </Link>
          </section>

          {/* Extras */}
          <section className="py-14 lg:py-20">
            <SectionHeading title="Made for real grounds">
              Patchy signal, uneven teams, a different scorer every innings. It
              copes.
            </SectionHeading>
            <ul className="grid gap-x-10 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
              {extras.map(({ Icon, title, description }) => (
                <li key={title} className="flex gap-4">
                  <Icon className="mt-0.5 size-6 shrink-0 text-primary" />
                  <div>
                    <h3 className="text-lg font-bold">{title}</h3>
                    <p className="mt-1 text-muted-foreground">{description}</p>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        </div>

        {/* CTA */}
        <section className="relative mt-10 overflow-hidden border-t bg-gradient-to-t from-primary/10 to-background">
          <div className="relative mx-auto max-w-3xl px-4 py-20 text-center lg:py-28">
            <h2 className="text-balance text-4xl font-bold tracking-tight md:text-5xl">
              Who&apos;s scoring your next match?
            </h2>
            <p className="mx-auto mt-4 max-w-xl text-lg text-muted-foreground">
              Open the scorer now, or sign in to keep every match and stat.
            </p>
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              <StartLink
                to="/players"
                className={cn(
                  buttonVariants({ size: "lg" }),
                  "h-12 px-6 text-base",
                )}
              >
                Set up a match
              </StartLink>
              <Link
                to="/scorer"
                search={{ user }}
                className={cn(
                  buttonVariants({ variant: "outline", size: "lg" }),
                  "h-12 px-6 text-base",
                )}
              >
                Instant scoring
              </Link>
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
