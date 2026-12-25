import type { Metadata, Viewport } from "next";
import { toReleaseCards } from "../../home/Changelog";
import { fetchChangelogReleases } from "../../lib/githubReleases";
import { DocsShell } from "../../docs/DocsShell";

export const metadata: Metadata = {
  title: "DJL docs - run the agent and install a local model",
  description:
    "How a DJL task runs from plan to approved diff, and how to install a local model on your own hardware with Ollama or LM Studio. Includes which curated models can drive the agent and which are chat only.",
  alternates: {
    languages: { "zh-CN": "/docs", en: "/en/docs" },
  },
};

export const viewport: Viewport = {
  themeColor: "#100f0e",
};

// The announcement bar shows the newest release, read on the same window as the home page.
export const revalidate = 600;

export default async function EnglishDocsPage() {
  const releases = toReleaseCards(await fetchChangelogReleases(), "en");
  return <DocsShell locale="en" releases={releases} />;
}
