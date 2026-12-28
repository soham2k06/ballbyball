/** Query params that identify a profile or hold what someone typed (often a player's name). */
const PRIVATE_PARAMS = /([?&](?:u|user|search)=)[^&#\s"']*/gi;
/** Whoever has an invite token can join the profile, so it must never leave the app. */
const INVITE_TOKEN = /(\/invite\/)[^/?#\s"']+/gi;

/**
 * Removes invite tokens, share codes and search text from every string in an
 * event, however deep. URLs turn up in many places (current page, referrer,
 * first page of the session, error stacks), so this doesn't go by property name.
 */
export function sanitize<T>(value: T): T {
  if (typeof value === "string")
    return value
      .replace(INVITE_TOKEN, "$1[token]")
      .replace(PRIVATE_PARAMS, "$1[hidden]") as T;
  if (Array.isArray(value)) return value.map(sanitize) as T;
  if (value && Object.getPrototypeOf(value) === Object.prototype)
    return Object.fromEntries(
      Object.entries(value).map(([k, v]) => [k, sanitize(v)]),
    ) as T;
  return value;
}
