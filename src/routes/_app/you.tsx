import { createFileRoute } from "@tanstack/react-router";

import You from "@/features/you";

export const Route = createFileRoute("/_app/you")({
  head: () => ({ meta: [{ title: "You - BallByBall" }] }),
  component: You,
});
