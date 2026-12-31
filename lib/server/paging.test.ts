import { describe, expect, it } from "vitest";

import { MAX_PAGE_SIZE, pagingOf } from "./paging";

const paging = (query: string, size?: number) => pagingOf(new URLSearchParams(query), size);

describe("pagingOf", () => {
  it("turns a page into skip and take", () => {
    expect(paging("page=3&pageSize=20")).toEqual({ skip: 40, take: 20 });
    expect(paging("page=2", 10)).toEqual({ skip: 10, take: 10 });
  });

  it("returns everything when no size is asked for", () => {
    expect(paging("")).toEqual({});
    expect(paging("page=2")).toEqual({});
  });

  it("keeps odd values within bounds", () => {
    expect(paging("pageSize=100000")).toEqual({ skip: 0, take: MAX_PAGE_SIZE });
    expect(paging("page=-4&pageSize=-5")).toEqual({ skip: 0, take: 1 });
    expect(paging("page=x&pageSize=x", 10)).toEqual({ skip: 0, take: 10 });
    expect(paging("page=Infinity&pageSize=Infinity").take).toBe(MAX_PAGE_SIZE);
  });
});
