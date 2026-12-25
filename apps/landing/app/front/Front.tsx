import {
  ArrowRight02Icon,
  ArrowUpRight01Icon,
  Attachment01Icon,
  ComputerIcon,
  LockKeyIcon,
  PlusSignIcon,
  SourceCodeIcon,
  Store01Icon,
  Tick02Icon,
  ViewOffSlashIcon,
} from "@hugeicons/core-free-icons";
import type { IconSvgElement } from "@hugeicons/react";
import Image from "next/image";
import type { ReactNode } from "react";
import { content, type Locale } from "../content";
import type { ReleaseCard } from "../home/Changelog";
import { homeFontVariables } from "../home/fonts";
import { formatReleaseVersion } from "../lib/releaseVersion";
import { localeHref } from "../localeHref";
import { AI_MARKS } from "../remote/aiMarks";
import { PRIVACY_URL, SOURCE_URL, remoteContent } from "../remote/content";
import { Icon } from "../remote/Hugeicon";
import { AiBand } from "./AiBand";
import { Announcement } from "./Announcement";
import { frontCopy } from "./content";
import { Dither } from "./Dither";
import "./front.css";
import { Get } from "./Get";
import { Motion } from "./Motion";
import { Nav } from "./Nav";
import { Reel } from "./Reel";
import { frontJsonLd } from "./seo";
import { Tour } from "./Tour";

const PRIVACY_ICONS: IconSvgElement[] = [
  ComputerIcon,
  ViewOffSlashIcon,
  SourceCodeIcon,
  LockKeyIcon,
];

const PHOTOS = [
  ["setup", "glow", "mug"],
  ["cactus", "candle", "artist"],
  ["window", "typing", "gadgets"],
] as const;

const PHOTO_HEIGHTS: Partial<Record<string, number>> = {
  cactus: 1348,
  gadgets: 1348,
  artist: 664,
  glow: 596,
  mug: 596,
};

const TILES = ["Claude", "ChatGPT Codex", "Gemini", "Grok", "DeepSeek", "Qwen", "Kimi", "Cursor"];

function Shot({
  src,
  alt,
  width,
  height,
}: {
  src: string;
  alt: string;
  width: number;
  height: number;
}) {
  return <Image src={src} alt={alt} width={width} height={height} unoptimized loading="lazy" />;
}

function Row({
  n,
  eyebrow,
  title,
  body,
  flip,
  media,
  children,
}: {
  n: string;
  eyebrow: string;
  title: ReactNode;
  body: string;
  flip?: boolean;
  media: ReactNode;
  children?: ReactNode;
}) {
  return (
    <article className="fp-row" data-flip={flip ? "" : undefined}>
      <div className="fp-row-copy">
        <p className="fp-eyebrow">
          <b>{n}</b> {eyebrow}
        </p>
        <h2 data-split>{title}</h2>
        <p className="fp-lede">{body}</p>
        {children}
      </div>
      <div className="fp-row-media" data-rise data-speed-box>
        {media}
      </div>
    </article>
  );
}

function Points({ items }: { items: readonly string[] }) {
  return (
    <ul className="fp-points">
      {items.map((item) => (
        <li key={item}>
          <Icon icon={Tick02Icon} size={16} />
          {item}
        </li>
      ))}
    </ul>
  );
}

export function Front({ locale, releases }: { locale: Locale; releases: ReleaseCard[] }) {
  const home = content[locale].home;
  const t = frontCopy[locale];
  const remote = remoteContent[locale];
  const controls = remote.controls;
  const href = (path: string) => localeHref(path, locale);
  const latest = releases[0];
  const news = latest
    ? remote.announcement.text.replace("{version}", formatReleaseVersion(latest.version))
    : remote.announcement.fallback;
  const date = new Intl.DateTimeFormat(locale === "en" ? "en-US" : "zh-CN", {
    year: "numeric",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
  const sections = [
    { id: "agents", label: home.nav.agents },
    { id: "how", label: t.tour.eyebrow },
    { id: "phone", label: home.nav.phone },
    { id: "features", label: home.nav.features },
    { id: "privacy", label: t.nav.privacy },
    { id: "faq", label: t.nav.faq },
  ];
  const pages = [
    { href: href("/docs"), label: home.nav.docs },
    { href: href("/changelog"), label: home.nav.changelog },
  ];
  const cards = t.bento.cards;

  return (
    <div className={`fp ${homeFontVariables}`} lang={content[locale].htmlLang}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(frontJsonLd(locale)).replace(/</g, "\\u003c"),
        }}
      />
      <a className="fp-skip" href="#main">
        {t.skip}
      </a>
      <Announcement
        label={remote.announcement.label}
        text={latest?.lead ? `${news} · ${latest.lead}` : news}
        action={remote.announcement.action}
        close={remote.announcement.close}
        href={href("/changelog")}
      />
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
          sections,
          pages,
        }}
      />
      <Motion>
        <div className="fp-page">
          <main id="main">
            <section className="fp-hero">
              <Dither className="fp-dither" />
              <div className="fp-hero-copy">
                <h1>{home.hero.title}</h1>
                <p className="fp-sub">{home.hero.sub}</p>
                <Get hero={home.hero} get={remote.get}>
                  <a className="fp-btn fp-btn--ghost" href={href("/docs")}>
                    {t.hero.secondary}
                    <Icon icon={ArrowUpRight01Icon} size={16} />
                  </a>
                </Get>
                <p className="fp-fact">{home.hero.fact}</p>
              </div>
              <div className="fp-stage">
                <div className="fp-window">
                  {/* The page's largest paint: a plain img, so a phone takes the half-size file. */}
                  <img
                    src="/home/hero.webp"
                    srcSet="/home/hero-1280.webp 1280w, /home/hero.webp 2560w"
                    sizes="(min-width: 1240px) 1120px, 92vw"
                    alt={t.hero.shotAlt}
                    width={2560}
                    height={1440}
                    fetchPriority="high"
                    decoding="async"
                  />
                </div>
                <div className="fp-float fp-float--a" data-depth="1">
                  <Shot src="/home/picker.webp" alt={t.hero.cards[0]} width={676} height={790} />
                </div>
                <div className="fp-float fp-float--b" data-depth="0.55">
                  <Shot src="/home/approval.webp" alt={t.hero.cards[1]} width={1780} height={540} />
                </div>
              </div>
            </section>

            <AiBand t={t.ai} />

            <section className="fp-rows" id="agents">
              <Row
                n="01"
                eyebrow={t.rows.agents.eyebrow}
                title={home.agents.title}
                body={home.agents.body}
                media={
                  <div className="fp-frame">
                    <Reel
                      src="/home/models"
                      label={t.rows.agents.alt}
                      labels={controls}
                      className="fp-zoom-picker"
                    />
                  </div>
                }
              >
                <Points items={t.rows.agents.points} />
                <a className="fp-link" href={href("/docs")}>
                  {home.agents.link}
                  <Icon icon={ArrowRight02Icon} size={16} />
                </a>
              </Row>
              <Row
                n="02"
                flip
                eyebrow={t.rows.accounts.eyebrow}
                title={home.accounts.title}
                body={home.accounts.body}
                media={
                  <div className="fp-frame fp-frame--pad fp-frame--wide">
                    <div data-speed="5">
                      <Shot
                        src="/home/accounts.webp"
                        alt={t.rows.accounts.alt}
                        width={1760}
                        height={560}
                      />
                    </div>
                  </div>
                }
              >
                <Points items={t.rows.accounts.points} />
                <a className="fp-link" href={href("/changelog")}>
                  {home.accounts.link}
                  <Icon icon={ArrowRight02Icon} size={16} />
                </a>
              </Row>
              <Row
                n="03"
                eyebrow={t.rows.groups.eyebrow}
                title={home.groups.title}
                body={home.groups.body}
                media={
                  <div className="fp-frame fp-frame--pad fp-frame--phone">
                    <div className="fp-handset" data-speed="4">
                      <Reel
                        src={`/remote/clips/${locale}-group`}
                        label={t.rows.groups.alt}
                        labels={controls}
                        width={720}
                        height={1566}
                      />
                    </div>
                  </div>
                }
              >
                <dl className="fp-defs">
                  {[...home.groups.points, home.mission].map((point) => (
                    <div key={point.title}>
                      <dt>{point.title}</dt>
                      <dd>{point.body}</dd>
                    </div>
                  ))}
                </dl>
              </Row>
              <Row
                n="04"
                flip
                eyebrow={t.rows.preview.eyebrow}
                title={
                  <>
                    <span className="fp-dim">{t.rows.preview.dim}</span> {t.rows.preview.bright}
                  </>
                }
                body={t.rows.preview.body}
                media={
                  <div className="fp-frame">
                    <Reel
                      src="/home/annotate"
                      label={t.rows.preview.alt}
                      labels={controls}
                      className="fp-zoom-browser"
                    />
                  </div>
                }
              >
                <Points items={t.rows.preview.points} />
              </Row>
            </section>

            <Tour t={t.tour} labels={controls} />

            <section className="fp-phone" id="phone">
              <div className="fp-phone-copy">
                <p className="fp-eyebrow">{t.phone.eyebrow}</p>
                <h2 data-split>{home.phone.title}</h2>
                <p className="fp-lede">{home.phone.body}</p>
                <a className="fp-btn fp-btn--line" href={href("/remote")}>
                  {home.phone.link}
                  <Icon icon={ArrowRight02Icon} size={16} />
                </a>
              </div>
              <div className="fp-phones" data-speed-box>
                {(["new", "approve"] as const).map((clip, index) => (
                  <div className="fp-handset" key={clip} data-speed={index ? "-9" : "9"}>
                    <Reel
                      src={`/remote/clips/${locale}-${clip}`}
                      label={t.phone.alts[index]}
                      labels={controls}
                      width={720}
                      height={1566}
                    />
                  </div>
                ))}
              </div>
            </section>

            <section className="fp-bento" id="features">
              <header className="fp-head">
                <p className="fp-eyebrow">{t.bento.eyebrow}</p>
                <h2 data-split>{home.grid.title}</h2>
              </header>
              <div className="fp-bento-grid">
                <article className="fp-card fp-card--plugins" data-rise>
                  <div className="fp-card-shot">
                    <Shot
                      src="/home/plugins.webp"
                      alt={cards.plugins.alt}
                      width={2260}
                      height={1700}
                    />
                  </div>
                  <h3>{cards.plugins.title}</h3>
                  <p>{cards.plugins.body}</p>
                </article>
                <article className="fp-card fp-card--local" data-rise>
                  <div className="fp-card-shot">
                    <Shot src="/home/local.webp" alt={cards.local.alt} width={1780} height={1000} />
                  </div>
                  <h3>{home.grid.local.title}</h3>
                  <p>{home.grid.local.body}</p>
                </article>
                <article className="fp-card fp-card--buddies" data-rise>
                  <div className="fp-card-shot">
                    <Shot
                      src="/home/buddy.webp"
                      alt={cards.buddies.alt}
                      width={2090}
                      height={1830}
                    />
                  </div>
                  <h3>{cards.buddies.title}</h3>
                  <p>{cards.buddies.body}</p>
                </article>
                <article className="fp-card fp-card--servers" data-rise>
                  <div className="fp-card-shot">
                    <Shot
                      src="/home/servers.webp"
                      alt={cards.servers.alt}
                      width={1760}
                      height={1040}
                    />
                  </div>
                  <h3>{cards.servers.title}</h3>
                  <p>{cards.servers.body}</p>
                </article>
                <article className="fp-card fp-card--terminal" data-rise>
                  <div className="fp-card-shot">
                    <Shot
                      src="/home/terminal.webp"
                      alt={cards.terminal.alt}
                      width={1590}
                      height={520}
                    />
                  </div>
                  <h3>{cards.terminal.title}</h3>
                  <p>{cards.terminal.body}</p>
                </article>
                <article className="fp-card fp-card--small" data-rise>
                  <span className="fp-card-icon">
                    <Icon icon={Store01Icon} size={22} />
                  </span>
                  <h3>{home.grid.skills.title}</h3>
                  <p>{home.grid.skills.body}</p>
                </article>
                <article className="fp-card fp-card--small" data-rise>
                  <span className="fp-card-icon">
                    <Icon icon={Attachment01Icon} size={22} />
                  </span>
                  <h3>{home.grid.files.title}</h3>
                  <p>{home.grid.files.body}</p>
                </article>
              </div>
            </section>

            <section className="fp-privacy" id="privacy">
              <header className="fp-head">
                <p className="fp-eyebrow">{t.privacy.eyebrow}</p>
                <h2 data-split>
                  <span className="fp-dim">{t.privacy.dim}</span> {t.privacy.bright}
                </h2>
                <a className="fp-link" href={PRIVACY_URL}>
                  {t.privacy.link}
                  <Icon icon={ArrowUpRight01Icon} size={16} />
                </a>
              </header>
              <ul className="fp-privacy-grid" data-rise>
                {t.privacy.points.map((point, index) => (
                  <li key={point.title}>
                    <Icon icon={PRIVACY_ICONS[index]} size={22} />
                    <h3>{point.title}</h3>
                    <p>{point.body}</p>
                  </li>
                ))}
              </ul>
            </section>

            <section className="fp-gallery">
              <header className="fp-head">
                <p className="fp-eyebrow">{t.gallery.eyebrow}</p>
                <h2 data-split>
                  <span className="fp-dim">{t.gallery.dim}</span> {t.gallery.bright}
                </h2>
                <p className="fp-lede">{t.gallery.body}</p>
              </header>
              <div className="fp-gal-grid">
                {PHOTOS.map((column, index) => (
                  <div className="fp-gal-col" key={index}>
                    {column.map((name) => (
                      <Image
                        key={name}
                        src={`/home/photos/${name}.webp`}
                        alt={t.gallery.alts[name]}
                        width={900}
                        height={PHOTO_HEIGHTS[name] ?? 600}
                        unoptimized
                        loading="lazy"
                      />
                    ))}
                  </div>
                ))}
              </div>
              <p className="fp-credit">{t.gallery.credit}</p>
            </section>

            <section className="fp-log">
              <header className="fp-head">
                <p className="fp-eyebrow">{home.changelog.title}</p>
                <h2 data-split>{home.changelog.more}</h2>
              </header>
              {releases.length ? (
                <ol className="fp-log-list">
                  {releases.slice(0, 3).map((release) => (
                    <li key={release.version} data-rise>
                      <a href={href("/changelog")}>
                        <span className="fp-log-v">v{formatReleaseVersion(release.version)}</span>
                        {release.date ? (
                          <time dateTime={release.date}>{date.format(new Date(release.date))}</time>
                        ) : null}
                        <strong lang={release.lang}>{release.lead}</strong>
                        {release.more ? (
                          <span>
                            {home.changelog.moreCount.replace("{n}", String(release.more))}
                          </span>
                        ) : null}
                      </a>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="fp-lede">
                  <a className="fp-link" href={`${SOURCE_URL}/releases`}>
                    {home.changelog.empty}
                  </a>
                </p>
              )}
            </section>

            <section className="fp-faq" id="faq">
              <header className="fp-head">
                <p className="fp-eyebrow">FAQ</p>
                <h2 data-split>{home.faq.title}</h2>
              </header>
              <div className="fp-faq-list">
                {home.faq.items.map((item) => (
                  <details key={item.q} data-rise>
                    <summary>
                      {item.q}
                      <Icon icon={PlusSignIcon} size={18} />
                    </summary>
                    <p>{item.a}</p>
                  </details>
                ))}
              </div>
            </section>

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
              <Get hero={home.hero} get={remote.get}>
                <a className="fp-btn fp-btn--ghost" href="/download/mac/x64">
                  {home.cta.intel}
                </a>
              </Get>
            </section>
          </main>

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
                    <a href="#features">{home.nav.features}</a>
                  </li>
                  <li>
                    <a href="#agents">{home.nav.agents}</a>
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
                    <a href={locale === "en" ? "/" : "/en"} lang={locale === "en" ? "zh-CN" : "en"}>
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
        </div>
      </Motion>
    </div>
  );
}
