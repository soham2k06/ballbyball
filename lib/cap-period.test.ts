import { describe, expect, it } from "vitest";

import { capPeriodDate, toCapPeriod } from "./cap-period";

describe("cap period", () => {
  it("covers every match unless something else was chosen", () => {
    expect([undefined, null, "", "WEEK", "MONTH"].map(toCapPeriod)).toEqual(["ALL", "ALL", "ALL", "ALL", "MONTH"]);
    expect(capPeriodDate("ALL")).toBeNull();
  });

  it("runs from the first day to the last", () => {
    const today = new Date(2028, 1, 1);
    expect(capPeriodDate("MONTH", today)).toBe("2028-02-01..2028-02-29");
    expect(capPeriodDate("YEAR", today)).toBe("2028-01-01..2028-12-31");
  });
});
