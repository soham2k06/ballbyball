import { createFileRoute } from "@tanstack/react-router";

import prisma from "@/lib/db/prisma";
import { isSuperAdmin } from "@/lib/server/super-admin";

export const Route = createFileRoute("/api/super-admin/")({
  server: {
    handlers: {
      GET: async () => {
        if (!isSuperAdmin())
          return Response.json({ error: "Unauthorized" }, { status: 401 });

        const [
          totalUsers,
          totalMatches,
          totalPlayers,
          totalTeams,
          totalBallEvents,
        ] = await Promise.all([
          prisma.user.count(),
          prisma.match.count(),
          prisma.player.count(),
          prisma.team.count(),
          prisma.ballEvent.count(),
        ]);

        return Response.json({
          totals: {
            users: totalUsers,
            matches: totalMatches,
            players: totalPlayers,
            teams: totalTeams,
            ballEvents: totalBallEvents,
          },
        });
      },
    },
  },
});
