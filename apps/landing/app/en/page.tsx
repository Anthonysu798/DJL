import type { Metadata, Viewport } from "next";
import { toReleaseCards } from "../home/Changelog";
import { fetchChangelogReleases } from "../lib/githubReleases";
import { Site } from "../Site";

export const viewport: Viewport = {
  themeColor: "#f7f7f4",
};

export const metadata: Metadata = {
  title: "DJL: the desktop home for your AI agents",
  description:
    "DJL is a free, open-source desktop workspace for AI agents. Run Claude Code, Codex and the other agents you already use side by side, switch accounts at the limit, and check in from your phone.",
  alternates: {
    languages: { "zh-CN": "/", en: "/en" },
  },
};

// The changelog strip reads the published GitHub releases on the same window as /changelog, so a
// new version appears without a redeploy.
export const revalidate = 600;

export default async function EnglishHome() {
  const releases = toReleaseCards(await fetchChangelogReleases(), "en");
  return <Site locale="en" releases={releases} />;
}
