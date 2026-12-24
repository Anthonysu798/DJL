import type { Viewport } from "next";
import { toReleaseCards } from "../home/Changelog";
import { fetchChangelogReleases } from "../lib/githubReleases";
import { RemotePage } from "./RemotePage";
import { remoteMetadata } from "./seo";

export const viewport: Viewport = { themeColor: "#0a0a0a" };
export const metadata = remoteMetadata("zh");

// The bar at the top names the newest published release, on the same window as /changelog.
export const revalidate = 600;

export default async function Remote() {
  const [release = null] = toReleaseCards(await fetchChangelogReleases(), "zh", 1);
  return <RemotePage locale="zh" release={release} />;
}
