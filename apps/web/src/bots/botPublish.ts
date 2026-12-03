// FILE: botPublish.ts
// Purpose: Where "Publish to the gallery" sends someone: the community repository's new-file
//          page in its bots folder, with the file name filled in. DJL never posts for them.
// Layer: Web bots logic

import { BOT_COMMUNITY_REPO } from "@djl/contracts";

export function publishUrl(fileName: string): string {
  return `https://github.com/${BOT_COMMUNITY_REPO}/new/main/bots?filename=${encodeURIComponent(fileName)}`;
}
