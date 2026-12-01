"use client";

import { useEffect, useState } from "react";
import { ArrowUpRight } from "lucide-react";
import { content, formatGb, localModelCatalog, type Locale } from "../content";
import { Cta, Footer } from "../home/Closing";
import { homeFontVariables } from "../home/fonts";
import { useDownloadPair } from "../home/Hero";
import { Nav } from "../home/Nav";
import { GITHUB_REPOSITORY_URL } from "../lib/githubDesktopDownloads";
import { localeHref } from "../localeHref";
import "../home/home.css";
import "./docs.css";

// In page order: the sidebar highlights the last section the reader has scrolled to.
const SECTION_IDS = ["use", "local-model", "runtimes", "models", "privacy"] as const;

// The docs in the home page's system: its nav, type and footer. A sticky sidebar holds the page's
// sections (with scroll-spy) and resources; the article is one readable column.
export function DocsShell({ locale }: { locale: Locale }) {
  const t = content[locale];
  const g = t.guide;
  const [activeId, setActiveId] = useState<string>("use");
  const [download] = useDownloadPair({ mac: t.home.nav.download, windows: t.home.nav.download });

  // The current section is the last one whose top has passed a quarter of the screen height. Checked
  // once per frame while scrolling; state only changes when the section does.
  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      const line = Math.max(140, window.innerHeight * 0.25);
      let current: string = SECTION_IDS[0];
      for (const id of SECTION_IDS) {
        const el = document.getElementById(id);
        if (el && el.getBoundingClientRect().top <= line) current = id;
      }
      setActiveId(current);
    };
    const schedule = () => {
      if (!frame) frame = window.requestAnimationFrame(update);
    };
    schedule();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, []);

  const groups: { label: string; items: { id: string; label: string }[] }[] = [
    {
      label: g.sections.use,
      items: [{ id: "use", label: g.use.title }],
    },
    {
      label: g.sections.local,
      items: [
        { id: "local-model", label: g.local.title },
        { id: "runtimes", label: g.local.runtimeTitle },
        { id: "models", label: g.local.table.title },
        { id: "privacy", label: g.local.privacy.title },
      ],
    },
  ];

  const steps = (items: readonly { k: string; v: string }[]) => (
    <ol className="docs-steps">
      {items.map((step) => (
        <li key={step.k}>
          <h3>{step.k}</h3>
          <p>{step.v}</p>
        </li>
      ))}
    </ol>
  );

  return (
    <main lang={t.htmlLang} className={`home ${homeFontVariables}`}>
      <Nav t={t} locale={locale} current="docs" />

      <div className="h-wrap docs-layout">
        <aside className="docs-side" aria-label={g.toc}>
          {groups.map((group) => (
            <div key={group.label} className="docs-side-group">
              <span className="docs-side-label">{group.label}</span>
              {group.items.map((item) => (
                <a
                  key={item.id}
                  href={`#${item.id}`}
                  aria-current={item.id === activeId ? "location" : undefined}
                >
                  {item.label}
                </a>
              ))}
            </div>
          ))}
          <div className="docs-side-group">
            <span className="docs-side-label">{g.resources}</span>
            <a href={localeHref("/changelog", locale)}>{t.home.nav.changelog}</a>
            <a href={GITHUB_REPOSITORY_URL} target="_blank" rel="noreferrer">
              GitHub
              <ArrowUpRight size={13} aria-hidden="true" />
            </a>
            <a href={download.href}>{t.home.nav.download}</a>
          </div>
        </aside>

        <article className="docs-main">
          <header className="docs-head">
            <h1>{g.title}</h1>
            <p className="docs-lede">{g.lede}</p>
            <nav className="docs-chips" aria-label={g.toc}>
              {groups
                .flatMap((group) => group.items)
                .map((item) => (
                  <a key={item.id} href={`#${item.id}`}>
                    {item.label}
                  </a>
                ))}
            </nav>
          </header>

          <section id="use" className="docs-section">
            <h2>{g.use.title}</h2>
            <p className="docs-body">{g.use.body}</p>
            {steps(g.use.steps)}
            <p className="docs-callout">{g.use.note}</p>
          </section>

          <section id="local-model" className="docs-section">
            <h2>{g.local.title}</h2>
            <p className="docs-body">{g.local.body}</p>
            {steps(g.local.steps)}
            <p className="docs-hint">{g.local.desktopOnly}</p>
          </section>

          <section id="runtimes" className="docs-section">
            <h2>{g.local.runtimeTitle}</h2>
            <div className="docs-runtimes">
              {g.local.runtimes.map((runtime) => (
                <div key={runtime.k} className="docs-card">
                  <h3>{runtime.k}</h3>
                  <p>{runtime.v}</p>
                </div>
              ))}
            </div>
          </section>

          <section id="models" className="docs-section">
            <h2>{g.local.table.title}</h2>
            <p className="docs-body">{g.local.table.caption}</p>
            <div className="docs-table-scroll">
              <table className="docs-table">
                <thead>
                  <tr>
                    <th scope="col">{g.local.table.model}</th>
                    <th scope="col">{g.local.table.memory}</th>
                    <th scope="col">{g.local.table.download}</th>
                    <th scope="col">{g.local.table.drives}</th>
                  </tr>
                </thead>
                <tbody>
                  {localModelCatalog.map((model) => (
                    <tr key={model.id}>
                      <th scope="row">{model.name}</th>
                      <td>{model.minMemoryGb} GB</td>
                      <td>{formatGb(model.downloadGb)}</td>
                      <td>
                        <span className="docs-pill" data-agent={model.agent || undefined}>
                          {model.agent ? g.local.table.yes : g.local.table.no}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="docs-card" data-kind="warning">
              <h3>{g.local.warning.title}</h3>
              <p>{g.local.warning.body}</p>
            </div>
            <div className="docs-pair">
              <div className="docs-card">
                <h3>{g.local.context.title}</h3>
                <p>{g.local.context.body}</p>
              </div>
              <div className="docs-card">
                <h3>{g.local.custom.title}</h3>
                <p>{g.local.custom.body}</p>
              </div>
            </div>
          </section>

          <section id="privacy" className="docs-section">
            <h2>{g.local.privacy.title}</h2>
            <p className="docs-body">{g.local.privacy.body}</p>
          </section>
        </article>
      </div>

      <Cta t={t} />
      <Footer t={t} locale={locale} />
    </main>
  );
}
