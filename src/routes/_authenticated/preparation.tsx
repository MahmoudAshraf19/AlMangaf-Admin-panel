import { createFileRoute } from "@tanstack/react-router";
import { KdsBoard } from "@/components/kds-board";

export const Route = createFileRoute("/_authenticated/preparation")({
  component: () => <KdsBoard department="preparation" />,
});
