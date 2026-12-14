import prisma from "@/lib/db/prisma";

/**
 * The `order` for the user's next new player, so it lands at the end of the
 * list. Players without an order sort first in Mongo, so leaving it unset
 * would put the new player at the top.
 */
export async function nextPlayerOrder(userId: string) {
  const { _max } = await prisma.player.aggregate({
    where: { userId },
    _max: { order: true },
  });
  return (_max.order ?? -1) + 1;
}
