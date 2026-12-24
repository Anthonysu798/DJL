"use client";

import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useCallback, useRef, useState } from "react";
import type { Locale } from "../content";
import { Clip, ClipToggle, useStopped } from "./Clip";
import type { RemoteContent } from "./content";
import { Phone } from "./Phone";

gsap.registerPlugin(useGSAP, ScrollTrigger);

// The page takes the colour the app itself gives each state: orange waits on you, blue works,
// green is ready to check. Buddies bring their own yellow.
const TINTS = ["#fff1e7", "#e9f0ff", "#e8f7ee", "#fff7dc"];

// One phone stays put while the reader scrolls through four jobs, and its screen changes with them.
// After "Scroll 01" by Felipe Menezes on 21st.dev, driven by ScrollTrigger.
export function Tour({
  t,
  controls,
  locale,
}: {
  t: RemoteContent["tour"];
  controls: RemoteContent["controls"];
  locale: Locale;
}) {
  const root = useRef<HTMLElement>(null);
  const [active, setActive] = useState(0);
  const [stopped, setStopped] = useStopped();
  const onBlocked = useCallback(() => setStopped(true), [setStopped]);

  useGSAP(
    () => {
      const steps = gsap.utils.toArray<HTMLElement>(".rm-step");
      const media = gsap.matchMedia();
      // On a wide screen a step is current while its words cross the middle. On a phone its card
      // waits at the bottom edge, so the step takes over as soon as it arrives.
      media.add({ wide: "(min-width: 900px)", any: "all" }, (context) => {
        const line = context.conditions?.wide ? "55%" : "82%";
        steps.forEach((step, index) => {
          ScrollTrigger.create({
            trigger: step,
            start: `top ${line}`,
            end: `bottom ${line}`,
            onToggle: (self) => self.isActive && setActive(index),
          });
        });
      });
      media.add("(prefers-reduced-motion: no-preference)", () => {
        gsap.to(".rm-tour-fill", {
          scaleY: 1,
          ease: "none",
          scrollTrigger: { trigger: ".rm-steps", start: "top 55%", end: "bottom 55%", scrub: 0.4 },
        });
        // The phone turns to face each new step.
        const turn = gsap.timeline({
          defaults: { ease: "sine.inOut" },
          scrollTrigger: {
            trigger: ".rm-steps",
            start: "top bottom",
            end: "bottom bottom",
            scrub: 0.8,
          },
        });
        turn
          .fromTo(
            ".rm-tour-phone",
            { rotateY: -24, rotateX: 10, y: 90 },
            { rotateY: 10, rotateX: 3, y: 0 },
          )
          .to(".rm-tour-phone", { rotateY: -10 })
          .to(".rm-tour-phone", { rotateY: 9 })
          .to(".rm-tour-phone", { rotateY: 0, rotateX: 0 });
      });
      media.add("(prefers-reduced-motion: no-preference) and (max-width: 899px)", () => {
        // A finished card leaves before it can cover the phone.
        for (const step of steps.slice(0, -1)) {
          gsap.to(step.firstElementChild, {
            autoAlpha: 0,
            ease: "none",
            scrollTrigger: {
              trigger: step,
              start: "bottom bottom",
              end: "bottom 91%",
              scrub: true,
            },
          });
        }
      });
    },
    { scope: root },
  );

  return (
    <section id="tour" className="rm-tour" ref={root} style={{ backgroundColor: TINTS[active] }}>
      <div className="rm-wrap rm-tour-head">
        <h2 data-split>{t.title}</h2>
        <p>{t.body}</p>
      </div>
      <div className="rm-wrap rm-tour-grid">
        <div className="rm-tour-stage">
          <div className="rm-tour-turn">
            <Phone
              className="rm-tour-phone"
              beside={
                <ClipToggle
                  stopped={stopped}
                  labels={controls}
                  onToggle={() => setStopped((value) => !value)}
                />
              }
            >
              {t.steps.map((step, index) => (
                <div
                  key={step.clip}
                  className="rm-tour-clip"
                  data-active={active === index ? "" : undefined}
                  aria-hidden={active === index ? undefined : true}
                >
                  <Clip
                    src={`/remote/clips/${locale}-${step.clip}`}
                    label={step.alt}
                    stopped={stopped}
                    onBlocked={onBlocked}
                    active={active === index}
                  />
                </div>
              ))}
            </Phone>
          </div>
        </div>
        <div className="rm-steps">
          <span className="rm-tour-rail" aria-hidden="true">
            <span className="rm-tour-fill" />
          </span>
          {t.steps.map((step, index) => (
            <article
              key={step.clip}
              className="rm-step"
              data-active={active === index ? "" : undefined}
            >
              <div>
                <p className={`rm-tag rm-tag--${index}`}>{step.tag}</p>
                <h3>{step.title}</h3>
                <p>{step.body}</p>
              </div>
            </article>
          ))}
        </div>
      </div>
      <p className="rm-caption">{t.caption}</p>
    </section>
  );
}
