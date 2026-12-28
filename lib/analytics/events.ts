type None = Record<string, never>;

/**
 * Every product event and its properties. Keep names `object_verb` in the past
 * tense, and never send player, team or match names: they're other people's data.
 * Totals come from the database, so only add what it can't answer.
 */
export interface AnalyticsEvents {
  // Account
  sign_in_started: None;
  signed_in: None;
  signed_out: None;
  pwa_installed: None;
  theme_changed: { theme: string };

  // Matches
  match_opened: {
    match_id: string;
    mode: "score" | "view";
    status: "not_started" | "live" | "finished";
    overs: number;
  };
  ball_undone: { match_id: string; innings: number };
  super_over_started: { match_id: string };
  match_restarted: { match_id: string; balls: number };
  sync_conflict_shown: { match_id: string; pending_balls: number };
  sync_conflict_resolved: { match_id: string; kept: "local" | "server" };

  // Instant scorer (no account)
  instant_scoring_started: { chasing: boolean };
  instant_target_set: { target: number; overs: number };
  instant_scoring_restarted: { balls: number };

  // Stats
  match_stat_opened: {
    stat: "over_summaries" | "worm_chart" | "run_rate" | "rivalries";
  };
  match_tab_viewed: { tab: string };
  player_profile_opened: None;
  players_compared: None;
  records_tab_viewed: { tab: string };
  records_filtered: { filter: "date" | "matches"; value: string };
  rivalries_searched: { by: string[]; filtered_by_date: boolean };

  // Sharing and collaborators
  content_shared: {
    content: "match_card" | "rivalry_card" | "invite_link" | "profile_link";
    method: "native" | "download" | "copy";
  };
  invite_link_created: None;
  invite_link_disabled: None;
  invite_accepted: None;
  collaborator_removed: None;
}

export type EventName = keyof AnalyticsEvents;

/** Properties are required exactly when the event has some. */
export type EventArgs<E extends EventName> = AnalyticsEvents[E] extends None
  ? []
  : [properties: AnalyticsEvents[E]];
