import { ArrowRight } from "lucide-react";
import type { Content, Locale } from "../content";
import { GITHUB_REPOSITORY_URL } from "../lib/githubDesktopDownloads";
import type { ChangelogRelease } from "../lib/githubReleases";
import { localeHref } from "../localeHref";
import { formatReleaseVersion } from "../lib/releaseVersion";

export type ReleaseCard = {
  version: string;
  date: string | null;
  lead: string;
  more: number;
  /** Language of `lead`: Chinese when the release has Chinese notes and the page is Chinese. */
  lang: string;
};

// Notes about the site's own counters are not product news.
const INTERNAL = /anonymous|tracking|telemetry|analytics|website visit|匿名|遥测/i;

function leadOf(item: string): string {
  const bold = /\*\*(.+?)\*\*/.exec(item)?.[1];
  const text = (bold ?? item.split(/(?<=\.)\s|(?<=。)/)[0] ?? item).replace(/[*`]/g, "").trim();
  // "Multi agents (Beta): run several agents…" reads best as "Multi agents (Beta)"; a long
  // sentence without a colon keeps its first clause.
  const colon = text.search(/: |：/);
  // A Chinese character is about twice as wide as a Latin one, so Chinese counts as long sooner.
  const wide = /[一-鿿]/u.test(text);
  const clause = wide ? text.indexOf("，", 15) : text.indexOf(", ", 30);
  const head =
    colon > 0 && colon <= 60
      ? text.slice(0, colon)
      : text.length > (wide ? 35 : 70) && clause > 0
        ? text.slice(0, clause)
        : text;
  return head.replace(/[.。:：]\s*$/, "");
}

// A release reads as its first headline change ("Several AI accounts") plus how many more it
// shipped, rather than a run-on of every bullet.
export function toReleaseCards(
  releases: readonly ChangelogRelease[],
  locale: Locale,
  count = 4,
): ReleaseCard[] {
  return releases
    .filter((release) => !release.prerelease)
    .slice(0, count)
    .map((release) => {
      const notes = locale === "zh" && release.zh ? release.zh : release;
      const items = notes.sections.flatMap((section) => section.items);
      const added = notes.sections.find((s) => /^(added|新增)$/i.test(s.heading))?.items ?? items;
      const first = added.find((item) => !INTERNAL.test(item)) ?? items[0] ?? "";
      const lead = leadOf(first) || notes.intro[0] || "";
      return {
        version: release.version,
        date: release.publishedAt,
        lead: lead.length > 90 ? `${lead.slice(0, 90).replace(/[\s,;]+\S*$/, "")}…` : lead,
        more: Math.max(0, items.length - 1),
        lang: notes === release ? "en" : "zh-CN",
      };
    });
}

function formatDate(iso: string | null, locale: Locale) {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString(locale === "zh" ? "zh-CN" : "en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}

export function Changelog({
  t,
  locale,
  releases,
}: {
  t: Content;
  locale: Locale;
  releases: ReleaseCard[];
}) {
  const c = t.home.changelog;
  return (
    <section className="h-section" style={{ paddingTop: 0 }}>
      <div className="h-wrap">
        <h2 className="h-h2">{c.title}</h2>
        {releases.length > 0 ? (
          <div className="h-releases">
            {releases.map((release) => (
              <a
                key={release.version}
                className="h-release"
                href={localeHref("/changelog", locale)}
                data-reveal
              >
                <span className="h-release-meta">
                  <span className="h-version">{formatReleaseVersion(release.version)}</span>
                  {formatDate(release.date, locale)}
                </span>
                <p lang={release.lang}>{release.lead}</p>
                {release.more > 0 ? (
                  <span className="h-release-more">
                    {c.moreCount.replace("{n}", String(release.more))}
                  </span>
                ) : null}
              </a>
            ))}
          </div>
        ) : (
          <p className="h-card-body">
            <a className="h-link" href={`${GITHUB_REPOSITORY_URL}/releases`}>
              {c.empty}
            </a>
          </p>
        )}
        <a className="h-link" href={localeHref("/changelog", locale)}>
          {c.more}
          <ArrowRight size={16} aria-hidden="true" />
        </a>
      </div>
    </section>
  );
}
