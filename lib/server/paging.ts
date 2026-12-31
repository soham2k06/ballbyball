/** The most rows one page may ask for, so a hand-made URL can't pull a whole profile. */
export const MAX_PAGE_SIZE = 100;

/** `page` and `pageSize` as Prisma's skip and take. Empty (everything) with neither a size nor a default. */
export function pagingOf(
  params: URLSearchParams,
  defaultSize?: number,
): { skip?: number; take?: number } {
  const size = Math.trunc(Number(params.get("pageSize"))) || defaultSize;
  if (!size) return {};
  const take = Math.min(Math.max(size, 1), MAX_PAGE_SIZE);
  const page = Math.min(Math.max(Math.trunc(Number(params.get("page"))) || 1, 1), 1_000_000);
  return { skip: (page - 1) * take, take };
}
