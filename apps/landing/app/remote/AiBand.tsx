"use client";

import { PauseIcon, PlayIcon } from "@hugeicons/core-free-icons";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useRef, useState } from "react";
import { AI_MARKS, type AiMark } from "./aiMarks";
import type { RemoteContent } from "./content";
import { Icon } from "./Hugeicon";

gsap.registerPlugin(useGSAP, ScrollTrigger);

function Mark({ mark }: { mark: AiMark }) {
  return (
    <li>
      <svg
        viewBox="0 0 24 24"
        fill="currentColor"
        fillRule="evenodd"
        aria-hidden="true"
        style={{ color: mark.color }}
      >
        {mark.paths.map((path) => (
          <path key={path} d={path} />
        ))}
      </svg>
      {mark.name}
    </li>
  );
}

const ROWS = [AI_MARKS.slice(0, 7), AI_MARKS.slice(7)];

// Two rows of AI products running in opposite directions. Scrolling pushes them faster, and they
// settle again. After "Cinematic Logo Cloud" by Nexus UI on 21st.dev, moved by GSAP.
export function AiBand({ t }: { t: RemoteContent["ai"] }) {
  const root = useRef<HTMLElement>(null);
  const loops = useRef<gsap.core.Tween[]>([]);
  const [paused, setPaused] = useState(false);
  const pausedNow = useRef(false);

  useGSAP(
    () => {
      const media = gsap.matchMedia();
      media.add("(prefers-reduced-motion: no-preference)", () => {
        const rows = gsap.utils.toArray<HTMLElement>(".rm-marquee-track");
        loops.current = rows.map((row, index) =>
          gsap.fromTo(
            row,
            { xPercent: index % 2 ? -50 : 0 },
            { xPercent: index % 2 ? 0 : -50, duration: 38, ease: "none", repeat: -1, paused: true },
          ),
        );
        ScrollTrigger.create({
          trigger: root.current,
          start: "top bottom",
          end: "bottom top",
          onToggle: (self) => {
            for (const loop of loops.current) loop.paused(!self.isActive || pausedNow.current);
          },
          onUpdate: (self) => {
            if (pausedNow.current) return;
            const push = gsap.utils.clamp(1, 6, 1 + Math.abs(self.getVelocity()) / 500);
            gsap.to(loops.current, { timeScale: push, duration: 0.2, overwrite: true });
            gsap.to(loops.current, { timeScale: 1, duration: 1.4, delay: 0.2, ease: "power2.out" });
          },
        });
        gsap.from(".rm-marquee", {
          autoAlpha: 0,
          filter: "blur(12px)",
          y: 24,
          duration: 1.1,
          stagger: 0.14,
          ease: "power3.out",
          scrollTrigger: { trigger: root.current, start: "top 82%", once: true },
        });
      });
    },
    { scope: root },
  );

  const togglePaused = () => {
    pausedNow.current = !paused;
    for (const loop of loops.current) loop.paused(!paused);
    setPaused(!paused);
  };

  return (
    <section className="rm-ai" ref={root}>
      <div className="rm-wrap rm-ai-head">
        <h2 data-split>{t.title}</h2>
        <p>{t.body}</p>
      </div>
      <div className="rm-marquees">
        {ROWS.map((row, index) => (
          <div className="rm-marquee" key={index}>
            <div className="rm-marquee-track">
              {[0, 1, 2, 3].map((copy) => (
                <ul key={copy} aria-hidden={copy > 0 || undefined}>
                  {row.map((mark) => (
                    <Mark key={mark.name} mark={mark} />
                  ))}
                </ul>
              ))}
            </div>
          </div>
        ))}
      </div>
      <div className="rm-wrap rm-ai-foot">
        <p>{t.note}</p>
        <button type="button" onClick={togglePaused} aria-label={paused ? t.play : t.pause}>
          <Icon icon={paused ? PlayIcon : PauseIcon} size={16} />
        </button>
      </div>
    </section>
  );
}
