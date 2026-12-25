import { ArrowUpRight01Icon } from "@hugeicons/core-free-icons";
import type { ReactNode } from "react";
import { content, type Locale } from "../content";
import { Cta, Footer, Header } from "../front/Chrome";
import "../front/front.css";
import { Motion } from "../front/Motion";
import { homeFontVariables } from "../home/fonts";
import { GITHUB_RELEASE_REPOSITORY } from "../lib/githubDesktopDownloads";
import type { ChangelogRelease } from "../lib/githubReleases";
import { formatReleaseVersion } from "../lib/releaseVersion";
import { Icon } from "../remote/Hugeicon";
import "./changelog.css";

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
      <li className="cl-feature">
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
    <div className={`fp ${homeFontVariables}`} lang={t.htmlLang}>
      <Header locale={locale} current="changelog" />
      <Motion>
        <div className="fp-page">
          <main id="main">
            <section className="fp-top">
              <div className="fp-top-copy">
                <p className="fp-eyebrow">
                  {t.home.nav.changelog}
                  {currentVersion ? <b>v{formatReleaseVersion(currentVersion)}</b> : null}
                </p>
                <h1>{c.title}</h1>
                <p className="fp-lede">{c.lede}</p>
              </div>
              {releases.length > 0 ? (
                <nav className="cl-index" aria-label={c.versions}>
                  {releases.map((release) => (
                    <a
                      key={release.version}
                      href={`#v${release.version}`}
                      data-current={release.version === currentVersion || undefined}
                    >
                      {formatReleaseVersion(release.version)}
                    </a>
                  ))}
                </nav>
              ) : null}
            </section>

            <section className="cl-list">
              {releases.length > 0 ? (
                releases.map((release) => {
                  const published = formatPublished(release.publishedAt, locale);
                  // The Chinese page shows the Chinese notes. A release without any keeps its
                  // English notes, marked so, rather than disappearing from the list.
                  const notes = locale === "zh" && release.zh ? release.zh : release;
                  const englishOnly = locale === "zh" && !release.zh;
                  const isCurrent = release.version === currentVersion;
                  return (
                    <article
                      key={release.version}
                      id={`v${release.version}`}
                      className="cl-release"
                      data-current={isCurrent || undefined}
                    >
                      <header className="cl-meta">
                        <h2>{formatReleaseVersion(release.version)}</h2>
                        {published ? (
                          <time dateTime={release.publishedAt ?? undefined}>{published}</time>
                        ) : null}
                        {isCurrent || release.prerelease || englishOnly ? (
                          <p className="cl-badges">
                            {isCurrent ? <span data-kind="current">{c.current}</span> : null}
                            {release.prerelease ? <span>{c.prerelease}</span> : null}
                            {englishOnly ? <span>{c.englishOnly}</span> : null}
                          </p>
                        ) : null}
                      </header>

                      <div className="cl-notes" lang={notes === release ? "en" : t.htmlLang}>
                        {notes.intro.map((paragraph) => (
                          <p key={paragraph} className="cl-intro">
                            <Inline text={paragraph} />
                          </p>
                        ))}

                        {notes.sections.map((section) => (
                          <section
                            key={section.heading}
                            className="cl-section"
                            data-kind={sectionKind(section.heading)}
                          >
                            <h3>
                              {section.heading}
                              <span>{section.items.length}</span>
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
                            className="fp-link"
                            href={release.htmlUrl}
                            target="_blank"
                            rel="noreferrer noopener"
                            lang={t.htmlLang}
                          >
                            {c.viewOnGithub}
                            <Icon icon={ArrowUpRight01Icon} size={16} />
                          </a>
                        ) : null}
                      </div>
                    </article>
                  );
                })
              ) : (
                <div className="cl-empty">
                  <h2>{c.empty}</h2>
                  <p className="fp-lede">{c.emptyHint}</p>
                  <a
                    className="fp-btn fp-btn--line"
                    href={RELEASES_PAGE_URL}
                    target="_blank"
                    rel="noreferrer noopener"
                  >
                    {c.emptyAction}
                    <Icon icon={ArrowUpRight01Icon} size={16} />
                  </a>
                </div>
              )}
            </section>

            <Cta locale={locale} />
          </main>
          <Footer locale={locale} current="changelog" />
        </div>
      </Motion>
    </div>
  );
}
