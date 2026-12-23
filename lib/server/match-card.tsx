// Shareable match card: a 1080x1350 PNG (fits WhatsApp / Instagram portrait).
// Pure rendering from match data, so it can be previewed without a database.

import lato400 from "@fontsource/lato/files/lato-latin-400-normal.woff?inline";
import lato700 from "@fontsource/lato/files/lato-latin-700-normal.woff?inline";
import lato900 from "@fontsource/lato/files/lato-latin-900-normal.woff?inline";
import { Resvg } from "@resvg/resvg-js";
import satori from "satori";

import { format } from "date-fns";

import { oversStr, replay, resultOf } from "@/lib/scoring";
import { calcBestPerformance } from "@/lib/utils";
import type { MatchExtended } from "@/types";

import {
  isNotOut,
  matchPerformances,
} from "@/features/match/stats/performance";

import { setupOf } from "./match";

export type CardMatch = Pick<
  MatchExtended,
  | "name"
  | "createdAt"
  | "overs"
  | "hasEnded"
  | "allowSinglePlayer"
  | "teams"
  | "ballEvents"
>;

const W = 1080;
const H = 1350;

// Lato to match the app, embedded in the server bundle (Satori reads woff, not woff2).
const fontData = (dataUrl: string) => Buffer.from(dataUrl.split(",")[1], "base64");
export const fonts = [
  { name: "Lato", data: fontData(lato400), weight: 400, style: "normal" },
  { name: "Lato", data: fontData(lato700), weight: 700, style: "normal" },
  { name: "Lato", data: fontData(lato900), weight: 900, style: "normal" },
] as const;

export const C = {
  text: "#f8fafc",
  muted: "#94a3b8",
  accent: "#93c5fd",
  primary: "#2563eb",
  gold: "#fbbf24",
  green: "#34d399",
  panel: "rgba(255,255,255,0.06)",
  border: "rgba(255,255,255,0.12)",
};

export const ellipsis = {
  overflow: "hidden",
  whiteSpace: "nowrap",
  textOverflow: "ellipsis",
} as const;

export async function matchCardResponse(match: CardMatch) {
  const setup = setupOf(match);
  const state = replay(setup, match.ballEvents);
  const result = resultOf(state, match.hasEnded);
  const ended = !!result && (match.hasEnded || state.isOver);
  const performances = matchPerformances(match, state, ended ? result : null);
  const potm = ended
    ? calcBestPerformance({ playersPerformance: [...performances] })[0]
    : null;

  const winnerId =
    ended && result.winner !== -1 ? setup.teams[result.winner].id : null;

  const [, second] = state.innings;
  const status = ended
    ? result.text
    : state.current >= 2
      ? "Match tied · super over in progress"
      : state.current === 1 && state.target !== null
      ? `${second.battingTeam.name} need ${state.target - second.runs} off ${second.maxBalls - second.legalBalls}`
      : state.innings[0].balls.length
        ? "First innings in progress"
        : "Yet to start";

  const batLine = (p: (typeof performances)[number]) =>
    `${p.runsScored}${isNotOut(state, p.playerId) ? "*" : ""} (${p.ballsFaced})`;
  const bowlLine = (p: (typeof performances)[number]) =>
    `${p.runConceded}/${p.wicketsTaken} (${oversStr(p.ballsBowled)})`;

  const topFor = state.innings
    .filter((inn) => inn.balls.length)
    .map((inn) => {
      const bat = performances
        .filter(
          (p) =>
            p.team === inn.battingTeam.name && (p.ballsFaced || p.runsScored),
        )
        .sort(
          (a, b) => b.runsScored - a.runsScored || a.ballsFaced - b.ballsFaced,
        )[0];
      const bowl = performances
        .filter((p) => p.team === inn.bowlingTeam.name && p.ballsBowled)
        .sort(
          (a, b) =>
            b.wicketsTaken - a.wicketsTaken ||
            a.runConceded / a.ballsBowled - b.runConceded / b.ballsBowled,
        )[0];
      return { inn, bat, bowl };
    });

  const potmLine = potm
    ? [
        potm.ballsFaced ? batLine(potm) : null,
        potm.ballsBowled ? bowlLine(potm) : null,
      ]
        .filter(Boolean)
        .join("  &  ")
    : "";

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
        background:
          "linear-gradient(160deg, #0b1220 0%, #111c3a 55%, #1e3a8a 100%)",
      }}
    >
      {/* Header */}
      <div style={{ display: "flex", flexDirection: "column" }}>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            fontSize: 26,
            color: C.accent,
          }}
        >
          <span style={{ letterSpacing: 6, fontWeight: 900 }}>BALLBYBALL</span>
          <span>{format(match.createdAt, "d MMM yyyy")}</span>
        </div>
        <div
          style={{ marginTop: 18, fontSize: 60, fontWeight: 900, ...ellipsis }}
        >
          {match.name}
        </div>
        <div
          style={{ marginTop: 6, fontSize: 28, color: C.muted }}
        >{`${match.overs} overs`}</div>
      </div>

      {/* Scores */}
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          borderRadius: 32,
          background: C.panel,
          border: `2px solid ${C.border}`,
          overflow: "hidden",
        }}
      >
        {state.innings.map((inn, i) => {
          const won = winnerId === inn.battingTeam.id;
          return (
            <div
              key={inn.index}
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                padding: "30px 40px",
                borderTop: i ? `2px solid ${C.border}` : "none",
                color: won || !winnerId ? C.text : C.muted,
              }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 16,
                  maxWidth: 560,
                }}
              >
                <span style={{ fontSize: 44, fontWeight: 700, ...ellipsis }}>
                  {inn.battingTeam.name}
                </span>
                {won && (
                  <span
                    style={{
                      fontSize: 22,
                      fontWeight: 900,
                      color: "#0b1220",
                      background: C.gold,
                      borderRadius: 999,
                      padding: "6px 16px",
                      letterSpacing: 2,
                    }}
                  >
                    WON
                  </span>
                )}
              </div>
              {inn.balls.length ? (
                <div
                  style={{ display: "flex", alignItems: "baseline", gap: 14 }}
                >
                  <span style={{ fontSize: 84, fontWeight: 900 }}>
                    {`${inn.runs}/${inn.wickets}`}
                  </span>
                  <span
                    style={{ fontSize: 30, color: C.muted }}
                  >{`(${oversStr(inn.legalBalls)})`}</span>
                </div>
              ) : (
                <span style={{ fontSize: 32, color: C.muted }}>Yet to bat</span>
              )}
            </div>
          );
        })}
        <div
          style={{
            display: "flex",
            justifyContent: "center",
            padding: "22px 32px",
            background: C.primary,
            fontSize: 36,
            fontWeight: 700,
          }}
        >
          {status}
        </div>
      </div>

      {/* Player of the match */}
      {potm && (
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            padding: "28px 40px",
            borderRadius: 32,
            border: `2px solid rgba(251,191,36,0.45)`,
            background: "rgba(251,191,36,0.10)",
          }}
        >
          <span
            style={{
              fontSize: 24,
              fontWeight: 900,
              letterSpacing: 4,
              color: C.gold,
            }}
          >
            PLAYER OF THE MATCH
          </span>
          <div
            style={{
              display: "flex",
              alignItems: "baseline",
              justifyContent: "space-between",
              marginTop: 8,
            }}
          >
            <span
              style={{
                fontSize: 52,
                fontWeight: 900,
                maxWidth: 520,
                ...ellipsis,
              }}
            >
              {potm.name}
            </span>
            <span style={{ fontSize: 36, fontWeight: 700 }}>{potmLine}</span>
          </div>
        </div>
      )}

      {/* Top performers per innings */}
      {topFor.length > 0 && (
        <div style={{ display: "flex", gap: 24 }}>
          {topFor.map(({ inn, bat, bowl }) => (
            <div
              key={inn.index}
              style={{
                flex: 1,
                display: "flex",
                flexDirection: "column",
                gap: 14,
                padding: "26px 30px",
                borderRadius: 28,
                background: C.panel,
                minWidth: 0,
              }}
            >
              <span
                style={{
                  fontSize: 24,
                  color: C.accent,
                  fontWeight: 700,
                  ...ellipsis,
                }}
              >
                {`${inn.battingTeam.name} innings`}
              </span>
              {[
                bat && { label: "BAT", name: bat.name, line: batLine(bat) },
                bowl && {
                  label: "BOWL",
                  name: bowl.name,
                  line: bowlLine(bowl),
                },
              ]
                .filter(
                  (x): x is { label: string; name: string; line: string } =>
                    !!x,
                )
                .map((row) => (
                  <div
                    key={row.label}
                    style={{ display: "flex", flexDirection: "column" }}
                  >
                    <span
                      style={{ fontSize: 20, color: C.muted, letterSpacing: 3 }}
                    >
                      {row.label}
                    </span>
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        gap: 12,
                        fontSize: 32,
                      }}
                    >
                      <span style={{ maxWidth: 250, ...ellipsis }}>
                        {row.name}
                      </span>
                      <span style={{ fontWeight: 700 }}>{row.line}</span>
                    </div>
                  </div>
                ))}
            </div>
          ))}
        </div>
      )}

      <div
        style={{
          display: "flex",
          justifyContent: "center",
          fontSize: 24,
          color: C.muted,
        }}
      >
        Scored ball by ball on ballbyball
      </div>
    </div>
  );

  return pngResponse(image, W, H);
}

/** Renders a Satori element tree to a PNG response. */
export async function pngResponse(image: React.ReactNode, width: number, height: number) {
  const svg = await satori(image, { width, height, fonts: [...fonts] });
  const png = new Resvg(svg, { fitTo: { mode: "width", value: width } }).render().asPng();
  return new Response(new Uint8Array(png), {
    headers: { "Content-Type": "image/png", "Cache-Control": "no-store" },
  });
}
