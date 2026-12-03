// FILE: _chat.bots.index.tsx
// Purpose: Registers the Bots page under the shared chat shell.
// Layer: Route
// Exports: Route

import { createFileRoute } from "@tanstack/react-router";

import { BotsHomeScreen } from "~/components/bots/BotsHomeScreen";

export const Route = createFileRoute("/_chat/bots/")({
  component: BotsHomeScreen,
});
