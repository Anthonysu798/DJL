import Image from "next/image";
import { content, type Locale } from "../content";
import type { ReleaseCard } from "../home/Changelog";
import { formatReleaseVersion } from "../lib/releaseVersion";
import { localeHref } from "../localeHref";
import { AI_MARKS } from "../remote/aiMarks";
import { PRIVACY_URL, SOURCE_URL, remoteContent } from "../remote/content";
import { Announcement } from "./Announcement";
import { frontCopy } from "./content";
import { Get } from "./Get";
import { Nav } from "./Nav";

// What every page of the site shares: the announcement bar and navigation above, the download
// section and footer below. `current` names the page when it is not the home page, so the section
// links lead back to the home page and the language switch stays on the same page.
export type SitePage = "docs" | "changelog";

const TILES = ["Claude", "ChatGPT Codex", "Gemini", "Grok", "DeepSeek", "Qwen", "Kimi", "Cursor"];

export function Header({
  locale,
  releases,
  current,
}: {
  locale: Locale;
  /** The newest release fills the announcement bar. Leave out for a page without the bar. */
  releases?: readonly ReleaseCard[];
  current?: SitePage;
}) {
  const home = content[locale].home;
  const t = frontCopy[locale];
  const remote = remoteContent[locale];
  const href = (path: string) => localeHref(path, locale);
  const latest = releases?.[0];
  const news = latest
    ? remote.announcement.text.replace("{version}", formatReleaseVersion(latest.version))
    : remote.announcement.fallback;
  return (
    <>
      <a className="fp-skip" href="#main">
        {t.skip}
      </a>
      {releases ? (
        <Announcement
          label={remote.announcement.label}
          text={latest?.lead ? `${news} · ${latest.lead}` : news}
          action={remote.announcement.action}
          close={remote.announcement.close}
          href={href("/changelog")}
        />
      ) : null}
      <Nav
        locale={locale}
        get={remote.get}
        t={{
          label: t.nav.label,
          home: t.nav.home,
          menu: home.nav.menu,
          close: home.nav.close,
          github: home.nav.github,
          language: t.nav.language,
          download: home.nav.download,
          rail: t.rail,
          groups: [home.footer.product, home.footer.resources],
          base: current ? href("/") : "",
          path: current ? `/${current}` : "",
          current: current ? href(`/${current}`) : undefined,
          sections: [
            { id: "agents", label: home.nav.agents },
            { id: "how", label: t.tour.eyebrow },
            { id: "phone", label: home.nav.phone },
            { id: "features", label: home.nav.features },
            { id: "privacy", label: t.nav.privacy },
            { id: "faq", label: t.nav.faq },
          ],
          pages: [
            { href: href("/docs"), label: home.nav.docs },
            { href: href("/changelog"), label: home.nav.changelog },
          ],
          more: [{ href: href("/remote"), label: t.footer.remote }],
        }}
      />
    </>
  );
}

export function Cta({ locale }: { locale: Locale }) {
  const home = content[locale].home;
  return (
    <section className="fp-cta" id="get">
      <ul className="fp-tiles" aria-hidden="true">
        {AI_MARKS.filter((mark) => TILES.includes(mark.name)).map((mark) => (
          <li className="fp-tile" key={mark.name}>
            <svg
              viewBox="0 0 24 24"
              fill="currentColor"
              fillRule="evenodd"
              style={{ color: mark.color }}
            >
              {mark.paths.map((path) => (
                <path key={path} d={path} />
              ))}
            </svg>
          </li>
        ))}
      </ul>
      <h2 data-split>{home.cta.title}</h2>
      <p className="fp-lede">{home.hero.fact}</p>
      <Get hero={home.hero} get={remoteContent[locale].get}>
        <a className="fp-btn fp-btn--ghost" href="/download/mac/x64">
          {home.cta.intel}
        </a>
      </Get>
    </section>
  );
}

export function Footer({ locale, current }: { locale: Locale; current?: SitePage }) {
  const home = content[locale].home;
  const t = frontCopy[locale];
  const href = (path: string) => localeHref(path, locale);
  const base = current ? href("/") : "";
  const path = current ? `/${current}` : "";
  return (
    <footer className="fp-footer">
      <div className="fp-footer-top">
        <div className="fp-footer-brand">
          <a className="fp-brand" href={href("/")} aria-label={t.nav.home}>
            <Image src="/home/logo.webp" alt="" width={56} height={56} unoptimized />
            DJL
          </a>
          <p>{t.footer.tagline}</p>
        </div>
        <nav aria-label={home.footer.product}>
          <h2>{home.footer.product}</h2>
          <ul>
            <li>
              <a href={`${base}#features`}>{home.nav.features}</a>
            </li>
            <li>
              <a href={`${base}#agents`}>{home.nav.agents}</a>
            </li>
            <li>
              <a href={href("/remote")}>{t.footer.remote}</a>
            </li>
            <li>
              <a href="#get">{home.footer.download}</a>
            </li>
          </ul>
        </nav>
        <nav aria-label={home.footer.resources}>
          <h2>{home.footer.resources}</h2>
          <ul>
            <li>
              <a href={href("/docs")}>{home.footer.docs}</a>
            </li>
            <li>
              <a href={href("/changelog")}>{home.footer.changelog}</a>
            </li>
            <li>
              <a href={SOURCE_URL}>{home.footer.github}</a>
            </li>
          </ul>
        </nav>
        <nav aria-label={t.footer.legal}>
          <h2>{t.footer.legal}</h2>
          <ul>
            <li>
              <a href={PRIVACY_URL}>{t.footer.privacy}</a>
            </li>
            <li>
              <a href={`${SOURCE_URL}/blob/main/LICENSE`}>{t.footer.license}</a>
            </li>
            <li>
              <a
                href={locale === "en" ? path || "/" : `/en${path}`}
                lang={locale === "en" ? "zh-CN" : "en"}
              >
                {t.nav.language}
              </a>
            </li>
          </ul>
        </nav>
      </div>
      <p className="fp-wordmark" aria-hidden="true" data-speed-box>
        <span data-speed="-18">DJL</span>
      </p>
      <p className="fp-copy">{home.footer.copyright}</p>
    </footer>
  );
}
