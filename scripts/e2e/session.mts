// Creates (or removes) a login session for end-to-end tests. Dev database only.
//
//   npx tsx --env-file=.env scripts/e2e/session.mts create <tokenFile>
//   npx tsx --env-file=.env scripts/e2e/session.mts delete <tokenFile>
import { createHmac, randomBytes } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";

import { MongoClient, ObjectId } from "mongodb";

const [cmd, tokenFile] = process.argv.slice(2);
const url = process.env.DATABASE_URL!;
const dbName = new URL(url).pathname.slice(1);
if (dbName !== "ballbyball-dev") throw new Error(`Refusing to run against "${dbName}"`);

const client = await MongoClient.connect(url);
const db = client.db(dbName);
try {
  if (cmd === "create") {
    // The user with the most matches is the one whose data we test against.
    const [top] = await db
      .collection("matches")
      .aggregate([{ $group: { _id: "$userId", n: { $sum: 1 } } }, { $sort: { n: -1 } }, { $limit: 1 }])
      .toArray();
    const token = `e2e-${randomBytes(24).toString("hex")}`;
    await db.collection("sessions").insertOne({
      sessionToken: token,
      userId: new ObjectId(String(top._id)),
      expires: new Date(Date.now() + 6 * 3600_000),
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    // Better Auth expects `<token>.<base64 HMAC-SHA256(secret, token)>`.
    const secret = process.env.BETTER_AUTH_SECRET;
    if (!secret) throw new Error("BETTER_AUTH_SECRET must match the running server");
    const signature = createHmac("sha256", secret).update(token).digest("base64");
    const cookie = `better-auth.session_token=${encodeURIComponent(`${token}.${signature}`)}`;
    writeFileSync(tokenFile, JSON.stringify({ token, cookie, userId: String(top._id) }));
    console.log(`session created for user ${top._id} (${top.n} matches)`);
  } else if (cmd === "delete") {
    const { token } = JSON.parse(readFileSync(tokenFile, "utf8"));
    const r = await db.collection("sessions").deleteOne({ sessionToken: token });
    console.log(`session deleted: ${r.deletedCount}`);
  } else throw new Error("usage: create|delete <tokenFile>");
} finally {
  await client.close();
}
