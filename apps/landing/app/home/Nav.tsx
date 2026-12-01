"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { Menu, X } from "lucide-react";
import type { Content, Locale } from "../content";
import { GITHUB_REPOSITORY_URL } from "../lib/githubDesktopDownloads";
import { localeHref } from "../localeHref";
import { GithubMark } from "../ui/github-mark";
import { useDownloadTarget } from "../useDownloadTarget";

// On another page (changelog, docs) the section links lead back to the home page's sections.
export function Nav({
  t,
  locale,
  current,
}: {
  t: Content;
  locale: Locale;
  current?: "changelog" | "docs";
}) {
  const nav = t.home.nav;
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const sentinel = useRef<HTMLSpanElement>(null);
  const download = useDownloadTarget({ mac: nav.download, windows: nav.download });

  // A hairline appears under the bar once the page moves; watched with an observer, not a
  // scroll listener.
  useEffect(() => {
    const el = sentinel.current;
    if (!el) return;
    const observer = new IntersectionObserver(([entry]) => setScrolled(!entry.isIntersecting));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const home = current ? localeHref("/", locale) : "";
  const links = [
    { href: `${home}#agents`, label: nav.agents },
    { href: `${home}#features`, label: nav.features },
    { href: `${home}#phone`, label: nav.phone },
    { href: localeHref("/changelog", locale), label: nav.changelog, page: "changelog" as const },
    { href: localeHref("/docs", locale), label: nav.docs, page: "docs" as const },
  ];
  // The language switch keeps the visitor on the same page.
  const path = current ? `/${current}` : "";
  const other =
    locale === "zh" ? { href: `/en${path}`, label: "EN" } : { href: path || "/", label: "中文" };

  return (
    <>
      <span ref={sentinel} aria-hidden="true" style={{ position: "absolute", top: 0, height: 1 }} />
      <header className="h-nav" data-scrolled={scrolled || undefined}>
        <div className="h-wrap h-nav-row">
          <a className="h-brand" href={localeHref("/", locale)}>
            <Image src="/djl-logo.png" alt="" width={56} height={56} unoptimized />
            DJL
          </a>
          <nav className="h-nav-links" aria-label={locale === "zh" ? "主导航" : "Primary"}>
            {links.map((link) => (
              <a
                key={link.href}
                href={link.href}
                aria-current={link.page && link.page === current ? "page" : undefined}
              >
                {link.label}
              </a>
            ))}
          </nav>
          <div className="h-nav-actions">
            <a className="h-lang" href={other.href} lang={locale === "zh" ? "en" : "zh-CN"}>
              {other.label}
            </a>
            <a
              className="h-icon-btn h-github"
              href={GITHUB_REPOSITORY_URL}
              target="_blank"
              rel="noreferrer"
              aria-label={nav.github}
            >
              <GithubMark size={18} />
            </a>
            <a className="h-btn h-btn--dark h-btn--sm" href={download.href}>
              {nav.download}
            </a>
            <button
              type="button"
              className="h-icon-btn h-burger"
              aria-expanded={open}
              aria-controls="h-sheet"
              aria-label={open ? nav.close : nav.menu}
              onClick={() => setOpen((value) => !value)}
            >
              {open ? <X size={18} aria-hidden="true" /> : <Menu size={18} aria-hidden="true" />}
            </button>
          </div>
        </div>
      </header>
      <div id="h-sheet" className="h-sheet" data-open={open || undefined} aria-hidden={!open}>
        {links.map((link) => (
          <a
            key={link.href}
            href={link.href}
            tabIndex={open ? undefined : -1}
            onClick={() => setOpen(false)}
          >
            {link.label}
          </a>
        ))}
        <div className="h-sheet-row">
          <a
            className="h-btn h-btn--light h-btn--sm"
            href={other.href}
            tabIndex={open ? undefined : -1}
          >
            {locale === "zh" ? "English" : "中文"}
          </a>
          <a
            className="h-btn h-btn--light h-btn--sm"
            href={GITHUB_REPOSITORY_URL}
            target="_blank"
            rel="noreferrer"
            tabIndex={open ? undefined : -1}
          >
            GitHub
          </a>
        </div>
      </div>
    </>
  );
}
