import {
  AiChat02Icon,
  Alert02Icon,
  ArrowDown01Icon,
  ArrowRight02Icon,
  ArrowUpRight01Icon,
  ChipIcon,
  ComputerIcon,
  Download04Icon,
  GithubIcon,
  InformationCircleIcon,
  LockKeyIcon,
  News01Icon,
  PackageIcon,
  ServerStack01Icon,
  SmartPhone01Icon,
  Tick02Icon,
  Wrench01Icon,
} from "@hugeicons/core-free-icons";
import type { IconSvgElement } from "@hugeicons/react";
import type { CSSProperties } from "react";
import { content, formatGb, localModelCatalog, type Locale } from "../content";
import { Cta, Footer, Header } from "../front/Chrome";
import { frontCopy } from "../front/content";
import "../front/front.css";
import { Motion } from "../front/Motion";
import type { ReleaseCard } from "../home/Changelog";
import { homeFontVariables } from "../home/fonts";
import { localeHref } from "../localeHref";
import { SOURCE_URL } from "../remote/content";
import { Icon } from "../remote/Hugeicon";
import "./docs.css";
import { DocsToc } from "./DocsToc";

const RUNTIME_ICONS: IconSvgElement[] = [Download04Icon, ServerStack01Icon];
const MOST_MEMORY = Math.max(...localModelCatalog.map((model) => model.minMemoryGb));

function Steps({ items }: { items: readonly { k: string; v: string }[] }) {
  return (
    <ol className="dc-steps">
      {items.map((step, index) => (
        <li key={step.k}>
          <span className="dc-step-n" aria-hidden="true">
            {index + 1}
          </span>
          <h3>{step.k}</h3>
          <p>{step.v}</p>
        </li>
      ))}
    </ol>
  );
}

// A still of the DJL app (the same captures the home page uses), captioned with the step it shows.
function Shot({
  src,
  width,
  height,
  caption,
}: {
  src: string;
  width: number;
  height: number;
  caption: string;
}) {
  return (
    <figure className="dc-shot">
      <div className="fp-frame fp-frame--pad">
        <img src={src} alt="" width={width} height={height} loading="lazy" decoding="async" />
      </div>
      <figcaption>{caption}</figcaption>
    </figure>
  );
}

// The docs in the site's dark system. A sticky column holds the page's sections (with scroll-spy)
// and resources; the article is one readable column.
export function DocsShell({ locale, releases }: { locale: Locale; releases: ReleaseCard[] }) {
  const t = content[locale];
  const g = t.guide;
  const home = t.home;
  const front = frontCopy[locale];
  const href = (path: string) => localeHref(path, locale);

  const groups = [
    { label: g.sections.use, items: [{ id: "use", label: g.use.title }] },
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
  const jumps = [
    { id: "use", icon: AiChat02Icon, label: g.sections.use, title: g.use.title },
    { id: "local-model", icon: ChipIcon, label: g.sections.local, title: g.local.title },
  ];
  const next = [
    {
      href: href("/changelog"),
      icon: News01Icon,
      title: home.nav.changelog,
      body: home.changelog.more,
    },
    {
      href: href("/remote"),
      icon: SmartPhone01Icon,
      title: front.footer.remote,
      body: home.nav.phone,
    },
    { href: SOURCE_URL, icon: GithubIcon, title: home.footer.github, body: home.nav.github },
  ];

  return (
    <div className={`fp ${homeFontVariables}`} lang={t.htmlLang}>
      <Header locale={locale} releases={releases} current="docs" />
      <Motion>
        <div className="fp-page">
          <main id="main">
            <section className="fp-top">
              <div className="fp-top-copy">
                <p className="fp-eyebrow">{home.nav.docs}</p>
                <h1>{g.title}</h1>
                <p className="fp-lede">{g.lede}</p>
              </div>
              <ul className="dc-jump">
                {jumps.map((jump) => (
                  <li key={jump.id}>
                    <a href={`#${jump.id}`}>
                      <Icon icon={jump.icon} size={22} />
                      <span>{jump.label}</span>
                      <strong>{jump.title}</strong>
                      <Icon icon={ArrowDown01Icon} size={18} />
                    </a>
                  </li>
                ))}
              </ul>
            </section>

            <section className="dc-body">
              <DocsToc label={g.toc} groups={groups}>
                <div className="dc-side-group">
                  <p>{g.resources}</p>
                  <ul>
                    <li>
                      <a href={href("/changelog")}>{home.nav.changelog}</a>
                    </li>
                    <li>
                      <a href={href("/remote")}>{front.footer.remote}</a>
                    </li>
                    <li>
                      <a href={SOURCE_URL}>
                        GitHub
                        <Icon icon={ArrowUpRight01Icon} size={14} />
                      </a>
                    </li>
                    <li>
                      <a href="#get">{home.nav.download}</a>
                    </li>
                  </ul>
                </div>
              </DocsToc>

              <article className="dc-main">
                <section id="use" className="dc-section">
                  <p className="dc-kicker">
                    <b>01</b> {g.sections.use}
                  </p>
                  <h2>{g.use.title}</h2>
                  <p className="dc-lead">{g.use.body}</p>
                  <Steps items={g.use.steps} />
                  <Shot
                    src="/home/approval.webp"
                    width={1780}
                    height={540}
                    caption={g.use.steps[2].k}
                  />
                  <p className="dc-note">
                    <Icon icon={InformationCircleIcon} size={18} />
                    <span>{g.use.note}</span>
                  </p>
                </section>

                <section id="local-model" className="dc-section">
                  <p className="dc-kicker">
                    <b>02</b> {g.sections.local}
                  </p>
                  <h2>{g.local.title}</h2>
                  <p className="dc-lead">{g.local.body}</p>
                  <Steps items={g.local.steps} />
                  <Shot
                    src="/home/local.webp"
                    width={1780}
                    height={1000}
                    caption={g.local.steps[1].k}
                  />
                  <p className="dc-note">
                    <Icon icon={ComputerIcon} size={18} />
                    <span>{g.local.desktopOnly}</span>
                  </p>
                </section>

                <section id="runtimes" className="dc-section">
                  <p className="dc-kicker">
                    <b>03</b> {g.sections.local}
                  </p>
                  <h2>{g.local.runtimeTitle}</h2>
                  <div className="dc-cards">
                    {g.local.runtimes.map((runtime, index) => (
                      <div key={runtime.k} className="dc-card">
                        <Icon icon={RUNTIME_ICONS[index] ?? PackageIcon} size={22} />
                        <h3>{runtime.k}</h3>
                        <p>{runtime.v}</p>
                      </div>
                    ))}
                  </div>
                </section>

                <section id="models" className="dc-section">
                  <p className="dc-kicker">
                    <b>04</b> {g.sections.local}
                  </p>
                  <h2>{g.local.table.title}</h2>
                  <p className="dc-lead">{g.local.table.caption}</p>
                  <div className="dc-table">
                    <table>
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
                            <td>
                              <span
                                className="dc-meter"
                                style={{ "--v": model.minMemoryGb / MOST_MEMORY } as CSSProperties}
                              >
                                {model.minMemoryGb} GB
                              </span>
                            </td>
                            <td>{formatGb(model.downloadGb)}</td>
                            <td>
                              <span className="dc-pill" data-agent={model.agent || undefined}>
                                {model.agent ? <Icon icon={Tick02Icon} size={14} /> : null}
                                {model.agent ? g.local.table.yes : g.local.table.no}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <div className="dc-card dc-card--warn">
                    <Icon icon={Alert02Icon} size={22} />
                    <h3>{g.local.warning.title}</h3>
                    <p>{g.local.warning.body}</p>
                  </div>
                  <div className="dc-cards">
                    <div className="dc-card">
                      <Icon icon={Wrench01Icon} size={22} />
                      <h3>{g.local.context.title}</h3>
                      <p>{g.local.context.body}</p>
                    </div>
                    <div className="dc-card">
                      <Icon icon={PackageIcon} size={22} />
                      <h3>{g.local.custom.title}</h3>
                      <p>{g.local.custom.body}</p>
                    </div>
                  </div>
                </section>

                <section id="privacy" className="dc-section">
                  <p className="dc-kicker">
                    <b>05</b> {g.sections.local}
                  </p>
                  <h2>{g.local.privacy.title}</h2>
                  <div className="dc-card dc-card--lock">
                    <Icon icon={LockKeyIcon} size={22} />
                    <p>{g.local.privacy.body}</p>
                  </div>
                </section>

                <nav className="dc-next" aria-label={g.resources}>
                  <p>{g.resources}</p>
                  <ul>
                    {next.map((link) => (
                      <li key={link.href}>
                        <a href={link.href}>
                          <Icon icon={link.icon} size={22} />
                          <strong>{link.title}</strong>
                          <span>{link.body}</span>
                          <Icon icon={ArrowRight02Icon} size={18} />
                        </a>
                      </li>
                    ))}
                  </ul>
                </nav>
              </article>
            </section>

            <Cta locale={locale} />
          </main>
          <Footer locale={locale} current="docs" />
        </div>
      </Motion>
    </div>
  );
}
