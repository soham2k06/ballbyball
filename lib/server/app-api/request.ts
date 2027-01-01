import type { z } from "zod";

import prisma from "@/lib/db/prisma";
import { HttpError } from "@/lib/server/http";
import { resolveUserRef } from "@/lib/server/user-ref";
import { canWrite } from "@/lib/server/write-access";
import { isObjectId } from "@/lib/user-code";

import { sessionUser } from "./session";

/** An answer with status 201. */
export class Created {
  constructor(public body: unknown) {}
}

/** Method, path (`:name` is a parameter) and handler. The handler returns JSON data, a JSON string, or a Response. */
export type AppRoute = [
  method: "GET" | "POST" | "PATCH" | "DELETE",
  path: string,
  handler: (req: AppRequest) => Promise<unknown>,
];

/** One request from an app, with everything the handlers ask of it. */
export class AppRequest {
  private url: URL;

  constructor(
    public raw: Request,
    private params: Record<string, string>,
  ) {
    this.url = new URL(raw.url);
  }

  param(name: string) {
    return this.params[name];
  }

  /** The `:id` in the path. Prisma throws on anything that isn't an ObjectId. */
  id() {
    if (!isObjectId(this.params.id)) throw new HttpError(404, "Not found");
    return this.params.id;
  }

  query(name: string) {
    return this.url.searchParams.get(name) || undefined;
  }

  queryId(name: string) {
    const value = this.query(name);
    if (value && !isObjectId(value)) throw new HttpError(400, `Bad ${name}`);
    return value;
  }

  async body<S extends z.ZodType>(schema: S): Promise<z.infer<S>> {
    const parsed = schema.safeParse(
      await this.raw.json().catch(() => undefined),
    );
    if (!parsed.success)
      throw new HttpError(
        400,
        parsed.error.issues[0]?.message ?? "Invalid input",
      );
    return parsed.data;
  }

  /** `page` and `pageSize` as Prisma's skip and take. */
  paging(defaultSize?: number): { take?: number; skip?: number } {
    const size = Number(this.query("pageSize")) || defaultSize;
    if (!size) return {};
    const take = Math.min(Math.max(Math.trunc(size), 1), 100);
    const page = Math.max(Math.trunc(Number(this.query("page")) || 1), 1);
    return { take, skip: (page - 1) * take };
  }

  /** A moment. The app works them out, so days are the phone's. */
  moment(name: string) {
    const value = this.query(name);
    if (value === undefined) return undefined;
    const date = new Date(value);
    if (Number.isNaN(+date)) throw new HttpError(400, `Bad ${name}`);
    return date;
  }

  /** `from` and `to`, both included. */
  dateRange() {
    const gte = this.moment("from");
    const lte = this.moment("to");
    return gte || lte ? { gte, lte } : undefined;
  }

  /** The signed-in user's id, or null. */
  viewer() {
    return sessionUser(this.raw);
  }

  async user() {
    const id = await this.viewer();
    if (!id) throw new HttpError(401, "Unauthorized");
    return id;
  }

  /** Whose data a read is for: the `?user=` ref, else the signed-in user. */
  async owner() {
    return (await resolveUserRef(this.query("user"))) ?? (await this.user());
  }

  /** Whose profile a write goes to, and who makes it. Same rule as `getWriteAccess`, for bearer tokens. */
  async writeAccess() {
    const actorId = await this.user();
    const ownerId = (await resolveUserRef(this.query("user"))) ?? actorId;
    if (!(await canWrite(ownerId, actorId)))
      throw new HttpError(403, "You can't edit this profile");
    return { ownerId, actorId };
  }
}

/** `names`, each with " (1)", " (2)", ... when the owner or an earlier one in the list has it. */
export async function uniqueNames(
  model: "player" | "team",
  names: string[],
  userId: string,
) {
  const args = { where: { userId }, select: { name: true } };
  const existing =
    model === "player"
      ? await prisma.player.findMany(args)
      : await prisma.team.findMany(args);
  const taken = new Set(existing.map((e) => e.name.trim().toLowerCase()));
  return names.map((base) => {
    let name = base;
    for (let n = 1; taken.has(name.toLowerCase()); n++) name = `${base} (${n})`;
    taken.add(name.toLowerCase());
    return name;
  });
}
