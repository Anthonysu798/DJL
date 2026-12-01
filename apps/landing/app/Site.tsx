"use client";

import "./home/home.css";
import "./home/hero-app-demo.css";
import { useEffect, useRef } from "react";
import { content, type Locale } from "./content";
import { Changelog, type ReleaseCard } from "./home/Changelog";
import { Cta, Faq, Footer } from "./home/Closing";
import { Features } from "./home/Features";
import { homeFontVariables } from "./home/fonts";
import { Grid } from "./home/Grid";
import { Hero } from "./home/Hero";
import { Nav } from "./home/Nav";

// Blocks fade up once as they enter. Content stays visible until this runs, and reduced motion
// skips it entirely (see home.css).
function useReveal(root: React.RefObject<HTMLElement | null>) {
  useEffect(() => {
    const el = root.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const targets = Array.from(el.querySelectorAll<HTMLElement>("[data-reveal]"));
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          entry.target.setAttribute("data-shown", "");
          observer.unobserve(entry.target);
        }
      },
      { rootMargin: "0px 0px -10% 0px" },
    );
    // Anything already on screen is shown at once, so nothing above the fold blinks.
    for (const target of targets) {
      if (target.getBoundingClientRect().top < window.innerHeight)
        target.setAttribute("data-shown", "");
      else observer.observe(target);
    }
    el.setAttribute("data-reveal-ready", "");
    return () => observer.disconnect();
  }, [root]);
}

export function Site({ locale, releases }: { locale: Locale; releases: ReleaseCard[] }) {
  const t = content[locale];
  const root = useRef<HTMLElement>(null);
  useReveal(root);

  return (
    <main ref={root} lang={t.htmlLang} className={`home ${homeFontVariables}`}>
      <Nav t={t} locale={locale} />
      <Hero t={t} />
      <Features t={t} locale={locale} />
      <Grid t={t} />
      <Changelog t={t} locale={locale} releases={releases} />
      <Faq t={t} />
      <Cta t={t} />
      <Footer t={t} locale={locale} />
    </main>
  );
}
