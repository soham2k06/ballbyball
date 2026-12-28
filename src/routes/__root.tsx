import type { ReactNode } from "react";

import type { QueryClient } from "@tanstack/react-query";
import {
  createRootRouteWithContext,
  HeadContent,
  Outlet,
  Scripts,
} from "@tanstack/react-router";
import { Analytics } from "@vercel/analytics/react";
import { SpeedInsights } from "@vercel/speed-insights/react";

import "@fontsource/lato/400.css";

import { getSession } from "@/lib/auth/session.functions";

import AnalyticsTracker from "@/components/analytics-tracker";
import { Provider } from "@/components/providers";

import "../styles.css";

const description =
  "BallByBall is your ultimate cricket scoring partner. Add players, teams, and matches effortlessly. Track scores ball by ball, access real-time updates, and share scorecards with ease. Enjoy comprehensive analytics, intuitive features, and a free, user-friendly experience. Sign in and start scoring today!";

const keywords = [
  "ballbyball",
  "ballbyball cricket scoring",
  "ballbyball cricket score",
  "ballbyball cricket scorecard",
  "ballbyball cricket score card",
  "ballbyball scorecard maker",
  "ballbyball score card maker",
  "ballbyball scorecard generator",
  "ballbyball score card generator",
  "ballbyball scorecard creator",
  "ballbyball score card creator",
  "ballbyball scorecard builder",
  "ballbyball score card builder",
  "ballbyball scorecard template",
  "ballbyball score card template",
  "ballbyball scorecard format",
  "ball by ball",
  "ball by ball cricket scoring",
  "ball by ball cricket score",
  "ball by ball cricket scorecard",
  "ball by ball cricket score card",
  "ball by ball scorecard maker",
  "ball by ball score card maker",
  "ball by ball scorecard generator",
  "ball by ball score card generator",
  "ball by ball scorecard creator",
  "ball by ball score card creator",
  "ball by ball scorecard builder",
  "ball by ball score card builder",
  "ball by ball scorecard template",
  "ball by ball score card template",
  "ball by ball scorecard format",
  "cricket scorecard",
  "cricket score card",
  "cricket scorecard maker",
  "cricket score card maker",
  "cricket scorecard generator",
  "cricket score card generator",
  "cricket scorecard creator",
  "cricket score card creator",
  "cricket scorecard builder",
  "cricket score card builder",
  "cricket scorecard template",
  "cricket score card template",
  "cricket scorecard format",
  "cricket score card format",
  "cricket scorecard online",
  "cricket score card online",
  "cricket scorecard app",
  "cricket score card app",
  "cricket scorecard software",
  "cricket score card software",
  "cricket scorecard excel",
  "cricket score card excel",
  "cricket scorecard sheet",
  "cricket score card sheet",
  "cricket scorecard pdf",
  "cricket score card pdf",
  "cricket scorecard live",
  "cricket score card live",
  "cricket scorecard free",
  "cricket score card free",
  "cricket scorecard maker online",
  "cricket score card maker online",
  "cricket scorecard generator online",
  "cricket score card generator online",
  "cricket scorecard creator online",
  "cricket score card creator online",
  "cricket scorecard builder online",
  "cricket score card builder online",
  "cricket scorecard template online",
  "cricket score card template online",
  "cricket scorecard format online",
  "cricket score card format online",
  "cricket scorecard online free",
  "cricket score card online free",
  "cricket scorecard app free",
  "cricket score card app free",
  "cricket scorecard software free",
  "cricket score card software free",
  "cricket scorecard excel free",
  "cricket score card excel free",
  "cricket scorecard sheet free",
  "cricket score card sheet free",
  "cricket scorecard pdf free",
  "cricket score card pdf free",
  "cricket scorecard live free",
  "cricket scoring",
  "live cricket scoring",
  "online cricket scoring",
  "free cricket scoring",
  "cricket scoring app",
  "cricket scoring software",
  "cricket scoring online",
  "real-time cricket scoring",
];

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()(
  {
    // Every value is a string (see parseSearch in router.tsx). `user` is the
    // share-link owner and is carried across pages.
    validateSearch: (search: Record<string, unknown>): { user?: string } =>
      typeof search.user === "string" && search.user
        ? { user: search.user }
        : {},
    beforeLoad: async ({ context }) => {
      const session = await context.queryClient.ensureQueryData({
        queryKey: ["session"],
        queryFn: () => getSession(),
        staleTime: 5 * 60 * 1000,
      });
      return { session };
    },
    head: () => ({
      meta: [
        { charSet: "utf-8" },
        { name: "viewport", content: "width=device-width, initial-scale=1" },
        { title: "BallByBall | Your Cricket Scoring Partner" },
        { name: "application-name", content: "BallByBall" },
        { name: "description", content: description },
        { name: "keywords", content: keywords.join(",") },
        { name: "author", content: "Soham Bhikadiya" },
        { property: "og:title", content: "BallByBall | Your cricket partner" },
        {
          property: "og:description",
          content:
            "Add players, teams, and matches. Keep track of the score ball by ball. Share the scorecard with your friends. Ball By Ball is your cricket partner 🏏. It's totally free, just signin and start scoring! Cheers!",
        },
        { property: "og:image", content: "/opengraph-banner.png" },
        { name: "mobile-web-app-capable", content: "yes" },
        {
          name: "google-site-verification",
          content: "VoqGlTAQWR5pCGtJXLewyVpsxWiR1LZr4yRhSg30U-o",
        },
        { name: "google-adsense-account", content: "ca-pub-7226440547183724" },
      ],
      links: [
        { rel: "author", href: "https://sohamb.tech" },
        { rel: "icon", href: "/favicons/favicon.ico" },
        { rel: "icon", href: "/favicons/favicon-32x32.png", sizes: "32x32" },
        { rel: "icon", href: "/favicons/favicon-16x16.png", sizes: "16x16" },
        { rel: "apple-touch-icon", href: "/favicons/apple-touch-icon.png" },
        {
          rel: "icon",
          href: "/favicons/android-chrome-192x192.png",
          sizes: "192x192",
        },
        {
          rel: "icon",
          href: "/favicons/android-chrome-512x512.png",
          sizes: "512x512",
        },
        { rel: "manifest", href: "/favicons/site.webmanifest" },
      ],
    }),
    shellComponent: RootDocument,
    component: Root,
  },
);

function Root() {
  return (
    <>
      <AnalyticsTracker />
      <Outlet />
    </>
  );
}

function RootDocument({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <HeadContent />
      </head>
      <body className="antialiased">
        <Provider
          attribute="class"
          enableSystem
          defaultTheme="system"
          disableTransitionOnChange
        >
          {children}
        </Provider>
        <Analytics />
        <SpeedInsights />
        <Scripts />
      </body>
    </html>
  );
}
