// FILE: _chat.bots.$botId.tsx
// Purpose: Registers a DJL Bot's settings page under the shared chat shell.
// Layer: Route
// Exports: Route

import { BotId } from "@djl/contracts";
import { createFileRoute } from "@tanstack/react-router";

import { BotSettingsScreen } from "~/components/bots/BotSettingsScreen";

function BotSettingsRoute() {
  const { botId } = Route.useParams();
  return <BotSettingsScreen botId={BotId.makeUnsafe(botId)} />;
}

export const Route = createFileRoute("/_chat/bots/$botId")({
  component: BotSettingsRoute,
});
