import { createHmac, timingSafeEqual } from "node:crypto";

/** How long an admin stays signed in, in seconds. */
export const ADMIN_SESSION_SECONDS = 60 * 60 * 24;

const hmac = (secret: string, text: string) =>
  createHmac("sha256", secret).update(text).digest();

/** Compares fixed-length digests, so timing says nothing about the values. */
const same = (secret: string, a: string, b: string) =>
  timingSafeEqual(hmac(secret, a), hmac(secret, b));

export function isAdminPassword(password: unknown, secret = process.env.ADMIN_SECRET) {
  return !!secret && typeof password === "string" && same(secret, password, secret);
}

const sign = (expires: string, secret: string) =>
  hmac(secret, `super-admin:${expires}`).toString("base64url");

/** Value for the admin cookie: when it expires, signed so it can't be made up. */
export function createAdminToken(secret: string, now = Date.now()) {
  const expires = String(now + ADMIN_SESSION_SECONDS * 1000);
  return `${expires}.${sign(expires, secret)}`;
}

/** False without ADMIN_SECRET. Changing the secret signs every admin out. */
export function isAdminToken(
  token: string | undefined,
  secret = process.env.ADMIN_SECRET,
  now = Date.now(),
) {
  const [, expires, signature] = /^(\d+)\.([\w-]+)$/.exec(token ?? "") ?? [];
  if (!secret || !expires) return false;
  return same(secret, signature, sign(expires, secret)) && Number(expires) > now;
}
