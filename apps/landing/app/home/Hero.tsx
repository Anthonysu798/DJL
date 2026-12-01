"use client";

import { Download } from "lucide-react";
import type { Content } from "../content";
import { chinaMirrorTargets, useDownloadTarget } from "../useDownloadTarget";
import { HeroAppDemo } from "./HeroAppDemo";
import { Art } from "./parts";

// The visitor's platform leads; the other platform sits beside it. Hrefs are the release-resolving
// route handlers, so no version is pinned here.
export function useDownloadPair(labels: { mac: string; windows: string }) {
  const download = useDownloadTarget(labels);
  const mac = { href: "/download/mac/arm64", label: labels.mac };
  const windows = { href: "/download/windows", label: labels.windows };
  return download.platform === "windows" ? [windows, mac] : [mac, windows];
}

export function DownloadButtons({ t }: { t: Content }) {
  const hero = t.home.hero;
  const [primary, secondary] = useDownloadPair({
    mac: hero.downloadMac,
    windows: hero.downloadWindows,
  });
  const mirrors = chinaMirrorTargets({ mac: hero.mirrorMac, windows: hero.mirrorWindows });
  return (
    <>
      <div className="h-hero-ctas">
        <a className="h-btn h-btn--dark" href={primary.href}>
          {primary.label}
          <Download size={16} aria-hidden="true" />
        </a>
        <a className="h-btn h-btn--light" href={secondary.href}>
          {secondary.label}
        </a>
        <span className="h-fact">{hero.fact}</span>
      </div>
      <p className="h-mirrors">
        <span>{hero.mirrorLabel}</span>
        {mirrors.map((mirror) => (
          <a key={mirror.href} href={mirror.href}>
            {mirror.label}
          </a>
        ))}
      </p>
    </>
  );
}

export function Hero({ t }: { t: Content }) {
  const hero = t.home.hero;
  return (
    <section className="h-hero">
      <div className="h-wrap">
        <h1>{hero.title}</h1>
        <p className="h-hero-sub">{hero.sub}</p>
        <DownloadButtons t={t} />
        <Art tone="dusk" className="h-hero-art">
          <div role="region" aria-label={hero.previewLabel} className="h-hero-window">
            <HeroAppDemo t={t} />
          </div>
        </Art>
      </div>
    </section>
  );
}
