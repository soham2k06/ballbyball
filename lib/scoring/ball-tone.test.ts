import { describe, expect, it } from "vitest";

import { ballTone } from "./rules";

describe("ballTone", () => {
  it("colours every 4 and 6, extras included", () => {
    expect(ballTone({ runs: 4, extra: null, wicket: null })).toBe("four");
    expect(ballTone({ runs: 4, extra: "WIDE", wicket: null })).toBe("four");
    expect(ballTone({ runs: 4, extra: "BYE", wicket: null })).toBe("four");
    expect(ballTone({ runs: 4, extra: "NO_BALL", wicket: null })).toBe("four");
    expect(ballTone({ runs: 6, extra: null, wicket: null })).toBe("six");
    expect(ballTone({ runs: 6, extra: "NO_BALL", wicket: null })).toBe("six");
  });

  it("puts wickets first, but not retirements", () => {
    expect(ballTone({ runs: 4, extra: null, wicket: { kind: "RUN_OUT", playerOutId: "a" } })).toBe("wicket");
    expect(ballTone({ runs: 0, extra: null, wicket: { kind: "RETIRED_HURT", playerOutId: "a" } })).toBe("extra");
  });

  it("leaves other balls plain", () => {
    expect(ballTone({ runs: 0, extra: null, wicket: null })).toBe("dot");
    expect(ballTone({ runs: 2, extra: null, wicket: null })).toBe("runs");
    expect(ballTone({ runs: 1, extra: "WIDE", wicket: null })).toBe("extra");
  });
});
