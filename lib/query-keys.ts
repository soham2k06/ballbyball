export const queryKeys = {
  players: {
    all: (params?: object) => ["players", params ?? {}] as const,
    performance: ["players", "performance"] as const,
  },
  teams: {
    all: (params?: object) => ["teams", params ?? {}] as const,
  },
  /** Every match on a profile; records and profiles are worked out from it. */
  history: (userRef?: string | null) => ["history", userRef ?? null] as const,
  /** The signed-in user's own. */
  settings: ["settings"] as const,
  collaborators: ["collaborators"] as const,
  invite: (token: string) => ["invite", token] as const,
  matches: {
    all: (params?: object) => ["matches", params ?? {}] as const,
    detail: (id: string) => ["matches", id] as const,
    revision: (id: string) => ["matches", id, "revision"] as const,
  },
} as const;
