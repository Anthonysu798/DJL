"use client";

import { ArrowRight02Icon, GithubIcon, TranslateIcon } from "@hugeicons/core-free-icons";
import Image from "next/image";
import { useEffect, useRef, useState, type MouseEvent } from "react";
import type { Locale } from "../content";
import { localeHref } from "../localeHref";
import { SOURCE_URL } from "../remote/content";
import { GetDjl, useOnPhone, type GetLabels } from "../remote/GetDjl";
import { Icon } from "../remote/Hugeicon";
import { useDownloadTarget } from "../useDownloadTarget";

export type NavLabels = {
  label: string;
  home: string;
  menu: string;
  close: string;
  github: string;
  language: string;
  download: string;
  rail: string;
  /** Headings of the two link groups in the menu. */
  groups: readonly [string, string];
  /** The home page's address on another page, empty on the home page itself. */
  base: string;
  /** This page's path without the language, empty on the home page: the language switch keeps it. */
  path: string;
  /** The address of the page being read, when it is one of `pages`. */
  current?: string;
  sections: readonly { id: string; label: string }[];
  pages: readonly { href: string; label: string }[];
  /** Pages that only the menu has room for. */
  more: readonly { href: string; label: string }[];
};

// A floating bar whose highlight slides to the link you point at and otherwise rests on the section
// being read, plus the tick rail on the right edge that shows the same thing on wide screens.
// Structure after "Floating Glassmorphic Navbar with Morphing Pill Indicator" by themeocean and
// "Header Navbar" by Eldora UI on 21st.dev; the pill is a CSS transition.
export function Nav({ t, get, locale }: { t: NavLabels; get: GetLabels; locale: Locale }) {
  const download = useDownloadTarget({ mac: t.download, windows: t.download });
  const onPhone = useOnPhone();
  const other = {
    href: locale === "en" ? t.path || "/" : `/en${t.path}`,
    lang: locale === "en" ? "zh-CN" : "en",
  };

  const [open, setOpen] = useState(false);
  const [reading, setReading] = useState<string | null>(null);
  const [pointed, setPointed] = useState<string | null>(null);
  const [pill, setPill] = useState<{ x: number; w: number } | null>(null);
  const list = useRef<HTMLUListElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const sheet = useRef<HTMLDivElement>(null);
  const lit = pointed ?? reading ?? t.current ?? null;

  // Measured again when the web font arrives or the window changes, since the pill can rest on a
  // link for the whole visit.
  useEffect(() => {
    let live = true;
    const measure = () => {
      if (!live) return;
      const el = lit ? list.current?.querySelector<HTMLElement>(`[data-id="${lit}"]`) : null;
      setPill(el ? { x: el.offsetLeft, w: el.offsetWidth } : null);
    };
    measure();
    void document.fonts.ready.then(measure);
    window.addEventListener("resize", measure);
    return () => {
      live = false;
      window.removeEventListener("resize", measure);
    };
  }, [lit]);

  useEffect(() => {
    // Another page has its own sections, and one of them may share a name with the home page's.
    if (t.base) return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const id = entry.target.id;
          if (entry.isIntersecting) setReading(id);
          else setReading((current) => (current === id ? null : current));
        }
      },
      { rootMargin: "-45% 0px -50% 0px" },
    );
    for (const { id } of t.sections) {
      const section = document.getElementById(id);
      if (section) observer.observe(section);
    }
    return () => observer.disconnect();
  }, [t.base, t.sections]);

  useEffect(() => {
    if (!open) return;
    const root = document.documentElement;
    root.style.overflow = "hidden";
    // Everything the sheet covers is out of reach until it closes.
    const covered = [...document.querySelectorAll<HTMLElement>(".fp-page, .fp-skip, .fp-bar")];
    for (const el of covered) el.inert = true;
    sheet.current?.querySelector<HTMLElement>("a")?.focus({ preventScroll: true });
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      toggle.current?.focus();
    };
    const wide = window.matchMedia("(min-width: 960px)");
    const onWide = () => wide.matches && setOpen(false);
    window.addEventListener("keydown", onKey);
    wide.addEventListener("change", onWide);
    return () => {
      root.style.overflow = "";
      for (const el of covered) el.inert = el.matches(".fp-bar[data-closed]");
      window.removeEventListener("keydown", onKey);
      wide.removeEventListener("change", onWide);
    };
  }, [open]);

  // The link disappears with the sheet: the keyboard continues from the section it led to.
  const follow = (event: MouseEvent<HTMLAnchorElement>) => {
    setOpen(false);
    const id = event.currentTarget.hash.slice(1);
    setTimeout(() => {
      const target = id ? document.getElementById(id) : null;
      if (!target) return toggle.current?.focus({ preventScroll: true });
      target.tabIndex = -1;
      target.focus({ preventScroll: true });
    });
  };

  return (
    <>
      <header className="fp-header" data-open={open ? "" : undefined}>
        <nav className="fp-nav" aria-label={t.label}>
          <a className="fp-brand" href={localeHref("/", locale)} aria-label={t.home}>
            <Image src="/home/logo.webp" alt="" width={56} height={56} unoptimized />
            DJL
          </a>
          <ul className="fp-links" ref={list} onPointerLeave={() => setPointed(null)}>
            <li
              className="fp-pill"
              aria-hidden="true"
              data-on={pill ? "" : undefined}
              style={pill ? { transform: `translateX(${pill.x}px)`, width: pill.w } : undefined}
            />
            {t.sections.map((link) => (
              <li key={link.id}>
                <a
                  href={`${t.base}#${link.id}`}
                  data-id={link.id}
                  aria-current={reading === link.id ? "true" : undefined}
                  onPointerEnter={() => setPointed(link.id)}
                  onFocus={() => setPointed(link.id)}
                  onBlur={() => setPointed(null)}
                >
                  {link.label}
                </a>
              </li>
            ))}
            {t.pages.map((link) => (
              <li key={link.href}>
                <a
                  href={link.href}
                  data-id={link.href}
                  aria-current={link.href === t.current ? "page" : undefined}
                  onPointerEnter={() => setPointed(link.href)}
                  onFocus={() => setPointed(link.href)}
                  onBlur={() => setPointed(null)}
                >
                  {link.label}
                </a>
              </li>
            ))}
          </ul>
          <div className="fp-actions">
            <a
              className="fp-round fp-wide"
              href={other.href}
              lang={other.lang}
              aria-label={t.language}
            >
              <Icon icon={TranslateIcon} />
            </a>
            <a className="fp-round fp-wide" href={SOURCE_URL} aria-label={t.github}>
              <Icon icon={GithubIcon} />
            </a>
            <a
              className="fp-btn fp-btn--light fp-btn--small"
              href={onPhone ? "#get" : download.href}
            >
              {t.download}
            </a>
            <button
              ref={toggle}
              type="button"
              className="fp-round fp-burger"
              aria-expanded={open}
              aria-controls="fp-sheet"
              aria-label={open ? t.close : t.menu}
              onClick={() => setOpen((value) => !value)}
            >
              <span aria-hidden="true" />
            </button>
          </div>
        </nav>
        <div
          id="fp-sheet"
          className="fp-sheet"
          ref={sheet}
          role="dialog"
          aria-modal="true"
          aria-label={t.menu}
          inert={!open}
        >
          <div className="fp-sheet-group">
            <p>{t.groups[0]}</p>
            <ul>
              {t.sections.map((link, index) => (
                <li key={link.id}>
                  <a href={`${t.base}#${link.id}`} onClick={t.base ? undefined : follow}>
                    <span aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>
          <div className="fp-sheet-group fp-sheet-group--pages">
            <p>{t.groups[1]}</p>
            <ul>
              {[...t.pages, ...t.more].map((link) => (
                <li key={link.href}>
                  <a href={link.href} aria-current={link.href === t.current ? "page" : undefined}>
                    {link.label}
                    <Icon icon={ArrowRight02Icon} size={18} />
                  </a>
                </li>
              ))}
            </ul>
            <div className="fp-sheet-foot">
              <GetDjl labels={get} tone="white" />
              <div>
                <a href={other.href} lang={other.lang}>
                  <Icon icon={TranslateIcon} />
                  {t.language}
                </a>
                <a href={SOURCE_URL}>
                  <Icon icon={GithubIcon} />
                  GitHub
                </a>
              </div>
            </div>
          </div>
        </div>
      </header>
      {t.base ? null : (
        <nav className="fp-rail" aria-label={t.rail}>
          <ul>
            {t.sections.map((link) => (
              <li key={link.id}>
                <a href={`#${link.id}`} aria-current={reading === link.id ? "true" : undefined}>
                  <span>{link.label}</span>
                </a>
              </li>
            ))}
          </ul>
        </nav>
      )}
    </>
  );
}
