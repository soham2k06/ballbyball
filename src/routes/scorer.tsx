import { createFileRoute } from "@tanstack/react-router";

import Footer from "@/components/footer";

import ScorerLayout from "@/features/match/scorer/instant-layout";

export const Route = createFileRoute("/scorer")({
  head: () => ({
    meta: [
      { title: "Instant scoring - BallByBall" },
      {
        name: "description",
        content:
          "Experience seamless cricket scoring with BallByBall's Main Scorer Page. Instantly input scores, view real-time updates, and access detailed analytics. Keep every match memorable and accurate with our comprehensive scoring tools. Sign in and start scoring for free today!",
      },
    ],
  }),
  component: Scorer,
});

function Scorer() {
  return (
    <div>
      <ScorerLayout />
      <Footer />
    </div>
  );
}
