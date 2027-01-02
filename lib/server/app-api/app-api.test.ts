/**
 * The apps' API against a real MongoDB on this computer, emptied first. Adapted
 * from the tests of the backend it stands in for. Skipped without TEST_MONGO_URL:
 *
 *   mongod --replSet rs0 --port 27099 --dbpath <empty folder>   (then rs.initiate())
 *   DATABASE_URL=<url> npx prisma db push --skip-generate
 *   TEST_MONGO_URL="mongodb://127.0.0.1:27099/ballbyball_test?replicaSet=rs0" npx vitest run lib/server/app-api
 */
import { createHash, createHmac, randomBytes } from "node:crypto";
import { gunzipSync } from "node:zlib";

import { beforeAll, describe as group, expect, it } from "vitest";

const url = process.env.TEST_MONGO_URL;
if (
  url &&
  !/^mongodb:\/\/(localhost|127\.0\.0\.1):\d+\/\w+_test(\?|$)/.test(url)
)
  throw new Error(
    "These tests empty the database: only one on this computer, ending in _test, will do",
  );
const describe = group.skipIf(!url);
const SECRET = "test-secret-test-secret-test-secret";

let prisma: (typeof import("@/lib/db/prisma"))["default"];
let handle: (typeof import("."))["handleAppRequest"];
let createAppSession: (typeof import("./session"))["createAppSession"];
const people: Record<string, { id: string; code: string; token: string }> = {};
const newId = () => randomBytes(12).toString("hex");

type Method = "GET" | "POST" | "PATCH" | "DELETE";
const send = (
  method: Method,
  path: string,
  headers: Record<string, string> = {},
  body?: object,
) =>
  handle(
    new Request(`https://site.test/app/api${path}`, {
      method,
      headers,
      body: body && JSON.stringify(body),
    }),
  );

async function call(
  who: string | null,
  method: Method,
  path: string,
  body?: object,
) {
  const res = await send(
    method,
    path,
    who ? { authorization: `Bearer ${people[who]!.token}` } : {},
    body,
  );
  return { status: res.status, body: await res.json() };
}

/** The cookie of someone signed in to the website. */
async function websiteCookie(userId: string) {
  const token = randomBytes(24).toString("hex");
  await prisma.session.create({
    data: {
      sessionToken: token,
      userId,
      expires: new Date(Date.now() + 86_400_000),
    },
  });
  const signature = createHmac("sha256", SECRET).update(token).digest("base64");
  return `__Secure-better-auth.session_token=${encodeURIComponent(`${token}.${signature}`)}`;
}

beforeAll(async () => {
  if (!url) return;
  Object.assign(process.env, {
    DATABASE_URL: url,
    BETTER_AUTH_SECRET: SECRET,
    BETTER_AUTH_URL: "https://site.test",
    AUTH_GOOGLE_ID: "test-client",
    AUTH_GOOGLE_SECRET: "test-client-secret",
  });
  ({ default: prisma } = await import("@/lib/db/prisma"));
  ({ handleAppRequest: handle } = await import("."));
  ({ createAppSession } = await import("./session"));
  for (const collection of [
    "users",
    "accounts",
    "sessions",
    "verifications",
    "collaboratorInvites",
    "collaborators",
    "players",
    "teams",
    "teamPlayers",
    "matches",
    "matchTeams",
    "ballEvents",
  ])
    await prisma.$runCommandRaw({
      delete: collection,
      deletes: [{ q: {}, limit: 0 }],
    });
  for (const who of ["owner", "helper", "stranger"]) {
    const user = await prisma.user.create({
      data: {
        email: `${who}@example.test`,
        name: `${who} Person`,
        code: `code${who}`,
      },
    });
    people[who] = {
      id: user.id,
      code: user.code!,
      token: await createAppSession(user.id),
    };
  }
});

describe("squads and matches", () => {
  let players: { id: string; name: string }[];
  let teams: string[];
  let match: string;
  const ball = (seq: number, runs: number, extra: object = {}) => ({
    seq,
    innings: 0,
    batsmanId: players[0]!.id,
    nonStrikerId: players[1]!.id,
    bowlerId: players[2]!.id,
    runs,
    ...extra,
  });
  const lineup = () => ({
    strikerId: players[0]!.id,
    nonStrikerId: players[1]!.id,
    bowlerId: players[2]!.id,
  });
  const sync = (who: string, over: object, q = "") =>
    call(who, "POST", `/matches/${match}/sync${q}`, {
      opId: randomBytes(8).toString("hex"),
      baseRevision: 0,
      fromSeq: 0,
      balls: [],
      lineup: lineup(),
      ...over,
    });

  it("needs a session", async () => {
    expect((await call(null, "GET", "/players")).status).toBe(401);
    expect((await call(null, "POST", "/players", { name: "X" })).status).toBe(
      401,
    );
  });

  it("adds players at the end, with unique names", async () => {
    const { status, body } = await call("owner", "POST", "/players/multiple", {
      names: ["Asha", "Bala", "Chitra", "Dev", "asha "],
    });
    expect(status).toBe(201);
    players = body.players;
    expect(players.map((p) => p.name)).toEqual([
      "Asha",
      "Bala",
      "Chitra",
      "Dev",
      "asha (1)",
    ]);
    const list = await call("owner", "GET", "/players");
    expect(list.body.players.map((p: { order: number }) => p.order)).toEqual([
      0, 1, 2, 3, 4,
    ]);
  });

  it("creates teams in the picked order", async () => {
    const [a, b, c, d] = players.map((p) => p.id);
    const t1 = await call("owner", "POST", "/teams", {
      name: "Tigers",
      playerIds: [b, a],
      captain: a,
    });
    const t2 = await call("owner", "POST", "/teams", {
      name: "tigers",
      playerIds: [c, d],
      captain: a,
    });
    expect(t2.body.name).toBe("tigers (1)");
    teams = [t1.body.id, t2.body.id];
    const list = (await call("owner", "GET", "/teams?records=true")).body.teams;
    const tigers = list.find((t: { id: string }) => t.id === teams[0]);
    expect(tigers.players.map((p: { name: string }) => p.name)).toEqual([
      "Bala",
      "Asha",
    ]);
    expect(tigers.record).toEqual({ played: 0, won: 0, lost: 0, tied: 0 });
    // A captain who isn't in the team is dropped.
    expect(
      list.find((t: { id: string }) => t.id === teams[1]).captain,
    ).toBeNull();
  });

  it("won't use someone else's players or teams", async () => {
    expect(
      (
        await call("stranger", "POST", "/teams", {
          name: "X",
          playerIds: [players[0]!.id],
        })
      ).status,
    ).toBe(400);
    expect(
      (
        await call("stranger", "POST", "/matches", {
          name: "X",
          overs: 1,
          teamIds: teams,
          batFirst: teams[0],
        })
      ).status,
    ).toBe(400);
  });

  it("refuses teams that share players until told", async () => {
    const third = await call("owner", "POST", "/teams", {
      name: "Mixed",
      playerIds: [players[0]!.id, players[3]!.id],
    });
    const body = {
      name: "Shared",
      overs: 1,
      teamIds: [teams[0], third.body.id],
      batFirst: teams[0],
    };
    expect((await call("owner", "POST", "/matches", body)).status).toBe(400);
    expect(
      (
        await call("owner", "POST", "/matches", {
          ...body,
          allowSharedPlayers: true,
        })
      ).status,
    ).toBe(201);
  });

  it("creates two teams at once, or neither", async () => {
    const [a, b, c, d] = players.map((p) => p.id);
    const made = await call("owner", "POST", "/teams/multiple", {
      teams: [
        { name: "Reds", playerIds: [a, b], captain: a },
        { name: "Blues", playerIds: [c, d], captain: c },
      ],
    });
    expect(made.status).toBe(201);
    expect(made.body.teams.map((t: { name: string }) => t.name)).toEqual([
      "Reds",
      "Blues",
    ]);
    const count = await prisma.team.count();
    const bad = await call("owner", "POST", "/teams/multiple", {
      teams: [
        { name: "Greens", playerIds: [a] },
        { name: "Greys", playerIds: [newId()] },
      ],
    });
    expect(bad.status).toBe(400);
    expect(await prisma.team.count()).toBe(count);
    for (const t of made.body.teams)
      expect((await call("owner", "DELETE", `/teams/${t.id}`)).status).toBe(
        200,
      );
  });

  it("lets the teams and settings change until scoring starts", async () => {
    const id = (
      await call("owner", "POST", "/matches", {
        name: "Draft",
        overs: 1,
        teamIds: teams,
        batFirst: teams[0],
      })
    ).body.id;
    expect(
      (
        await call("owner", "PATCH", `/matches/${id}`, {
          teamIds: teams,
          batFirst: teams[1],
          overs: 3,
        })
      ).status,
    ).toBe(200);
    const saved = (await call("owner", "GET", `/matches/${id}`)).body;
    expect(saved.overs).toBe(3);
    expect(saved.teams.find((t: { batFirst: boolean }) => t.batFirst).id).toBe(
      teams[1],
    );
    expect(
      (await call("stranger", "PATCH", `/matches/${id}`, { overs: 5 })).status,
    ).toBe(404);
    expect((await call("owner", "DELETE", `/matches/${id}`)).status).toBe(200);
  });

  it("scores a match through sync", async () => {
    match = (
      await call("owner", "POST", "/matches", {
        name: "Final",
        overs: 1,
        teamIds: teams,
        batFirst: teams[0],
      })
    ).body.id;
    const op = { opId: "op-first-ball", balls: [ball(0, 4)] };
    expect((await sync("owner", op)).body).toEqual({
      revision: 1,
      hasEnded: false,
    });
    // The same operation again changes nothing.
    expect((await sync("owner", op)).body).toEqual({
      revision: 1,
      hasEnded: false,
    });
    expect((await sync("owner", { balls: [ball(0, 6)] })).body).toEqual({
      error: "conflict",
      revision: 1,
    });
    expect(
      (await sync("owner", { baseRevision: 1, fromSeq: 3, balls: [] })).status,
    ).toBe(400);
    expect(
      (
        await sync("owner", {
          baseRevision: 1,
          fromSeq: 1,
          balls: [ball(1, 1, { bowlerId: newId() })],
        })
      ).status,
    ).toBe(400);
    expect(
      (
        await sync("owner", {
          baseRevision: 1,
          fromSeq: 1,
          balls: [ball(1, 1, { innings: 1 })],
        })
      ).status,
    ).toBe(200);
    // Undo: replace from ball 1 with nothing.
    expect(
      (await sync("owner", { baseRevision: 2, fromSeq: 1 })).body.revision,
    ).toBe(3);
    // A super over nobody has reached.
    expect(
      (
        await sync("owner", {
          baseRevision: 3,
          fromSeq: 1,
          balls: [ball(1, 1, { innings: 2 })],
        })
      ).status,
    ).toBe(400);
  });

  it("lets only one of two simultaneous writes win", async () => {
    const both = await Promise.all(
      [1, 2].map((r) =>
        sync("owner", { baseRevision: 3, fromSeq: 1, balls: [ball(1, r)] }),
      ),
    );
    expect(both.map((r) => r.status).sort()).toEqual([200, 409]);
    expect(await prisma.ballEvent.count({ where: { matchId: match } })).toBe(2);
  });

  it("records a bowler's own catch as caught & bowled, and ends the match", async () => {
    const wicket = {
      kind: "CAUGHT",
      playerOutId: players[0]!.id,
      fielderId: players[2]!.id,
    };
    // Two-player sides are all out after one wicket; the chase then needs 6.
    const chase = {
      innings: 1,
      batsmanId: players[2]!.id,
      nonStrikerId: players[3]!.id,
      bowlerId: players[0]!.id,
    };
    const res = await sync("owner", {
      baseRevision: 4,
      fromSeq: 1,
      balls: [ball(1, 0, { wicket }), ball(2, 6, chase)],
    });
    expect(res.body).toEqual({ revision: 5, hasEnded: true });
    const saved = (await call("owner", "GET", `/matches/${match}`)).body;
    expect(saved.ballEvents[1].wicket).toEqual({
      kind: "CAUGHT_AND_BOWLED",
      playerOutId: players[0]!.id,
      fielderId: null,
    });
    expect(saved).not.toHaveProperty("lastOpId");
    const [t1, t2] = (
      await call("owner", "GET", "/teams?records=true&sort=asc")
    ).body.teams;
    expect([t1.record.lost, t2.record.won]).toEqual([1, 1]);
  });

  it("reports records, highlights, rivalries and profiles", async () => {
    const records = (await call("owner", "GET", "/records")).body;
    expect(
      records.find((r: { name: string }) => r.name === "Chitra").batting.sixes,
    ).toBe(1);
    expect(
      (
        await call(
          "owner",
          "GET",
          "/records?from=2001-01-01T00:00:00Z&to=2001-01-01T23:59:59Z",
        )
      ).body,
    ).toEqual([]);
    expect(
      (await call("owner", "GET", "/records/highlights")).body.highestChases[0]
        .target,
    ).toBe(5);
    // Every entry by default, zipped for whoever can read that.
    const get = (path: string, encoding = "") =>
      send("GET", path, {
        authorization: `Bearer ${people.owner!.token}`,
        ...(encoding && { "accept-encoding": encoding }),
      });
    const plain = await get("/records/highlights");
    const zipped = await get("/records/highlights", "gzip, br");
    expect(plain.headers.get("content-encoding")).toBeNull();
    expect(zipped.headers.get("content-encoding")).toBe("gzip");
    const all = await plain.text();
    expect(gunzipSync(Buffer.from(await zipped.arrayBuffer())).toString()).toBe(
      all,
    );
    expect(
      (await (await get("/records/highlights?limit=1")).json()).highestScores,
    ).toHaveLength(1);
    expect(JSON.parse(all).highestScores.length).toBeGreaterThan(1);
    expect(
      (await call("owner", "GET", `/rivalries?batsman=${players[0]!.id}`))
        .body[0],
    ).toMatchObject({ bowler: "Chitra", runs: 4, wickets: 1 });
    const profile = (
      await call("owner", "GET", `/players/${players[2]!.id}/profile`)
    ).body;
    expect(profile).toMatchObject({
      record: { potm: 1, matchesWon: 1 },
      wicketKinds: { CAUGHT_AND_BOWLED: 1 },
    });
    expect(
      (await call("owner", "GET", `/matches/${match}/context`)).body,
    ).toMatchObject({
      pairs: [],
      bests: { highestScore: null },
      before: { highestScore: null },
      caps: [],
    });
    const caps = (await call("owner", "GET", "/caps")).body;
    expect(
      caps.find((c: { id: string }) => c.id === players[2]!.id),
    ).toMatchObject({ runs: 6, wickets: 1 });
    const later = "2999-01-01T00:00:00Z";
    expect(
      (
        await call(
          "owner",
          "GET",
          `/teams?records=true&sort=asc&from=${later}`,
        )
      ).body.teams[0].record.played,
    ).toBe(0);
    // A match played after this one, which only counts for it up to a point.
    const next = (
      await call("owner", "POST", "/matches", {
        name: "Next",
        overs: 1,
        teamIds: teams,
        batFirst: teams[0],
      })
    ).body.id;
    const context = async (query: string) =>
      (await call("owner", "GET", `/matches/${next}/context${query}`)).body;
    const everything = await context("");
    expect(everything.bests.highestScore).not.toBeNull();
    expect(everything.before.highestScore).toEqual(everything.bests.highestScore);
    expect(everything.caps).not.toEqual([]);
    // That period was over before either was played.
    expect(
      (await context("?thenFrom=2001-01-01T00:00:00Z&thenTo=2001-02-01T00:00:00Z"))
        .caps,
    ).toEqual([]);
    const none = await context(`?from=${later}&thenFrom=${later}`);
    expect(none).toMatchObject({
      pairs: [],
      caps: [],
      bests: {
        highestScore: null,
        playerScore: everything.bests.playerScore,
        playerFigures: everything.bests.playerFigures,
      },
      before: { highestScore: null, playerScore: everything.before.playerScore },
    });
    expect((await call("owner", "DELETE", `/matches/${next}`)).status).toBe(
      200,
    );
    expect((await call("owner", "GET", `/caps?from=${later}`)).body).toEqual(
      [],
    );
    expect(
      (await call("owner", "GET", `/matches/${match}/context?from=nope`))
        .status,
    ).toBe(400);
    expect((await call("owner", "GET", "/me")).body.webUrl).toBe(
      "https://site.test",
    );
  });

  it("gives awards month by month, by the phone's calendar", async () => {
    const { byPeriod } = await import("./match-data");
    const periods = (capPeriod: string, zone: string) =>
      byPeriod(["2026-12-31T20:00:00.000Z", "2026-12-31T10:00:00.000Z", "2026-11-02T10:00:00.000Z"].map((createdAt) => ({ createdAt })), capPeriod, zone).map((p) => [p.period, p.matches.length]);
    // 20:00 in London is already January in India.
    expect(periods("MONTH", "Asia/Kolkata")).toEqual([["2027-01", 1], ["2026-12", 1], ["2026-11", 1]]);
    expect(periods("MONTH", "Nowhere/Land")).toEqual([["2026-12", 2], ["2026-11", 1]]);
    expect(periods("YEAR", "Europe/London")).toEqual([["2026", 3]]);
    expect(periods("ALL", "UTC")).toEqual([["ALL", 3]]);
  });

  it("keeps what the owner chose for the caps, for everyone who looks", async () => {
    const ref = `/settings?user=${people.owner!.code}`;
    expect((await call(null, "GET", ref)).body).toEqual({ capPeriod: "ALL" });
    expect(
      (await call("owner", "PATCH", "/settings", { capPeriod: "MONTH" })).body,
    ).toEqual({ capPeriod: "MONTH" });
    expect((await call(null, "GET", ref)).body).toEqual({ capPeriod: "MONTH" });
    // Sent with someone else's code, it's still one's own that changes.
    await call("stranger", "PATCH", ref, { capPeriod: "YEAR" });
    expect((await call("owner", "GET", "/settings")).body).toEqual({
      capPeriod: "MONTH",
    });
    expect((await call("stranger", "GET", "/settings")).body).toEqual({
      capPeriod: "YEAR",
    });
    expect(
      (await call("owner", "PATCH", "/settings", { capPeriod: "WEEK" })).status,
    ).toBe(400);
    expect((await call(null, "PATCH", ref, { capPeriod: "ALL" })).status).toBe(
      401,
    );
  });

  it("protects history", async () => {
    expect(
      (await call("owner", "DELETE", `/players/${players[0]!.id}`)).status,
    ).toBe(409);
    expect((await call("owner", "DELETE", `/teams/${teams[0]}`)).status).toBe(
      409,
    );
    expect(
      (await call("owner", "DELETE", `/players/${players[4]!.id}`)).status,
    ).toBe(200);
    expect(
      (
        await call("owner", "PATCH", `/matches/${match}`, {
          batFirst: teams[1],
        })
      ).status,
    ).toBe(400);
    expect(
      (await call("owner", "PATCH", `/matches/${match}`, { overs: 2 })).status,
    ).toBe(200);
  });

  it("share links read but never write; collaborators do both", async () => {
    const q = `?user=${people.owner!.code}`;
    expect((await call(null, "GET", `/matches/${match}${q}`)).status).toBe(200);
    expect((await call("stranger", "GET", `/matches/${match}`)).status).toBe(
      404,
    );
    expect(
      (await call("stranger", "GET", "/players?user=nosuch")).body.count,
    ).toBe(0);
    expect(
      (await call("stranger", "POST", `/players${q}`, { name: "Sneaky" }))
        .status,
    ).toBe(403);
    expect(
      (await call("stranger", "DELETE", `/matches/${match}${q}`)).status,
    ).toBe(403);

    const { token } = (await call("owner", "POST", "/collaborators/invite"))
      .body;
    expect((await call(null, "GET", `/invite/${token}`)).body).toMatchObject({
      ownerName: "owner Person",
      joined: false,
    });
    expect(
      (await call("helper", "POST", `/invite/${token}`)).body.ownerCode,
    ).toBe(people.owner!.code);
    expect(
      (await sync("helper", { baseRevision: 5, fromSeq: 3 }, q)).status,
    ).toBe(200);
    const listed = (await call("owner", "GET", "/matches?search=fin")).body;
    expect([listed.count, listed.matches[0].scoredByName]).toEqual([
      1,
      "helper",
    ]);
    const [member] = (await call("owner", "GET", "/collaborators")).body
      .collaborators;
    await call("owner", "DELETE", `/collaborators/${member.id}`);
    expect(
      (await call("helper", "POST", `/players${q}`, { name: "Late" })).status,
    ).toBe(403);
    await call("owner", "POST", "/collaborators/invite");
    expect((await call("helper", "POST", `/invite/${token}`)).status).toBe(404);
  });
});

describe("app sign-in", () => {
  const verifier = randomBytes(32).toString("base64url");
  const challenge = createHash("sha256").update(verifier).digest("base64url");
  const started = `app_sign_in=${challenge}`;
  const done = async (cookie: string, query = "") =>
    (
      await send("GET", `/mobile/done?challenge=${challenge}${query}`, {
        cookie,
      })
    ).headers.get("location")!;
  const codeFor = async (who: string) =>
    new URL(
      await done(`${started}; ${await websiteCookie(people[who]!.id)}`),
    ).searchParams.get("code");

  it("starts at Google, and always asks which account", async () => {
    const res = await send("GET", `/mobile/sign-in?challenge=${challenge}`);
    const google = new URL(res.headers.get("location")!);
    expect([
      res.status,
      google.host,
      google.searchParams.get("prompt"),
    ]).toEqual([302, "accounts.google.com", "select_account"]);
    expect(google.searchParams.get("redirect_uri")).toBe(
      "https://site.test/api/auth/callback/google",
    );
    const cookies = res.headers.getSetCookie();
    expect(
      cookies.some(
        (c) => c.startsWith(started) && /HttpOnly/.test(c) && /Secure/.test(c),
      ),
    ).toBe(true);
    expect(cookies.some((c) => c.includes("better-auth"))).toBe(true);
    expect((await send("GET", "/mobile/sign-in?challenge=short")).status).toBe(
      400,
    );
  });

  it("trades a code once, and only with the right secret", async () => {
    const code = await codeFor("owner");
    const { body } = await call(null, "POST", "/mobile/token", {
      code,
      verifier,
    });
    people.app = { ...people.owner!, token: body.token };
    expect((await call("app", "GET", "/me")).body.id).toBe(people.owner!.id);
    expect(
      (await call(null, "POST", "/mobile/token", { code, verifier })).status,
    ).toBe(400);

    const stolen = await codeFor("owner");
    expect(
      (
        await call(null, "POST", "/mobile/token", {
          code: stolen,
          verifier: "x".repeat(43),
        })
      ).status,
    ).toBe(400);
    expect(
      (await call(null, "POST", "/mobile/token", { code: stolen, verifier }))
        .status,
    ).toBe(400);
  });

  it("gives no code without a session, or for a sign-in that wasn't started here", async () => {
    const failed = "ballbyball://auth?error=sign_in_failed";
    const cookie = await websiteCookie(people.owner!.id);
    expect(await done(started)).toBe(failed);
    expect(await done(cookie)).toBe(failed);
    expect(await done(`app_sign_in=${"x".repeat(43)}; ${cookie}`)).toBe(failed);
    expect(await done(`${started}; ${cookie}`, "&error=access_denied")).toBe(
      failed,
    );
  });

  it("keeps website and app sessions apart", async () => {
    const token = `web-${randomBytes(16).toString("hex")}`;
    await prisma.session.create({
      data: {
        sessionToken: token,
        userId: people.owner!.id,
        expires: new Date(Date.now() + 60_000),
      },
    });
    expect(
      (await send("GET", "/me", { authorization: `Bearer ${token}` })).status,
    ).toBe(401);
    expect(
      (
        await send("GET", "/me", {
          cookie: await websiteCookie(people.owner!.id),
        })
      ).status,
    ).toBe(401);
  });

  it("ends old sessions, renews used ones, and signs out", async () => {
    const token = await createAppSession(people.stranger!.id);
    const at = { where: { sessionToken: token } };
    people.phone = { ...people.stranger!, token };
    await prisma.session.update({
      ...at,
      data: { expires: new Date(Date.now() + 5 * 86_400_000) },
    });
    expect((await call("phone", "GET", "/me")).status).toBe(200);
    expect(
      (await prisma.session.findUniqueOrThrow(at)).expires.getTime(),
    ).toBeGreaterThan(Date.now() + 50 * 86_400_000);
    await prisma.session.update({
      ...at,
      data: { expires: new Date(Date.now() - 1000) },
    });
    expect((await call("phone", "GET", "/me")).status).toBe(401);
    people.phone.token = await createAppSession(people.stranger!.id);
    expect((await call("phone", "POST", "/auth/sign-out", {})).status).toBe(
      200,
    );
    expect((await call("phone", "GET", "/me")).status).toBe(401);
  });

  it("has no development sign-in unless it's turned on", async () => {
    expect((await call(null, "POST", "/dev/sign-in")).status).toBe(404);
  });

  it("answers bad ids and paths without falling over", async () => {
    expect((await call("owner", "GET", "/matches/nope")).status).toBe(404);
    expect((await call("owner", "GET", "/rivalries?player=nope")).status).toBe(
      400,
    );
    expect((await call("owner", "GET", "/nothing/here")).status).toBe(404);
    expect((await call("owner", "POST", "/players")).status).toBe(400);
  });

  it("deletes the account and everything on it, only when confirmed", async () => {
    // Something of someone else's that this account scored must stay.
    const kept = await prisma.match.create({
      data: {
        userId: people.stranger!.id,
        name: "Kept",
        overs: 1,
        scoredById: people.owner!.id,
      },
    });
    expect(
      (await call("owner", "DELETE", "/me", { confirm: "yes" })).status,
    ).toBe(400);
    expect(
      (await call("owner", "DELETE", "/me", { confirm: "DELETE" })).status,
    ).toBe(200);
    expect((await call("app", "GET", "/me")).status).toBe(401);
    const mine = { where: { userId: people.owner!.id } };
    expect(
      await Promise.all([
        prisma.match.count(mine),
        prisma.player.count(mine),
        prisma.team.count(mine),
        prisma.ballEvent.count(),
        prisma.teamPlayer.count(),
        prisma.matchTeam.count(),
        prisma.session.count(mine),
        prisma.collaboratorInvite.count({
          where: { ownerId: people.owner!.id },
        }),
      ]),
    ).toEqual([0, 0, 0, 0, 0, 0, 0, 0]);
    expect(
      (await prisma.match.findUniqueOrThrow({ where: { id: kept.id } }))
        .scoredById,
    ).toBeNull();
    expect((await call("stranger", "GET", "/me")).status).toBe(200);
  });
});

describe("game-day changes", () => {
  const who = "stranger"; // A profile with nothing else in it.
  const NAMES = ["A1", "A2", "A3", "B1", "B2", "B3", "New"];
  const id: Record<string, string> = {};
  let teamA: string;
  let teamB: string;
  type Team = { id: string; players: { id: string; name: string }[] };

  const at = (names: string[]) => names.map((n) => id[n]!);
  const ball = (seq: number, innings: number, bat: string, non: string, bowl: string, runs = 1) => ({
    seq, innings, batsmanId: id[bat], nonStrikerId: id[non], bowlerId: id[bowl], runs,
  });
  const start = async (name: string) =>
    (
      await call(who, "POST", "/matches", { name, overs: 1, teamIds: [teamA, teamB], batFirst: teamA })
    ).body.id as string;
  const score = (match: string, baseRevision: number, balls: { seq: number }[], lineup = {}) =>
    call(who, "POST", `/matches/${match}/sync`, {
      opId: randomBytes(8).toString("hex"), baseRevision, fromSeq: balls[0]?.seq ?? 0, balls, lineup,
    });
  const over = (innings: 0 | 1) =>
    Array.from({ length: 6 }, (_, i) =>
      innings ? ball(6 + i, 1, "B1", "B2", "A1", 0) : ball(i, 0, "A1", "A2", "B1", 2),
    );
  const names = (teams: Team[], team: string) =>
    teams.find((t) => t.id === team)!.players.map((p) => p.name);
  const squad = async (match: string, team: string) =>
    names((await call(who, "GET", `/matches/${match}`)).body.teams, team);
  const roster = async (team: string) => names((await call(who, "GET", "/teams")).body.teams, team);
  const setRoster = (team: string, players: string[]) =>
    call(who, "PATCH", `/teams/${team}`, { name: team === teamA ? "As" : "Bs", playerIds: at(players) });
  /** As matches were stored before they had squads. */
  const forget = (match: string) =>
    prisma.$runCommandRaw({
      update: "matchTeams",
      updates: [{ q: { matchId: { $oid: match } }, u: { $unset: { playerIds: "" } }, multi: true }],
    });
  const webHistory = async () => {
    const { loadHistory } = await import("@/lib/server/history");
    const { unpackHistory } = await import("@/lib/history/format");
    return unpackHistory(await loadHistory(people[who]!.id)).matches;
  };

  beforeAll(async () => {
    if (!url) return;
    const made = await call(who, "POST", "/players/multiple", { names: NAMES });
    for (const p of made.body.players) id[p.name] = p.id;
    const teams = await call(who, "POST", "/teams/multiple", {
      teams: [
        { name: "As", playerIds: at(["A1", "A2", "A3"]), captain: id.A1 },
        { name: "Bs", playerIds: at(["B1", "B2", "B3"]) },
      ],
    });
    [teamA, teamB] = teams.body.teams.map((t: { id: string }) => t.id);
  });

  it("leaves matches already played alone when a team changes", async () => {
    const played = await start("Last week");
    expect((await score(played, 0, [...over(0), ...over(1)])).body.hasEnded).toBe(true);
    const old = await start("From before squads");
    await score(old, 0, [...over(0), ...over(1)]);
    await forget(old);
    const before = (await call(who, "GET", "/records")).body;

    expect((await setRoster(teamA, ["A3", "New"])).status).toBe(200);
    for (const match of [played, old]) expect(await squad(match, teamA)).toEqual(["A1", "A2", "A3"]);
    expect(await roster(teamA)).toEqual(["A3", "New"]);
    expect((await call(who, "GET", "/records")).body).toEqual(before);
    expect((await webHistory()).map((m) => m.teams[0].players.map((p) => p.name))).toEqual([
      ["A1", "A2", "A3"],
      ["A1", "A2", "A3"],
    ]);
    // No longer on any team, with everything they did still there.
    const profile = (await call(who, "GET", `/players/${id.A1}/profile`)).body;
    expect(profile.matches).toHaveLength(2);
    await setRoster(teamA, ["A1", "A2", "A3"]);
  });

  it("repairs a match whose player was already taken off the team", async () => {
    const match = await start("Today");
    await score(match, 0, [ball(0, 0, "A1", "A2", "B1"), ball(1, 0, "A2", "A1", "B1")]);
    await forget(match);
    // What the server did until now: the roster replaced, and nothing else.
    await prisma.teamPlayer.deleteMany({ where: { teamId: teamA, playerId: id.A1 } });
    await prisma.teamPlayer.create({ data: { teamId: teamA, playerId: id.New! } });

    const { teams } = (await call(who, "GET", `/matches/${match}`)).body;
    expect(names(teams, teamA).sort()).toEqual(["A1", "A2", "A3", "New"]);
    const { findMatch } = await import("@/lib/server/match");
    const web = await findMatch(match, people[who]!.id);
    expect(web!.teams[0].players.map((p) => p.name)).toContain("A1");
    // And it can still be scored, with the one who left and the one who came.
    expect((await score(match, 1, [ball(2, 0, "New", "A1", "B1")])).status).toBe(200);
    await call(who, "DELETE", `/matches/${match}`);
    await setRoster(teamA, ["A1", "A2", "A3"]);
  });

  it("takes someone joining and someone leaving during the match", async () => {
    const match = await start("Joining");
    const lineup = { strikerId: id.A1, nonStrikerId: id.A2, bowlerId: id.B1 };
    await score(match, 0, [ball(0, 0, "A1", "A2", "B1")], lineup);
    // A3 never turned up, and A1 is at the crease so stays whatever is sent.
    const save = await call(who, "PATCH", `/matches/${match}/squads`, {
      teams: [{ id: teamA, playerIds: at(["A2", "New"]) }],
    });
    expect(save.status).toBe(200);
    expect((await squad(match, teamA)).sort()).toEqual(["A1", "A2", "New"]);
    expect(await roster(teamA)).toEqual(["A2", "New"]);
    expect(await squad(match, teamB)).toEqual(["B1", "B2", "B3"]);

    // A1 left the team: a later change to this match doesn't put them back.
    await call(who, "PATCH", `/matches/${match}/squads`, {
      teams: [{ id: teamA, playerIds: [...at(["A1", "A2", "New", "A3"])] }],
    });
    expect(await roster(teamA)).toEqual(["A2", "New", "A3"]);
    await call(who, "DELETE", `/matches/${match}`);
    await setRoster(teamA, ["A1", "A2", "A3"]);
  });

  it("swaps players to level the sides, before and after they've played", async () => {
    const match = await start("Swap");
    const lineup = { strikerId: id.A1, nonStrikerId: id.A2, bowlerId: id.B1 };
    await score(match, 0, [ball(0, 0, "A1", "A2", "B1")], lineup);
    const next = await start("Next game");
    const { status } = await call(who, "PATCH", `/matches/${match}/squads`, {
      teams: [
        { id: teamA, playerIds: at(["A1", "B3"]) },
        { id: teamB, playerIds: at(["B1", "B2", "A3", "A2"]) },
      ],
    });
    expect(status).toBe(200);
    // A2 batted for the As, so counts for both here. A3 and B3 simply changed sides.
    expect((await squad(match, teamA)).sort()).toEqual(["A1", "A2", "B3"]);
    expect((await squad(match, teamB)).sort()).toEqual(["A2", "A3", "B1", "B2"]);
    expect((await call(who, "GET", `/matches/${match}`)).body.allowSharedPlayers).toBe(true);
    // The teams, and the game still to start, have them on one side only.
    expect((await roster(teamA)).sort()).toEqual(["A1", "B3"]);
    expect((await squad(next, teamA)).sort()).toEqual(["A1", "B3"]);
    expect((await squad(next, teamB)).sort()).toEqual(["A2", "A3", "B1", "B2"]);
    expect((await call(who, "GET", `/matches/${next}`)).body.allowSharedPlayers).toBe(false);

    // A swap made by mistake can be undone, with A2 still at the crease for the As.
    const put = (players: string[]) =>
      call(who, "PATCH", `/matches/${match}/squads`, { teams: [{ id: teamB, playerIds: at(players) }] });
    await put(["B1", "B2", "A3"]);
    expect((await squad(match, teamB)).sort()).toEqual(["A3", "B1", "B2"]);
    expect((await squad(match, teamA)).sort()).toEqual(["A1", "A2", "B3"]);
    expect((await roster(teamA)).sort()).toEqual(["A1", "A2", "B3"]);
    expect((await roster(teamB)).sort()).toEqual(["A3", "B1", "B2"]);
  });

  it("takes balls for someone swapped out on another phone, but not a stranger's player", async () => {
    await setRoster(teamA, ["A1", "A2", "A3"]);
    await setRoster(teamB, ["B1", "B2", "B3"]);
    const match = await start("Offline");
    await call(who, "PATCH", `/matches/${match}/squads`, { teams: [{ id: teamA, playerIds: at(["A1", "A2"]) }] });
    expect((await score(match, 0, [ball(0, 0, "A3", "A1", "B1")])).status).toBe(200);
    expect(await squad(match, teamA)).toContain("A3");
    const foreign = { ...ball(1, 0, "A1", "A3", "B1"), batsmanId: newId() };
    expect((await score(match, 1, [foreign])).status).toBe(400);
    const edit = (body: object, by = who) => call(by, "PATCH", `/matches/${match}/squads`, body);
    expect((await edit({ teams: [{ id: teamA, playerIds: [newId()] }] })).status).toBe(400);
    expect((await edit({ teams: [{ id: teamA, playerIds: [] }] })).status).toBe(400);
    expect((await edit({ teams: [{ id: newId(), playerIds: at(["A1"]) }] })).status).toBe(400);
    expect((await edit({ teams: [{ id: teamA, playerIds: at(["A1"]) }] }, "helper")).status).toBe(404);
  });

  it("gives a player's page for a time, or for their own latest matches", async () => {
    await setRoster(teamA, ["A1", "A2", "A3"]);
    await setRoster(teamB, ["B1", "B2", "B3"]);
    const played = await start("With A3");
    await score(played, 0, [...over(0), ...over(1)]);
    await setRoster(teamA, ["A1", "A2"]);
    const without = await start("Without A3");
    await score(without, 0, [...over(0), ...over(1)]);
    const page = async (q: string) => (await call(who, "GET", `/players/${id.A3}/profile?${q}`)).body.matches.map((m: { name: string }) => m.name);
    expect(await page("matches=1")).toEqual(["With A3"]);
    expect(await page("to=2001-01-01T00:00:00Z")).toEqual([]);
    expect(await page("from=2001-01-01T00:00:00Z")).toEqual(await page(""));
    // B1 batted for the side that lost.
    const records = (await call(who, "GET", "/records?matches=1")).body as { name: string; potm: number; fighter: number }[];
    expect(records.filter((r) => r.potm).map((r) => r.name)).toEqual(["A1"]);
    expect(records.filter((r) => r.fighter)).toHaveLength(1);
  });

  it("changes the captain with the squad, and drops one who leaves", async () => {
    await setRoster(teamA, ["A1", "A2", "A3"]);
    const match = await start("Captains");
    const captain = async () => (await call(who, "GET", `/matches/${match}`)).body.teams.find((t: Team) => t.id === teamA).captain;
    const save = (players: string[], captain?: string | null) =>
      call(who, "PATCH", `/matches/${match}/squads`, { teams: [{ id: teamA, playerIds: at(players), captain }] });
    await save(["A1", "A2", "A3"], id.A2);
    expect(await captain()).toBe(id.A2);
    await save(["A1", "A2"]);
    expect(await captain()).toBe(id.A2);
    await save(["A1", "A3"]);
    expect(await captain()).toBe(null);
  });
});
