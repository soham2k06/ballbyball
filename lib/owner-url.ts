/**
 * Adds the `?user=` owner ref to an API URL. Reads use it to show a shared
 * profile; writes use it to save to that profile, which the server allows
 * only for its owner and the collaborators they invited.
 */
export function withOwner(url: string, userRef: string | null | undefined) {
  if (!userRef) return url;
  return `${url}${url.includes("?") ? "&" : "?"}user=${encodeURIComponent(userRef)}`;
}
