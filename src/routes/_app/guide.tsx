import type { ReactNode } from "react";

import { createFileRoute, Link } from "@tanstack/react-router";

import { ArrowRight, Menu, Share2, UserPlus, Users } from "lucide-react";

import { faqs, guideSteps } from "@/lib/constants";
import { cn } from "@/lib/utils";

import BallDot from "@/components/ball-dot";
import { PhoneShot } from "@/components/screenshot";
import StartLink from "@/components/start-link";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { buttonVariants } from "@/components/ui/button";

import FieldLines from "@/features/landing/field-lines";

export const Route = createFileRoute("/_app/guide")({
  head: () => ({ meta: [{ title: "Guide - BallByBall" }] }),
  component: Guide,
});

const sections = [
  { id: "steps", label: "Set up a match" },
  { id: "buttons", label: "Scoring buttons" },
  { id: "after", label: "After the match" },
  { id: "faqs", label: "FAQs" },
];

/** The scoring pad, explained. Colours match the real keys. */
const keys: { label: ReactNode; text: string; className?: string }[] = [
  {
    label: "0 1 2",
    text: "Runs off the bat. Tap once and the ball is done.",
  },
  {
    label: "4",
    text: "A boundary four.",
    className: "bg-emerald-500 text-white dark:bg-emerald-600",
  },
  {
    label: "6",
    text: "Over the rope.",
    className: "bg-amber-400 text-amber-950 dark:bg-amber-500",
  },
  {
    label: "Out",
    text: "Pick how it happened, then the fielder if there was one. Retired hurt is here too, and isn't a wicket.",
    className: "bg-red-500 text-white",
  },
  {
    label: "Wide",
    text: "Adds the penalty run. Then pick any runs taken off it.",
  },
  {
    label: "No ball",
    text: "Adds the penalty run. Then pick the runs off the bat.",
  },
  {
    label: "Byes",
    text: "Runs taken without the bat. They don't count for the batter.",
  },
  {
    label: <Menu className="size-5" aria-label="More" />,
    text: "Threes, fives, any other number up to nine, and swapping strike.",
  },
];

const afterMatch = [
  {
    Icon: Share2,
    title: "Send the result",
    text: "Tap the share icon on a match to send its card, with a link to the full scorecard.",
  },
  {
    Icon: Users,
    title: "Share your profile",
    text: "Tap your photo, then Copy share link. Anyone with it can see your matches and stats, but not edit them.",
  },
  {
    Icon: UserPlus,
    title: "Let others score",
    text: "Tap your photo, then Scorers, and send the invite link. They can score and edit on your profile.",
  },
];

const heading = "text-3xl font-bold tracking-tight";

function Guide() {
  const { user } = Route.useSearch();

  return (
    <div className="mx-auto max-w-5xl pb-16">
      <header className="relative overflow-hidden rounded-2xl bg-primary/10 px-6 py-10 md:px-12 md:py-14">
        <FieldLines className="pointer-events-none absolute -right-24 top-1/2 size-[560px] max-w-none -translate-y-1/2 text-primary/40 max-md:hidden" />
        <h1 className="relative text-balance text-4xl font-bold tracking-tight md:text-5xl">
          Score your first match
        </h1>
        <p className="relative mt-3 max-w-lg text-lg text-foreground/70">
          Four steps from an empty profile to the first ball. Only want to keep
          a score? Instant scoring needs no players and no account.
        </p>
        <div className="relative mt-6 flex flex-wrap gap-3">
          <StartLink
            to="/players"
            className={cn(buttonVariants({ size: "lg" }), "h-11")}
          >
            Add players
          </StartLink>
          <Link
            to="/scorer"
            search={{ user }}
            className={cn(
              buttonVariants({ variant: "outline", size: "lg" }),
              "h-11",
            )}
          >
            Instant scoring
          </Link>
        </div>
      </header>

      <nav aria-label="On this page" className="mt-4 flex flex-wrap gap-x-6">
        {sections.map(({ id, label }) => (
          <a
            key={id}
            href={`#${id}`}
            className="inline-flex min-h-10 items-center text-muted-foreground transition-colors hover:text-primary"
          >
            {label}
          </a>
        ))}
      </nav>

      <section id="steps" className="scroll-mt-24 pt-10 md:pt-14">
        <h2 className="sr-only">Set up a match</h2>
        <ol>
          {guideSteps.map((step, i) => (
            <li
              key={step.title}
              className="relative grid gap-8 pb-14 pl-14 last:pb-0 md:grid-cols-[minmax(0,1fr)_18rem] md:gap-16 md:pl-20"
            >
              {i < guideSteps.length - 1 && (
                <span
                  aria-hidden="true"
                  className="absolute bottom-0 left-[17px] top-0 border-l-2 border-dashed md:left-[23px]"
                />
              )}
              <BallDot
                ball={String(i + 1)}
                className="absolute left-0 top-0 bg-primary text-primary-foreground dark:bg-primary md:size-12 md:text-lg"
              />
              <div className="md:pt-1">
                <h3 className="text-2xl font-bold tracking-tight md:text-3xl">
                  {step.title}
                </h3>
                <p className="mt-2 max-w-xl text-lg text-muted-foreground">
                  {step.intro}
                </p>
                <ul className="mt-5 max-w-xl list-disc space-y-2.5 pl-5 marker:text-primary">
                  {step.notes.map((note) => (
                    <li key={note}>{note}</li>
                  ))}
                </ul>
                <StartLink
                  to={step.href}
                  className="mt-4 inline-flex min-h-10 items-center gap-1.5 font-medium text-primary hover:underline"
                >
                  {step.linkText} <ArrowRight className="size-4" />
                </StartLink>
              </div>
              {/* Cropped: the top of each screen is the part the step is about. */}
              <div
                className={cn(
                  "w-full max-w-[17rem] overflow-hidden",
                  step.screen === "scorer" ? "h-auto" : "h-[25rem] border-b",
                )}
              >
                <PhoneShot
                  name={step.screen}
                  alt={step.alt}
                  className="shadow-none"
                />
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section id="buttons" className="scroll-mt-24 pt-16 md:pt-24">
        <h2 className={heading}>What each button does</h2>
        <dl className="mt-6 grid gap-x-12 border-t md:grid-cols-2">
          {keys.map(({ label, text, className }, i) => (
            <div key={i} className="flex items-center gap-4 border-b py-4">
              <dt
                className={cn(
                  "flex h-12 w-20 shrink-0 items-center justify-center rounded-xl bg-secondary font-bold text-secondary-foreground",
                  className,
                )}
              >
                {label}
              </dt>
              <dd className="text-muted-foreground">{text}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section id="after" className="scroll-mt-24 pt-16 md:pt-24">
        <h2 className={heading}>After the match</h2>
        <ul className="mt-6 grid gap-8 md:grid-cols-3">
          {afterMatch.map(({ Icon, title, text }) => (
            <li key={title}>
              <Icon className="size-6 text-primary" />
              <h3 className="mt-3 text-lg font-bold">{title}</h3>
              <p className="mt-1 text-muted-foreground">{text}</p>
            </li>
          ))}
        </ul>
      </section>

      <section
        id="faqs"
        className="grid scroll-mt-24 gap-4 pt-16 md:grid-cols-[1fr_2fr] md:gap-12 md:pt-24"
      >
        <h2 className={heading}>FAQs</h2>
        <Accordion className="border-t">
          {faqs.map((faq, i) => (
            <AccordionItem key={i} value={`item-${i}`}>
              <AccordionTrigger className="text-base">
                {faq.question}
              </AccordionTrigger>
              <AccordionContent className="max-w-2xl text-base text-muted-foreground">
                {faq.answer}
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </section>
    </div>
  );
}
