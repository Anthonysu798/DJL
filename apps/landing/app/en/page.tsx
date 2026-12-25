import type { Viewport } from "next";
import { Front } from "../front/Front";
import { frontMetadata } from "../front/seo";
import { toReleaseCards } from "../home/Changelog";
import { fetchChangelogReleases } from "../lib/githubReleases";

export const viewport: Viewport = { themeColor: "#100f0e" };
export const metadata = frontMetadata("en");

// The changelog strip reads the published GitHub releases on the same window as /changelog, so a
// new version appears without a redeploy.
export const revalidate = 600;

export default async function EnglishHome() {
  const releases = toReleaseCards(await fetchChangelogReleases(), "en");
  return <Front locale="en" releases={releases} />;
}
