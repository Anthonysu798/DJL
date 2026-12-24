import type { Viewport } from "next";
import { toReleaseCards } from "../../home/Changelog";
import { fetchChangelogReleases } from "../../lib/githubReleases";
import { RemotePage } from "../../remote/RemotePage";
import { remoteMetadata } from "../../remote/seo";

export const viewport: Viewport = { themeColor: "#0a0a0a" };
export const metadata = remoteMetadata("en");

// The bar at the top names the newest published release, on the same window as /changelog.
export const revalidate = 600;

export default async function EnglishRemote() {
  const [release = null] = toReleaseCards(await fetchChangelogReleases(), "en", 1);
  return <RemotePage locale="en" release={release} />;
}
