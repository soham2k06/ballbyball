import { randomBytes } from "node:crypto";

import prisma from "@/lib/db/prisma";

const DAY = 24 * 60 * 60 * 1000;
/** Long, because plenty of people only play now and then. Every day of use starts it again. */
const SESSION_LIFE = 60 * DAY;

export const bearerToken = (request: Request) =>
  /^Bearer (\S+)$/i.exec(request.headers.get("authorization") ?? "")?.[1];

/**
 * A session for an app, in the same collection as the website's. The website
 * can't be opened with it: Better Auth only takes tokens it signed itself.
 */
export async function createAppSession(userId: string) {
  const sessionToken = randomBytes(32).toString("base64url");
  await prisma.session.create({
    data: {
      sessionToken,
      userId,
      expires: new Date(Date.now() + SESSION_LIFE),
      userAgent: "BallByBall app",
    },
  });
  return sessionToken;
}

/** The id of the user whose session the request carries, or null. */
export async function sessionUser(request: Request) {
  const sessionToken = bearerToken(request);
  if (!sessionToken) return null;
  const session = await prisma.session.findUnique({
    where: { sessionToken },
    select: { userId: true, expires: true, userAgent: true },
  });
  // Website sessions belong in the website's signed cookie, not here.
  if (
    !session ||
    session.userAgent !== "BallByBall app" ||
    session.expires.getTime() < Date.now()
  )
    return null;
  if (session.expires.getTime() < Date.now() + SESSION_LIFE - DAY)
    await prisma.session.updateMany({
      where: { sessionToken },
      data: { expires: new Date(Date.now() + SESSION_LIFE) },
    });
  return session.userId;
}
