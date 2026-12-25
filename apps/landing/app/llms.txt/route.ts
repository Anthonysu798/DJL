import { content } from "../content";
import { frontCopy } from "../front/content";
import { SITE_URL, SOURCE_URL, remoteContent } from "../remote/content";

export const dynamic = "force-static";

// A plain-text summary for answer engines (https://llmstxt.org), built from the page's own copy.
export function GET() {
  const t = remoteContent.en;
  const body = [
    "# DJL",
    "",
    "> DJL is a free, open-source, local-first workspace for AI agents on Mac and Windows. DJL Remote is its phone app.",
    "",
    "## DJL for desktop",
    "",
    frontCopy.en.meta.summary,
    "",
    ...content.en.home.faq.items.flatMap((item) => [`### ${item.q}`, "", item.a, ""]),
    "## DJL Remote",
    "",
    t.facts.summary,
    "",
    ...t.facts.rows.map((row) => `- ${row.term}: ${row.value}`),
    "",
    "## Questions about DJL Remote",
    "",
    ...t.faq.items.flatMap((item) => [`### ${item.q}`, "", item.a, ""]),
    "## Pages",
    "",
    `- [DJL for desktop](${SITE_URL}/en)`,
    `- [DJL Remote](${SITE_URL}/en/remote)`,
    `- [Docs](${SITE_URL}/en/docs)`,
    `- [Changelog](${SITE_URL}/en/changelog)`,
    `- [Source code](${SOURCE_URL})`,
    "",
  ].join("\n");
  return new Response(body, { headers: { "content-type": "text/plain; charset=utf-8" } });
}
