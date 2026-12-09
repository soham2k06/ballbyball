// Shareable head-to-head card: a 1080x1350 PNG in the same style as the match card.
// Rendered purely from the posted rivalry, so it needs no database.

import { z } from "zod";

import { ballLabel, WICKET_KINDS, type Ball, type WicketKind } from "@/lib/scoring";

import { CARD_MAX_BALLS } from "@/lib/scoring/card";

import { C, ellipsis, pngResponse } from "./match-card";

const W = 1080;
const H = 1350;

const name = z.string().min(1).max(60);
const count = z.number().int().min(0).max(100_000);

export const rivalryCardSchema = z.object({
  batsman: name,
  bowler: name,
  runs: count,
  balls: count,
  wickets: count,
  dots: count,
  boundaries: count,
  strikeRate: z.number().min(0).max(10_000),
  matches: count,
  dominance: z.tuple([z.number(), z.number()]),
  recentBalls: z
    .array(
      z.object({
        runs: z.number().int().min(0).max(99),
        extra: z.enum(["WIDE", "NO_BALL", "BYE"]).nullish(),
        wicket: z.object({ kind: z.enum(WICKET_KINDS as [WicketKind, ...WicketKind[]]) }).nullish(),
      }),
    )
    .max(CARD_MAX_BALLS),
  /** Where the numbers come from, e.g. "All-time" or "Sunday league · this innings". */
  scope: z.string().max(80),
});

export type RivalryCardInput = z.infer<typeof rivalryCardSchema>;

type CardBall = RivalryCardInput["recentBalls"][number];

function bubbleColors(b: CardBall) {
  if (b.wicket && b.wicket.kind !== "RETIRED_HURT") return { bg: "#ef4444", fg: "#fff" };
  if (!b.extra && b.runs === 6) return { bg: C.gold, fg: "#451a03" };
  if (!b.extra && b.runs === 4) return { bg: "#10b981", fg: "#ecfdf5" };
  return { bg: C.panel, fg: b.runs || b.extra ? C.text : C.muted };
}

function Stat({ label, value, accent }: { label: string; value: string | number; accent?: string }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", flex: 1 }}>
      <span style={{ fontSize: 76, fontWeight: 900, lineHeight: 1, color: accent ?? C.text }}>{value}</span>
      <span style={{ marginTop: 10, fontSize: 22, letterSpacing: 4, color: C.muted }}>{label}</span>
    </div>
  );
}

export async function rivalryCardResponse(r: RivalryCardInput) {
  const [bat, bowl] = r.dominance;
  const total = bat + bowl || 1;
  const batPct = Math.round((bat / total) * 100);
  const outs = r.wickets === 1 ? "OUT" : "OUTS";

  const image = (
    <div
      style={{
        width: W,
        height: H,
        boxSizing: "border-box",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        padding: 72,
        color: C.text,
        fontFamily: "Lato",
        background: "linear-gradient(160deg, #0b1220 0%, #111c3a 55%, #1e3a8a 100%)",
      }}
    >
      {/* Header */}
      <div style={{ display: "flex", flexDirection: "column" }}>
        <span style={{ fontSize: 26, fontWeight: 700, letterSpacing: 6, color: C.accent }}>HEAD TO HEAD</span>
        <span style={{ marginTop: 8, fontSize: 28, color: C.muted, ...ellipsis }}>{r.scope}</span>
      </div>

      {/* Names */}
      <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <span style={{ fontSize: 24, letterSpacing: 4, color: C.accent }}>BATTER</span>
          <span style={{ fontSize: 80, fontWeight: 900, lineHeight: 1.1, ...ellipsis }}>{r.batsman}</span>
        </div>
        <span style={{ fontSize: 34, fontWeight: 700, color: C.muted }}>vs</span>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <span style={{ fontSize: 24, letterSpacing: 4, color: C.gold }}>BOWLER</span>
          <span style={{ fontSize: 80, fontWeight: 900, lineHeight: 1.1, ...ellipsis }}>{r.bowler}</span>
        </div>
      </div>

      {/* Figures */}
      <div
        style={{
          display: "flex",
          padding: "40px 16px",
          borderRadius: 32,
          background: C.panel,
          border: `2px solid ${C.border}`,
        }}
      >
        <Stat label="RUNS" value={r.runs} />
        <Stat label="BALLS" value={r.balls} />
        <Stat label="SR" value={Math.round(r.strikeRate)} />
        <Stat label={outs} value={r.wickets} accent={r.wickets ? "#f87171" : undefined} />
      </div>

      {/* Who's on top */}
      <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 28, fontWeight: 700 }}>
          <span style={{ color: C.accent }}>{batPct}%</span>
          <span style={{ color: C.muted, fontWeight: 400, letterSpacing: 4, fontSize: 22 }}>ON TOP</span>
          <span style={{ color: C.gold }}>{100 - batPct}%</span>
        </div>
        <div style={{ display: "flex", height: 20, borderRadius: 10, overflow: "hidden", background: C.panel }}>
          <div style={{ width: `${batPct}%`, background: C.primary }} />
          <div style={{ width: `${100 - batPct}%`, background: C.gold }} />
        </div>
        <span style={{ fontSize: 24, color: C.muted }}>
          {`${r.boundaries} boundar${r.boundaries === 1 ? "y" : "ies"} · ${r.dots} dot${r.dots === 1 ? "" : "s"}${
            r.matches ? ` · ${r.matches} match${r.matches === 1 ? "" : "es"}` : ""
          }`}
        </span>
      </div>

      {/* Balls */}
      {r.recentBalls.length ? (
        <div style={{ display: "flex", flexWrap: "wrap", gap: 12 }}>
          {r.recentBalls.map((b, i) => {
            const { bg, fg } = bubbleColors(b);
            // ballLabel only reads the wicket kind.
            const label = ballLabel(b as Pick<Ball, "runs" | "extra" | "wicket">);
            return (
              <div
                key={i}
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  minWidth: 64,
                  height: 64,
                  padding: "0 10px",
                  borderRadius: 32,
                  background: bg,
                  color: fg,
                  fontSize: label.length > 2 ? 22 : 28,
                  fontWeight: 900,
                }}
              >
                {label}
              </div>
            );
          })}
        </div>
      ) : (
        <div style={{ display: "flex" }} />
      )}

      <div style={{ display: "flex", justifyContent: "center", fontSize: 24, color: C.muted }}>
        Tracked ball by ball on ballbyball
      </div>
    </div>
  );

  return pngResponse(image, W, H);
}

