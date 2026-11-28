import { createFileRoute, redirect } from "@tanstack/react-router";

/** Call review now lives inside the Training Hub's AI Sales Coach tab. */
export const Route = createFileRoute("/_authenticated/portal/coach/")({
  beforeLoad: () => {
    throw redirect({ to: "/portal/training", search: { tab: "practice" } });
  },
});
