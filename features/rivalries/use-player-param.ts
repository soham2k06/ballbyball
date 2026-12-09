import { useQueryState } from "nuqs";

import { isObjectId } from "@/lib/user-code";

type CodedPlayer = { id: string; code?: string | null };

/**
 * A player picked through the URL. The address bar holds the player's short
 * code (`?bat=x7k`); callers get and set the player id. Links from before codes
 * (`?batsman=<id>`) still open. While the list loads, the raw code is returned
 * so the page knows something is selected; `pending` says it isn't an id yet.
 */
export function usePlayerParam(key: string, legacyKey: string, players: CodedPlayer[], loaded: boolean) {
  const [value, setValue] = useQueryState(key);
  const [legacy, setLegacy] = useQueryState(legacyKey);
  const ref = value ?? legacy;

  const id = !ref
    ? null
    : isObjectId(ref)
      ? ref
      : (players.find((p) => p.code === ref.toLowerCase())?.id ?? null);
  const pending = !!ref && !id && !loaded;

  function setId(next: string | null) {
    setValue(next ? (players.find((p) => p.id === next)?.code ?? next) : null);
    if (legacy) setLegacy(null);
  }

  return [id ?? (pending ? ref : null), setId, pending] as const;
}

/** Short code for a player id, for building links; the id when there's no code. */
export function playerRef(players: CodedPlayer[], id: string) {
  return players.find((p) => p.id === id)?.code ?? id;
}
