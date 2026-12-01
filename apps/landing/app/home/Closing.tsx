"use client";

import Image from "next/image";
import { Plus } from "lucide-react";
import type { Content, Locale } from "../content";
import { GITHUB_REPOSITORY_URL } from "../lib/githubDesktopDownloads";
import { localeHref } from "../localeHref";
import { DownloadButtons, useDownloadPair } from "./Hero";

export function Faq({ t }: { t: Content }) {
  const faq = t.home.faq;
  return (
    <section className="h-section" style={{ paddingTop: 0 }}>
      <div className="h-wrap h-faq">
        <h2 className="h-h2">{faq.title}</h2>
        <div>
          {faq.items.map((item) => (
            <details key={item.q}>
              <summary>
                {item.q}
                <Plus size={18} aria-hidden="true" />
              </summary>
              <p>{item.a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

export function Cta({ t }: { t: Content }) {
  return (
    <section className="h-cta">
      <div className="h-wrap">
        <h2>{t.home.cta.title}</h2>
        <DownloadButtons t={t} />
      </div>
    </section>
  );
}

export function Footer({ t, locale }: { t: Content; locale: Locale }) {
  const f = t.home.footer;
  const [primary] = useDownloadPair({ mac: f.download, windows: f.download });
  return (
    <footer className="h-footer">
      <div className="h-wrap">
        <div className="h-footer-row">
          <a className="h-brand" href={localeHref("/", locale)}>
            <Image src="/djl-logo.png" alt="" width={56} height={56} unoptimized />
            DJL
          </a>
          <div>
            <h3>{f.product}</h3>
            <ul>
              <li>
                <a href={primary.href}>{f.download}</a>
              </li>
              <li>
                {/* Download route handlers redirect: plain navigation, not client routing. */}
                <a href={"/download/mac/x64"}>{t.home.cta.intel}</a>
              </li>
              <li>
                <a href={localeHref("/changelog", locale)}>{f.changelog}</a>
              </li>
            </ul>
          </div>
          <div>
            <h3>{f.resources}</h3>
            <ul>
              <li>
                <a href={localeHref("/docs", locale)}>{f.docs}</a>
              </li>
              <li>
                <a href={GITHUB_REPOSITORY_URL} target="_blank" rel="noreferrer">
                  {f.github}
                </a>
              </li>
            </ul>
          </div>
        </div>
        <div className="h-footer-base">
          <span>{f.copyright}</span>
          <a href={locale === "zh" ? "/en" : "/"}>{locale === "zh" ? "English" : "中文"}</a>
        </div>
      </div>
    </footer>
  );
}
