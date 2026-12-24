import {
  ArrowDown02Icon,
  ArrowUpRight01Icon,
  CircleLock01Icon,
  ComputerIcon,
  Download04Icon,
  LaptopIcon,
  PlusSignIcon,
  QrCodeIcon,
  ServerStack01Icon,
  SmartPhone01Icon,
  SmartphoneWifiIcon,
  Wifi01Icon,
} from "@hugeicons/core-free-icons";
import Image from "next/image";
import type { Locale } from "../content";
import { homeFontVariables } from "../home/fonts";
import type { ReleaseCard } from "../home/Changelog";
import { formatReleaseVersion } from "../lib/releaseVersion";
import { localeHref } from "../localeHref";
import { AiBand } from "./AiBand";
import { Announcement } from "./Announcement";
import { ClipPhone } from "./Clip";
import {
  PHONE_SOURCE_URL,
  PRIVACY_URL,
  SOURCE_URL,
  remoteContent,
  type RemoteContent,
} from "./content";
import { GetDjl } from "./GetDjl";
import { Icon } from "./Hugeicon";
import { Motion } from "./Motion";
import { Nav } from "./Nav";
import { Phone } from "./Phone";
import "./remote.css";
import { remoteJsonLd } from "./seo";
import { Sky } from "./Sky";
import { Tour } from "./Tour";

const SCREEN = { width: 760, height: 1652 };
const SHOTS = ["lake", "cafe", "dusk", "van", "dog", "shore", "skyline"] as const;
const LANGUAGES = ["English", "简体中文", "繁體中文", "日本語", "한국어", "Español", "Français"];
const SETUP_ICONS = [Download04Icon, QrCodeIcon, SmartPhone01Icon] as const;

function Hero({ t, locale }: { t: RemoteContent; locale: Locale }) {
  const hero = t.hero;
  return (
    <section className="rm-hero" id="top">
      <Sky tone="day" />
      <div className="rm-wrap rm-hero-copy">
        <h1>
          <span>{hero.title[0]}</span>
          {locale === "en" ? " " : null}
          <span>{hero.title[1]}</span>
        </h1>
        <p>{hero.body}</p>
        <div className="rm-hero-actions">
          <GetDjl labels={t.get} />
          <a className="rm-btn rm-btn--glass" href="#tour">
            {hero.watch}
            <Icon icon={ArrowDown02Icon} />
          </a>
        </div>
        <p className="rm-hero-fact">{hero.fact}</p>
      </div>
      <div className="rm-hero-stage">
        <Phone className="rm-hero-side rm-hero-side--left">
          <Image src={`/remote/screens/${locale}-group.webp`} alt="" {...SCREEN} unoptimized />
        </Phone>
        <Phone className="rm-hero-side rm-hero-side--right">
          <Image src={`/remote/screens/${locale}-buddies.webp`} alt="" {...SCREEN} unoptimized />
        </Phone>
        <div className="rm-hero-tilt">
          <ClipPhone
            className="rm-hero-phone"
            src={`/remote/clips/${locale}-approve`}
            label={hero.clipAlt}
            labels={t.controls}
          />
        </div>
      </div>
    </section>
  );
}

function Gallery({ t }: { t: RemoteContent["gallery"] }) {
  return (
    <section className="rm-gallery">
      <div className="rm-gallery-view">
        {SHOTS.map((name, index) => (
          <div key={name} className={`rm-shot rm-shot--${index}`}>
            <div className="rm-shot-frame">
              {/* eslint-disable-next-line @next/next/no-img-element -- srcset from prebuilt sizes */}
              <img
                src={`/remote/photos/${name}-900.webp`}
                srcSet={
                  name === "lake"
                    ? "/remote/photos/lake-900.webp 900w, /remote/photos/lake-1920.webp 1920w"
                    : undefined
                }
                sizes={name === "lake" ? "100vw" : undefined}
                alt={t.alts[index]}
                loading="lazy"
                decoding="async"
              />
            </div>
          </div>
        ))}
        <h2 className="rm-gallery-title">{t.title}</h2>
        <p className="rm-gallery-end">{t.end}</p>
      </div>
    </section>
  );
}

function More({ t, locale }: { t: RemoteContent["more"]; locale: Locale }) {
  return (
    <section className="rm-more" id="features">
      <div className="rm-wrap">
        <h2 data-split>{t.title}</h2>
        <div className="rm-bento">
          <article className="rm-card rm-card--usage">
            <div className="rm-card-shot">
              <Image
                src={`/remote/screens/${locale}-usage-card.webp`}
                alt={t.usage.alt}
                width={900}
                height={653}
                unoptimized
              />
            </div>
            <h3>{t.usage.title}</h3>
            <p>{t.usage.body}</p>
          </article>
          <article className="rm-card rm-card--dock">
            <div className="rm-card-shot">
              <Image
                src={`/remote/screens/${locale}-dock.webp`}
                alt={t.dock.alt}
                width={900}
                height={418}
                unoptimized
              />
            </div>
            <h3>{t.dock.title}</h3>
            <p>{t.dock.body}</p>
          </article>
          <article className="rm-card rm-card--direct">
            <div className="rm-link-art" aria-hidden="true">
              <Icon icon={SmartphoneWifiIcon} size={40} />
              <i />
              <Icon icon={Wifi01Icon} size={28} />
              <i />
              <Icon icon={LaptopIcon} size={48} />
            </div>
            <h3>{t.direct.title}</h3>
            <p>{t.direct.body}</p>
          </article>
          <article className="rm-card rm-card--server">
            <div className="rm-server-art" aria-hidden="true">
              <Icon icon={ServerStack01Icon} size={56} />
              <code>
                djl serve
                <b />
              </code>
            </div>
            <h3>{t.server.title}</h3>
            <p>{t.server.body}</p>
          </article>
          <article className="rm-card rm-card--languages">
            <ul className="rm-language-art">
              {LANGUAGES.map((language) => (
                <li key={language}>{language}</li>
              ))}
            </ul>
            <h3>{t.languages.title}</h3>
            <p>{t.languages.body}</p>
          </article>
        </div>
      </div>
    </section>
  );
}

function Privacy({ t }: { t: RemoteContent["privacy"] }) {
  return (
    <section className="rm-privacy" id="privacy">
      <div className="rm-wrap">
        <div className="rm-privacy-head">
          <h2 data-split>{t.title}</h2>
          <p>{t.body}</p>
        </div>
        <div className="rm-route">
          <div className="rm-wire" aria-hidden="true">
            <span className="rm-wire-fill" />
            <span className="rm-packet">
              <Icon icon={CircleLock01Icon} size={16} />
              <span data-plain={t.message}>{t.message}</span>
            </span>
          </div>
          <ul>
            <li>
              <Icon icon={SmartPhone01Icon} size={30} />
              {t.phone}
            </li>
            <li>
              <Icon icon={CircleLock01Icon} size={30} />
              {t.relay}
            </li>
            <li>
              <Icon icon={ComputerIcon} size={30} />
              {t.computer}
            </li>
          </ul>
        </div>
        <div className="rm-privacy-facts">
          {t.facts.map((fact) => (
            <div key={fact.title}>
              <h3>{fact.title}</h3>
              <p>{fact.body}</p>
            </div>
          ))}
        </div>
        <a className="rm-text-link" href={PRIVACY_URL}>
          {t.link}
          <Icon icon={ArrowUpRight01Icon} size={18} />
        </a>
      </div>
    </section>
  );
}

function Setup({ t }: { t: RemoteContent["setup"] }) {
  return (
    <section className="rm-setup" id="setup">
      <div className="rm-wrap">
        <h2 data-split>{t.title}</h2>
        <div className="rm-setup-list">
          <span className="rm-setup-line" aria-hidden="true">
            <span className="rm-setup-fill" />
          </span>
          <ol>
            {t.steps.map((step, index) => (
              <li key={step.title}>
                <span className="rm-setup-icon">
                  <Icon icon={SETUP_ICONS[index]} size={30} />
                </span>
                <h3>{step.title}</h3>
                <p>{step.body}</p>
                {index === 2 ? (
                  <a className="rm-text-link" href={PHONE_SOURCE_URL}>
                    {t.sourceLink}
                    <Icon icon={ArrowUpRight01Icon} size={18} />
                  </a>
                ) : null}
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}

function Answers({ t }: { t: RemoteContent }) {
  return (
    <section className="rm-answers" id="faq">
      <div className="rm-wrap rm-answers-grid">
        <aside className="rm-facts" aria-labelledby="rm-facts-title">
          <h2 id="rm-facts-title">{t.facts.title}</h2>
          <p>{t.facts.summary}</p>
          <dl>
            {t.facts.rows.map((row) => (
              <div key={row.term}>
                <dt>{row.term}</dt>
                <dd>{row.value}</dd>
              </div>
            ))}
          </dl>
        </aside>
        <div className="rm-faq">
          <h2 data-split>{t.faq.title}</h2>
          {t.faq.items.map((item, index) => (
            <details key={item.q} name="remote-faq" open={index === 1}>
              <summary>
                {item.q}
                <Icon icon={PlusSignIcon} />
              </summary>
              <p>{item.a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

function Cta({ t, locale }: { t: RemoteContent; locale: Locale }) {
  return (
    <section className="rm-cta">
      <Sky tone="dusk" />
      <div className="rm-wrap rm-cta-copy">
        <h2 data-split>
          {t.cta.title[0]}
          {locale === "en" ? " " : null}
          <br />
          {t.cta.title[1]}
        </h2>
        <p>{t.cta.body}</p>
        <GetDjl labels={t.get} tone="white" />
      </div>
      <div className="rm-cta-stage">
        <Phone className="rm-cta-phone">
          <Image
            src={`/remote/screens/${locale}-dark.webp`}
            alt={t.cta.alt}
            {...SCREEN}
            unoptimized
          />
        </Phone>
      </div>
    </section>
  );
}

function Footer({ t, locale }: { t: RemoteContent; locale: Locale }) {
  const f = t.footer;
  const other =
    locale === "en" ? { href: "/remote", lang: "zh-CN" } : { href: "/en/remote", lang: "en" };
  return (
    <footer className="rm-footer">
      <div className="rm-wrap">
        <div className="rm-footer-links">
          <nav aria-label={f.product}>
            <h2>{f.product}</h2>
            <a href={localeHref("/", locale)}>{f.desktop}</a>
            <a href="#top">{f.remote}</a>
            <a href={localeHref("/changelog", locale)}>{f.changelog}</a>
          </nav>
          <nav aria-label={f.learn}>
            <h2>{f.learn}</h2>
            <a href={localeHref("/docs", locale)}>{f.docs}</a>
            <a href="#setup">{t.nav.setup}</a>
            <a href="#faq">{t.nav.faq}</a>
          </nav>
          <nav aria-label={f.open}>
            <h2>{f.open}</h2>
            <a href={SOURCE_URL}>GitHub</a>
            <a href={`${SOURCE_URL}/blob/main/LICENSE`}>{f.license}</a>
            <a href={PRIVACY_URL}>{f.privacy}</a>
          </nav>
        </div>
        <div className="rm-footer-base">
          <span>{f.copyright}</span>
          <a href={other.href} lang={other.lang}>
            {f.language}
          </a>
        </div>
        <div className="rm-wordmark" aria-hidden="true">
          {Array.from("DJL Remote", (letter, index) => (
            <span key={index}>{letter === " " ? "\u00a0" : letter}</span>
          ))}
        </div>
      </div>
    </footer>
  );
}

export function RemotePage({ locale, release }: { locale: Locale; release: ReleaseCard | null }) {
  const t = remoteContent[locale];
  const news = release
    ? t.announcement.text.replace("{version}", formatReleaseVersion(release.version))
    : t.announcement.fallback;
  return (
    <div className={`remote ${homeFontVariables}`} lang={t.htmlLang}>
      <script
        type="application/ld+json"
        // The markup is built from this app's own copy; "<" is escaped so it cannot close the tag.
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(remoteJsonLd(locale)).replace(/</g, "\\u003c"),
        }}
      />
      <Announcement t={t.announcement} text={news} href={localeHref("/changelog", locale)} />
      <Nav t={t} locale={locale} />
      <Motion>
        <main>
          <Hero t={t} locale={locale} />
          <AiBand t={t.ai} />
          <Tour t={t.tour} controls={t.controls} locale={locale} />
          <Gallery t={t.gallery} />
          <More t={t.more} locale={locale} />
          <Privacy t={t.privacy} />
          <Setup t={t.setup} />
          <Answers t={t} />
          <Cta t={t} locale={locale} />
        </main>
        <Footer t={t} locale={locale} />
      </Motion>
    </div>
  );
}
