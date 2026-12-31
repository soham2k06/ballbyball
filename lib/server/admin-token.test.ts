import { describe, expect, it } from "vitest";

import {
  ADMIN_SESSION_SECONDS,
  createAdminToken,
  isAdminPassword,
  isAdminToken,
} from "./admin-token";

const SECRET = "test-secret";
const NOW = 1_800_000_000_000;

describe("admin token", () => {
  it("accepts its own token until it expires", () => {
    const token = createAdminToken(SECRET, NOW);
    const end = NOW + ADMIN_SESSION_SECONDS * 1000;
    expect(isAdminToken(token, SECRET, NOW)).toBe(true);
    expect(isAdminToken(token, SECRET, end - 1)).toBe(true);
    expect(isAdminToken(token, SECRET, end)).toBe(false);
  });

  it("refuses made-up, altered and missing tokens", () => {
    const [expires, signature] = createAdminToken(SECRET, NOW).split(".");
    for (const token of [
      undefined,
      "",
      "1",
      `${expires}.`,
      `${expires}.x`,
      `${Number(expires) + 1}.${signature}`,
    ])
      expect(isAdminToken(token, SECRET, NOW)).toBe(false);
  });

  it("refuses everything signed with another secret, or without one set", () => {
    const token = createAdminToken("other", NOW);
    expect(isAdminToken(token, SECRET, NOW)).toBe(false);
    expect(isAdminToken(createAdminToken("", NOW), "", NOW)).toBe(false);
  });

  it("checks the password", () => {
    expect(isAdminPassword(SECRET, SECRET)).toBe(true);
    expect(isAdminPassword("wrong", SECRET)).toBe(false);
    expect(isAdminPassword("", "")).toBe(false);
  });
});
