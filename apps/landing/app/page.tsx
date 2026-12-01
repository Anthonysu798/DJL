import type { Metadata, Viewport } from "next";
import { toReleaseCards } from "./home/Changelog";
import { fetchChangelogReleases } from "./lib/githubReleases";
import { Site } from "./Site";

export const viewport: Viewport = {
  themeColor: "#f7f7f4",
};

export const metadata: Metadata = {
  title: "DJL：你的 AI 智能体，都在这个桌面上",
  description:
    "DJL 是免费开源的桌面 AI 智能体工作台。在同一个窗口里运行 Claude Code、Codex 等你已有的智能体，多账号自动切换，手机随时查看与审批。",
  alternates: {
    languages: { "zh-CN": "/", en: "/en" },
  },
};

// The changelog strip reads the published GitHub releases on the same window as /changelog, so a
// new version appears without a redeploy.
export const revalidate = 600;

// Chinese is the default locale and lives at the bare paths; English is at /en.
export default async function Home() {
  const releases = toReleaseCards(await fetchChangelogReleases(), "zh");
  return <Site locale="zh" releases={releases} />;
}
