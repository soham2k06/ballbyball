import { describe, expect, it } from "vitest";

import { withOwner } from "./owner-url";

describe("withOwner", () => {
  it("adds the owner ref, or leaves the URL alone on your own profile", () => {
    expect(withOwner("/api/teams", "abc123")).toBe("/api/teams?user=abc123");
    expect(withOwner("/api/teams?page=2", "abc123")).toBe(
      "/api/teams?page=2&user=abc123",
    );
    expect(withOwner("/api/teams", null)).toBe("/api/teams");
    expect(withOwner("/api/teams", undefined)).toBe("/api/teams");
  });
});
