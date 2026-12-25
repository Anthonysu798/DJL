"use client";

import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useRef, useState } from "react";
import type { FrontCopy } from "./content";
import { Reel, type ReelLabels } from "./Reel";

gsap.registerPlugin(useGSAP, ScrollTrigger);

// Three steps that scroll past one screen that stays put: the recording on the right changes to the
// step being read. On narrow screens every step carries its own recording instead. After
// "Scroll 01" by Felipe Menezes on 21st.dev, driven by ScrollTrigger.
// Which part of each full-window recording the frame shows.
const ZOOM: Record<string, string> = { effort: "fp-zoom-picker", approve: "fp-zoom-approve" };

export function Tour({ t, labels }: { t: FrontCopy["tour"]; labels: ReelLabels }) {
  const root = useRef<HTMLElement>(null);
  const [active, setActive] = useState(0);

  useGSAP(
    () => {
      const media = gsap.matchMedia();
      media.add("(min-width: 960px)", () => {
        gsap.utils.toArray<HTMLElement>(".fp-step").forEach((step, index) => {
          ScrollTrigger.create({
            trigger: step,
            start: "top 55%",
            end: "bottom 55%",
            onToggle: (self) => self.isActive && setActive(index),
          });
        });
        gsap.fromTo(
          ".fp-tour-bar i",
          { scaleY: 0 },
          {
            scaleY: 1,
            ease: "none",
            scrollTrigger: {
              trigger: ".fp-steps",
              start: "top 55%",
              end: "bottom 55%",
              scrub: true,
            },
          },
        );
      });
    },
    { scope: root },
  );

  return (
    <section className="fp-tour" id="how" ref={root}>
      <header className="fp-head">
        <p className="fp-eyebrow">{t.eyebrow}</p>
        <h2 data-split>
          <span className="fp-dim">{t.dim}</span> {t.bright}
        </h2>
      </header>
      <div className="fp-tour-grid">
        <ol className="fp-steps">
          <li className="fp-tour-bar" aria-hidden="true">
            <i />
          </li>
          {t.steps.map((step, index) => (
            <li className="fp-step" key={step.shot} data-on={active === index ? "" : undefined}>
              <span className="fp-step-n">{String(index + 1).padStart(2, "0")}</span>
              <h3>{step.title}</h3>
              <p>{step.body}</p>
              <div className="fp-frame fp-step-shot">
                <Reel
                  src={`/home/${step.shot}`}
                  label={step.alt}
                  labels={labels}
                  className={ZOOM[step.shot]}
                />
              </div>
            </li>
          ))}
        </ol>
        <div className="fp-tour-stage">
          <div className="fp-frame">
            {t.steps.map((step, index) => (
              <div
                className="fp-tour-shot"
                key={step.shot}
                data-on={active === index ? "" : undefined}
              >
                <Reel
                  src={`/home/${step.shot}`}
                  label={step.alt}
                  labels={labels}
                  active={active === index}
                  className={ZOOM[step.shot]}
                />
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
