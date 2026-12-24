"use client";

import { GithubIcon, TranslateIcon } from "@hugeicons/core-free-icons";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import type { Locale } from "../content";
import { localeHref } from "../localeHref";
import { useDownloadTarget } from "../useDownloadTarget";
import { SOURCE_URL, type RemoteContent } from "./content";
import { GetDjl, useOnPhone } from "./GetDjl";
import { Icon } from "./Hugeicon";

// A floating bar whose highlight slides to the link you point at and otherwise rests on the section
// being read. Structure after "Floating Glassmorphic Navbar with Morphing Pill Indicator" by
// themeocean on 21st.dev; the pill is a CSS transition here instead of Framer Motion.
export function Nav({ t, locale }: { t: RemoteContent; locale: Locale }) {
  const nav = t.nav;
  const links = [
    { id: "tour", label: nav.tour },
    { id: "features", label: nav.features },
    { id: "privacy", label: nav.privacy },
    { id: "setup", label: nav.setup },
    { id: "faq", label: nav.faq },
  ];
  const download = useDownloadTarget({ mac: nav.download, windows: nav.download });
  const onPhone = useOnPhone();
  const other = {
    href: locale === "en" ? "/remote" : "/en/remote",
    lang: locale === "en" ? "zh-CN" : "en",
  };

  const [open, setOpen] = useState(false);
  const [reading, setReading] = useState<string | null>(null);
  const [pointed, setPointed] = useState<string | null>(null);
  const [pill, setPill] = useState<{ x: number; w: number } | null>(null);
  const list = useRef<HTMLUListElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const sheet = useRef<HTMLDivElement>(null);
  const lit = pointed ?? reading;

  useEffect(() => {
    const el = list.current?.querySelector<HTMLElement>(`[data-id="${lit}"]`);
    setPill(el ? { x: el.offsetLeft, w: el.offsetWidth } : null);
  }, [lit]);

  useEffect(() => {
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
    for (const id of ["tour", "features", "privacy", "setup", "faq"]) {
      const section = document.getElementById(id);
      if (section) observer.observe(section);
    }
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!open) return;
    const root = document.documentElement;
    root.style.overflow = "hidden";
    // Everything the sheet covers is out of reach until it closes.
    const page = document.querySelector<HTMLElement>(".rm-page");
    if (page) page.inert = true;
    sheet.current?.querySelector<HTMLElement>("a")?.focus({ preventScroll: true });
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      toggle.current?.focus();
    };
    const wide = window.matchMedia("(min-width: 900px)");
    const onWide = () => wide.matches && setOpen(false);
    window.addEventListener("keydown", onKey);
    wide.addEventListener("change", onWide);
    return () => {
      root.style.overflow = "";
      if (page) page.inert = false;
      window.removeEventListener("keydown", onKey);
      wide.removeEventListener("change", onWide);
    };
  }, [open]);

  // The link disappears with the sheet, so focus goes back to the button that opened it.
  const follow = () => {
    setOpen(false);
    toggle.current?.focus({ preventScroll: true });
  };

  return (
    <header className="rm-header" data-open={open ? "" : undefined}>
      <nav className="rm-nav" aria-label={nav.label}>
        <a className="rm-brand" href={localeHref("/", locale)} aria-label={nav.home}>
          <Image src="/djl-logo.png" alt="" width={56} height={56} unoptimized />
          DJL
        </a>
        <ul className="rm-links" ref={list} onPointerLeave={() => setPointed(null)}>
          <li
            className="rm-pill"
            aria-hidden="true"
            data-on={pill ? "" : undefined}
            style={pill ? { transform: `translateX(${pill.x}px)`, width: pill.w } : undefined}
          />
          {links.map((link) => (
            <li key={link.id}>
              <a
                href={`#${link.id}`}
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
        </ul>
        <div className="rm-actions">
          <a
            className="rm-round rm-wide"
            href={other.href}
            lang={other.lang}
            aria-label={t.footer.language}
          >
            <Icon icon={TranslateIcon} />
          </a>
          <a className="rm-round rm-wide" href={SOURCE_URL} aria-label={nav.github}>
            <Icon icon={GithubIcon} />
          </a>
          <a className="rm-btn rm-btn--ink rm-btn--small" href={onPhone ? "#setup" : download.href}>
            {nav.download}
          </a>
          <button
            ref={toggle}
            type="button"
            className="rm-round rm-burger"
            aria-expanded={open}
            aria-controls="rm-sheet"
            aria-label={open ? nav.close : nav.menu}
            onClick={() => setOpen((value) => !value)}
          >
            <span aria-hidden="true" />
          </button>
        </div>
      </nav>
      <div id="rm-sheet" className="rm-sheet" ref={sheet} inert={!open}>
        <ul>
          {links.map((link) => (
            <li key={link.id}>
              <a href={`#${link.id}`} onClick={follow}>
                {link.label}
              </a>
            </li>
          ))}
        </ul>
        <div className="rm-sheet-foot">
          <GetDjl labels={t.get} />
          <div>
            <a href={other.href} lang={other.lang}>
              <Icon icon={TranslateIcon} />
              {t.footer.language}
            </a>
            <a href={SOURCE_URL}>
              <Icon icon={GithubIcon} />
              GitHub
            </a>
          </div>
        </div>
      </div>
    </header>
  );
}
