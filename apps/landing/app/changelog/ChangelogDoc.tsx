import { ArrowUpRight } from "lucide-react";
import type { ReactNode } from "react";
import { content, type Locale } from "../content";
import { Cta, Footer } from "../home/Closing";
import { homeFontVariables } from "../home/fonts";
import { Nav } from "../home/Nav";
import { GITHUB_RELEASE_REPOSITORY } from "../lib/githubDesktopDownloads";
import type { ChangelogRelease } from "../lib/githubReleases";
import "../home/home.css";
import "./changelog.css";
import { formatReleaseVersion } from "../lib/releaseVersion";

const RELEASES_PAGE_URL = `https://github.com/${GITHUB_RELEASE_REPOSITORY}/releases`;

// Rendered on the server, so the locale drives the formatter rather than the visitor's browser. An
// invalid or missing timestamp yields nothing instead of "Invalid Date".
function formatPublished(iso: string | null, locale: Locale): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat(locale === "zh" ? "zh-CN" : "en-GB", {
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  }).format(date);
}

// The two marks release notes use, **bold** and `code`, become elements; everything else stays
// plain text. No HTML from the release body ever reaches the page.
function Inline({ text }: { text: string }): ReactNode {
  return text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g).map((part, index) => {
    if (part.length > 4 && part.startsWith("**") && part.endsWith("**"))
      return <strong key={index}>{part.slice(2, -2)}</strong>;
    if (part.length > 2 && part.startsWith("`") && part.endsWith("`"))
      return <code key={index}>{part.slice(1, -1)}</code>;
    return part;
  });
}

// "**Several AI accounts.** Add more than one…" is a headline plus its explanation, so the bold
// sentence gets its own line. A bold phrase inside a sentence ("**Redesigned sign-in dialog** for…")
// stays inline.
function Item({ text }: { text: string }) {
  const lead = /^\*\*([^*]+?[.。:：])\*\*\s*([\s\S]*)$/.exec(text);
  if (lead) {
    return (
      <li className="clg-feature">
        <strong>{lead[1]!.replace(/[.。]$/, "")}</strong>
        {lead[2] ? (
          <span>
            <Inline text={lead[2]} />
          </span>
        ) : null}
      </li>
    );
  }
  return (
    <li>
      <Inline text={text} />
    </li>
  );
}

function sectionKind(heading: string) {
  if (/^(added|新增)/i.test(heading)) return "added";
  if (/^(fixed|修复)/i.test(heading)) return "fixed";
  if (/before you update|breaking|important|更新前|重要/i.test(heading)) return "notice";
  return "other";
}

export function ChangelogDoc({
  locale,
  releases,
}: {
  locale: Locale;
  releases: readonly ChangelogRelease[];
}) {
  const t = content[locale];
  const c = t.changelog;

  // "Current" marks the newest stable build, which is what the download buttons serve. A prerelease
  // sitting on top is not what visitors get, so it must not wear the badge.
  const currentVersion = releases.find((release) => !release.prerelease)?.version ?? null;

  return (
    <main lang={t.htmlLang} className={`home ${homeFontVariables}`}>
      <Nav t={t} locale={locale} current="changelog" />

      <section className="clg-hero">
        <div className="h-wrap">
          <h1>{c.title}</h1>
          <p className="clg-lede">{c.lede}</p>
          {releases.length > 0 ? (
            <nav className="clg-index" aria-label={c.versions}>
              {releases.map((release) => (
                <a
                  key={release.version}
                  href={`#v${release.version}`}
                  className="clg-pill"
                  data-current={release.version === currentVersion || undefined}
                >
                  {formatReleaseVersion(release.version)}
                </a>
              ))}
            </nav>
          ) : null}
        </div>
      </section>

      <div className="h-wrap clg-list">
        {releases.length > 0 ? (
          releases.map((release) => {
            const published = formatPublished(release.publishedAt, locale);
            // The Chinese page shows the Chinese notes. A release without any keeps its English
            // notes, marked so, rather than disappearing from the list.
            const notes = locale === "zh" && release.zh ? release.zh : release;
            const englishOnly = locale === "zh" && !release.zh;
            return (
              <article key={release.version} id={`v${release.version}`} className="clg-release">
                <header className="clg-meta">
                  <h2 className="clg-version">{formatReleaseVersion(release.version)}</h2>
                  {published ? (
                    <time className="clg-date" dateTime={release.publishedAt ?? undefined}>
                      {published}
                    </time>
                  ) : null}
                  {release.version === currentVersion || release.prerelease || englishOnly ? (
                    <span className="clg-badges">
                      {release.version === currentVersion ? (
                        <span className="clg-badge" data-kind="current">
                          {c.current}
                        </span>
                      ) : null}
                      {release.prerelease ? (
                        <span className="clg-badge" data-kind="prerelease">
                          {c.prerelease}
                        </span>
                      ) : null}
                      {englishOnly ? (
                        <span className="clg-badge" data-kind="prerelease">
                          {c.englishOnly}
                        </span>
                      ) : null}
                    </span>
                  ) : null}
                </header>

                <div className="clg-notes" lang={notes === release ? "en" : t.htmlLang}>
                  {notes.intro.map((paragraph) => (
                    <p key={paragraph} className="clg-intro">
                      <Inline text={paragraph} />
                    </p>
                  ))}

                  {notes.sections.map((section) => (
                    <section
                      key={section.heading}
                      className="clg-section"
                      data-kind={sectionKind(section.heading)}
                    >
                      <h3>
                        {section.heading}
                        <span className="clg-count">{section.items.length}</span>
                      </h3>
                      <ul>
                        {section.items.map((item) => (
                          <Item key={item} text={item} />
                        ))}
                      </ul>
                    </section>
                  ))}

                  {release.htmlUrl ? (
                    <a
                      className="h-link clg-source"
                      href={release.htmlUrl}
                      target="_blank"
                      rel="noreferrer noopener"
                      lang={t.htmlLang}
                    >
                      {c.viewOnGithub}
                      <ArrowUpRight size={16} aria-hidden="true" />
                    </a>
                  ) : null}
                </div>
              </article>
            );
          })
        ) : (
          <div className="clg-empty">
            <p className="clg-empty-title">{c.empty}</p>
            <p className="clg-empty-hint">{c.emptyHint}</p>
            <a
              className="h-btn h-btn--light"
              href={RELEASES_PAGE_URL}
              target="_blank"
              rel="noreferrer noopener"
            >
              {c.emptyAction}
            </a>
          </div>
        )}
      </div>

      <Cta t={t} />
      <Footer t={t} locale={locale} />
    </main>
  );
}
