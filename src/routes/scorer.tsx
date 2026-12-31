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
    <div className="flex h-dvh w-full flex-col items-center overflow-y-auto">
      <div className="my-auto w-full pb-4">
        <div className="flex h-full w-full items-center justify-center">
          <ScorerLayout />
        </div>
      </div>
      <Footer />
    </div>
  );
}
