/**
 * Signing in from an app. It opens /mobile/sign-in in the phone's browser. After
 * Google, /mobile/done hands a one-time code back on the app's own link, and the
 * app trades it for a session. Another app can claim the same link, so the code
 * alone is worthless: the trade also needs the secret whose hash (`challenge`)
 * was sent at the start (PKCE).
 */
import { createHash, randomBytes } from "node:crypto";

import { z } from "zod";

import { auth } from "@/lib/auth";
import prisma from "@/lib/db/prisma";
import { HttpError } from "@/lib/server/http";
import { uniqueUserCode } from "@/lib/server/user-code";

import type { AppRequest, AppRoute } from "./request";
import { bearerToken, createAppSession } from "./session";

const APP_LINK = "ballbyball://auth";
const COOKIE = "app_sign_in";
const COOKIE_PATH = "/app/api/mobile";
const CODE_LIFE_MS = 2 * 60_000;
const sha256 = (text: string) =>
  createHash("sha256").update(text).digest("base64url");

function challengeOf(req: AppRequest) {
  const challenge = req.query("challenge");
  return challenge && /^[\w-]{43}$/.test(challenge) ? challenge : null;
}

const redirect = (location: string, cookies: string[]) => {
  const headers = new Headers({
    Location: location,
    "Cache-Control": "no-store",
  });
  for (const cookie of cookies) headers.append("Set-Cookie", cookie);
  return new Response(null, { status: 302, headers });
};

const cookie = (req: AppRequest, value: string, maxAge: number) =>
  `${COOKIE}=${value}; Path=${COOKIE_PATH}; Max-Age=${maxAge}; HttpOnly; SameSite=Lax` +
  (new URL(process.env.BETTER_AUTH_URL ?? req.raw.url).protocol === "https:"
    ? "; Secure"
    : "");

/** Without Google, for a debug app on this computer. Never on a server, and never on a remote database. */
function devSignInAllowed() {
  const host =
    /^mongodb:\/\/(?:[^@/]*@)?([^/?]+)/.exec(
      process.env.DATABASE_URL ?? "",
    )?.[1] ?? "";
  return (
    !process.env.VERCEL &&
    process.env.APP_DEV_SIGN_IN === "1" &&
    host.split(",").every((h) => /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(h))
  );
}

export const signInRoutes: AppRoute[] = [
  [
    "GET",
    "/mobile/sign-in",
    async (req) => {
      const challenge = challengeOf(req);
      if (!challenge) throw new HttpError(400, "Bad challenge");
      const done = `${COOKIE_PATH}/done?challenge=${challenge}`;
      const res = await auth.api.signInSocial({
        body: {
          provider: "google",
          callbackURL: done,
          errorCallbackURL: done,
          disableRedirect: true,
        },
        headers: req.raw.headers,
        asResponse: true,
      });
      const { url } = (await res.json()) as { url?: string };
      if (!url) throw new HttpError(502, "Couldn't start Google sign-in");
      // Always show Google's list of accounts: nobody should be signed in to an app without seeing it.
      const google = new URL(url);
      google.searchParams.set("prompt", "select_account");
      // Better Auth's own cookie ties Google's answer to this browser. Ours ties /done to this sign-in.
      return redirect(google.href, [
        ...res.headers.getSetCookie(),
        cookie(req, challenge, 600),
      ]);
    },
  ],
  [
    "GET",
    "/mobile/done",
    async (req) => {
      const challenge = challengeOf(req);
      const started = new RegExp(`(?:^|;\\s*)${COOKIE}=([\\w-]+)`).exec(
        req.raw.headers.get("cookie") ?? "",
      )?.[1];
      const clear = [cookie(req, "", 0)];
      // Someone signed in to the website must not be handed to an app they never signed in from.
      const session =
        challenge && challenge === started && !req.query("error")
          ? await auth.api.getSession({
              headers: req.raw.headers,
              query: { disableCookieCache: true },
            })
          : null;
      if (!session) return redirect(`${APP_LINK}?error=sign_in_failed`, clear);
      const code = randomBytes(32).toString("base64url");
      await prisma.verification.create({
        data: {
          identifier: `mobile:${sha256(code)}`,
          value: JSON.stringify({ userId: session.user.id, challenge }),
          expiresAt: new Date(Date.now() + CODE_LIFE_MS),
        },
      });
      return redirect(`${APP_LINK}?code=${code}`, clear);
    },
  ],
  [
    "POST",
    "/mobile/token",
    async (req) => {
      const { code, verifier } = await req.body(
        z.object({
          code: z.string().max(100),
          verifier: z.string().min(43).max(128),
        }),
      );
      const expired = new HttpError(400, "Sign-in expired, try again");
      const identifier = `mobile:${sha256(code)}`;
      const row = await prisma.verification.findFirst({
        where: { identifier },
      });
      // Whatever happens next, a code only gets one try.
      const { count } = await prisma.verification.deleteMany({
        where: { identifier },
      });
      if (!row || !count || row.expiresAt < new Date()) throw expired;
      const { userId, challenge } = JSON.parse(row.value) as {
        userId: string;
        challenge: string;
      };
      if (sha256(verifier) !== challenge) throw expired;
      if (
        !(await prisma.user.findUnique({
          where: { id: userId },
          select: { id: true },
        }))
      )
        throw expired;
      return { token: await createAppSession(userId) };
    },
  ],
  [
    "POST",
    "/auth/sign-out",
    async (req) => {
      const sessionToken = bearerToken(req.raw);
      if (sessionToken && (await req.viewer()))
        await prisma.session.deleteMany({ where: { sessionToken } });
      return { success: true };
    },
  ],
  [
    "POST",
    "/dev/sign-in",
    async () => {
      if (!devSignInAllowed()) throw new HttpError(404, "Not found");
      const email = "dev@ballbyball.test";
      const user =
        (await prisma.user.findUnique({ where: { email } })) ??
        (await prisma.user.create({
          data: { email, name: "Dev Player", code: await uniqueUserCode() },
        }));
      return { token: await createAppSession(user.id) };
    },
  ],
];
