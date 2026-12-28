import { describe, expect, it } from "vitest";

import { sanitize } from "./sanitize";

describe("sanitize", () => {
  it("hides invite tokens in urls and paths", () => {
    expect(sanitize("https://x.com/invite/abc-123?a=1")).toBe(
      "https://x.com/invite/[token]?a=1",
    );
    expect(sanitize("/invite/abc")).toBe("/invite/[token]");
  });

  it("hides share codes and search text, keeping other params", () => {
    expect(sanitize("https://x.com/records?tab=mvp&u=k3x&search=Ravi#top")).toBe(
      "https://x.com/records?tab=mvp&u=[hidden]&search=[hidden]#top",
    );
    expect(sanitize("/matches?user=k3x&utm_source=wa")).toBe(
      "/matches?user=[hidden]&utm_source=wa",
    );
  });

  it("reaches nested values and leaves the rest alone", () => {
    const at = new Date(0);
    expect(
      sanitize({ n: 1, at, none: null, list: [{ url: "/invite/abc" }] }),
    ).toEqual({ n: 1, at, none: null, list: [{ url: "/invite/[token]" }] });
  });
});
