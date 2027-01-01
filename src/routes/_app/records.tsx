import { createFileRoute } from "@tanstack/react-router";

import RecordsList from "@/features/records/records-list";

export const Route = createFileRoute("/_app/records")({
  head: () => ({
    meta: [
      { title: "Records | Ballbyball" },
      { name: "description", content: "Player records" },
    ],
  }),
  component: RecordsList,
});
