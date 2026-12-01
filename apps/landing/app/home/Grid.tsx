import { ArrowUp, Check, FileImage, FileText, Paperclip } from "lucide-react";
import type { Content } from "../content";
import { Art, Window } from "./parts";

export function Grid({ t }: { t: Content }) {
  const g = t.home.grid;
  return (
    <section id="features" className="h-section" style={{ paddingTop: 0 }}>
      <div className="h-wrap">
        <h2 className="h-h2">{g.title}</h2>
        <div className="h-grid">
          <article className="h-card" data-reveal>
            <div className="h-card-text">
              <h3 className="h-card-title">{g.skills.title}</h3>
              <p className="h-card-body">{g.skills.body}</p>
            </div>
            <Art tone="sage">
              <Window title={g.skills.title}>
                <div className="ui">
                  {g.skills.items.map((item, index) => (
                    <div className="ui-skill" key={item}>
                      <span>{item}</span>
                      {index < 2 ? (
                        <span className="ui-pill ui-pill--ok">
                          <Check size={11} aria-hidden="true" style={{ marginRight: 4 }} />
                          {g.skills.installed}
                        </span>
                      ) : (
                        <span className="ui-btn ui-btn--dark">{g.skills.install}</span>
                      )}
                    </div>
                  ))}
                </div>
              </Window>
            </Art>
          </article>

          <article className="h-card" data-reveal>
            <div className="h-card-text">
              <h3 className="h-card-title">{g.files.title}</h3>
              <p className="h-card-body">{g.files.body}</p>
            </div>
            <Art tone="mist">
              <div className="ui" style={{ width: "100%" }}>
                <div className="ui-files">
                  {g.files.files.map((file) => (
                    <span className="ui-chip" key={file}>
                      {file.endsWith(".png") ? (
                        <FileImage size={13} aria-hidden="true" />
                      ) : (
                        <FileText size={13} aria-hidden="true" />
                      )}
                      {file}
                    </span>
                  ))}
                </div>
                <div className="ui-composer" style={{ marginTop: 0, color: "var(--ui-text)" }}>
                  <span className="ui-row">
                    <Paperclip size={14} aria-hidden="true" color="#5c5c5c" />
                    {g.files.prompt}
                  </span>
                  <span className="ui-send" aria-hidden="true">
                    <ArrowUp size={14} />
                  </span>
                </div>
              </div>
            </Art>
          </article>

          <article className="h-card" data-reveal>
            <div className="h-card-text">
              <h3 className="h-card-title">{g.local.title}</h3>
              <p className="h-card-body">{g.local.body}</p>
            </div>
            <Art tone="clay">
              <Window title={g.local.title}>
                <div className="ui ui-pad">
                  <div className="ui-muted" style={{ fontSize: 12 }}>
                    {g.local.recommended}
                  </div>
                  <div className="ui-title">{g.local.model}</div>
                  <div className="ui-muted" style={{ marginBottom: 12 }}>
                    {g.local.detail}
                  </div>
                  <span className="ui-btn ui-btn--dark">{g.local.install}</span>
                </div>
              </Window>
            </Art>
          </article>
        </div>
      </div>
    </section>
  );
}
