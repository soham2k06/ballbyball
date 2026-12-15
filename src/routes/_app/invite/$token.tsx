import { createFileRoute } from "@tanstack/react-router";

import InviteCard from "@/features/collaborators/invite-card";

/** Landing page of an invite link: sign in, then join the owner's profile as a scorer. */
export const Route = createFileRoute("/_app/invite/$token")({
  head: () => ({
    meta: [
      { title: "Invite to score - BallByBall" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Page,
});

function Page() {
  const { token } = Route.useParams();
  return <InviteCard token={token} />;
}
