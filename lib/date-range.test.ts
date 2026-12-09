import { describe, expect, it } from "vitest";

import { formatDateRange, parseDateRange } from "./date-range";

describe("date range param", () => {
  it("single day covers the whole day", () => {
    const r = parseDateRange("2026-04-22")!;
    expect(r.from.getDate()).toBe(22);
    expect(r.to.getDate()).toBe(22);
    expect(r.to.getHours()).toBe(23);
  });
  it("range is inclusive and order-independent", () => {
    const a = parseDateRange("2026-04-01..2026-04-22")!;
    const b = parseDateRange("2026-04-22..2026-04-01")!;
    expect(a).toEqual(b);
    expect(a.from.getDate()).toBe(1);
    expect(a.to.getDate()).toBe(22);
  });
  it("rejects junk", () => {
    expect(parseDateRange("nope")).toBeNull();
    expect(parseDateRange("")).toBeNull();
    expect(parseDateRange(null)).toBeNull();
  });
  it("formats one day without a range", () => {
    expect(formatDateRange(new Date(2026, 3, 22))).toBe("2026-04-22");
    expect(formatDateRange(new Date(2026, 3, 1), new Date(2026, 3, 22))).toBe(
      "2026-04-01..2026-04-22",
    );
  });
});
