"use client";

import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";
import { useRef, type ReactNode } from "react";

gsap.registerPlugin(useGSAP, ScrollTrigger, SplitText);

// Every scroll effect of a page that is not tied to a component's own state. Sections are server
// rendered and fully visible: with reduced motion, or before this runs, nothing is hidden.
export function Motion({ children }: { children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      // Late layout changes move every trigger: the web font arriving, an answer opening.
      const refresh = () => ScrollTrigger.refresh();
      const el = root.current;
      void document.fonts.ready.then(refresh);
      el?.addEventListener("toggle", refresh, true);

      const media = gsap.matchMedia();

      media.add(
        { motion: "(prefers-reduced-motion: no-preference)", wide: "(min-width: 960px)" },
        (context) => {
          const { motion, wide } = context.conditions as { motion: boolean; wide: boolean };
          if (!motion) return;

          // Hero: the app window tilts up to face the reader while the copy, the dither field and
          // the three floating cards each move at their own speed.
          if (el?.querySelector(".fp-hero")) {
            gsap
              .timeline({
                defaults: { ease: "none" },
                scrollTrigger: {
                  trigger: ".fp-hero",
                  start: "top top",
                  end: "bottom top",
                  scrub: 0.4,
                },
              })
              .fromTo(
                ".fp-window",
                { rotateX: wide ? 14 : 8, scale: 0.96 },
                { rotateX: 0, scale: 1, duration: 0.45 },
                0,
              )
              .to(".fp-window", { yPercent: -6, duration: 0.55 }, 0.45)
              .to(".fp-hero-copy", { y: wide ? -60 : -30, autoAlpha: 0.2, duration: 0.6 }, 0.1)
              .to(".fp-dither", { yPercent: 14, duration: 1 }, 0);
            for (const card of gsap.utils.toArray<HTMLElement>(".fp-float")) {
              gsap.to(card, {
                y: -Number(card.dataset.depth) * (wide ? 260 : 120),
                ease: "none",
                scrollTrigger: {
                  trigger: ".fp-hero",
                  start: "top top",
                  end: "bottom top",
                  scrub: 0.6,
                },
              });
            }
          }

          // Headings rise line by line.
          for (const heading of gsap.utils.toArray<HTMLElement>("[data-split]")) {
            SplitText.create(heading, {
              type: "lines",
              mask: "lines",
              linesClass: "fp-line",
              autoSplit: true,
              onSplit: (self) =>
                gsap.from(self.lines, {
                  yPercent: 105,
                  duration: 0.9,
                  ease: "power4.out",
                  stagger: 0.09,
                  scrollTrigger: { trigger: heading, start: "top 88%", once: true },
                }),
            });
          }

          // Blocks fade up as they arrive, the ones that arrive together one after another.
          // Opacity only: a hidden block must stay reachable with the Tab key.
          const rising = gsap.utils.toArray<HTMLElement>("[data-rise]");
          if (rising.length) gsap.set(rising, { opacity: 0, y: 28 });
          ScrollTrigger.batch(rising, {
            start: "top 90%",
            once: true,
            onEnter: (batch) =>
              gsap.to(batch, {
                opacity: 1,
                y: 0,
                duration: 0.8,
                ease: "power3.out",
                stagger: 0.08,
                overwrite: true,
              }),
          });

          // Parallax: anything with data-speed drifts against the scroll inside its frame.
          for (const el of gsap.utils.toArray<HTMLElement>("[data-speed]")) {
            const speed = Number(el.dataset.speed);
            gsap.fromTo(
              el,
              { yPercent: -speed },
              {
                yPercent: speed,
                ease: "none",
                scrollTrigger: {
                  trigger: el.closest("[data-speed-box]") ?? el,
                  start: "top bottom",
                  end: "bottom top",
                  scrub: true,
                },
              },
            );
          }

          // Gallery: three columns of photographs slide past each other.
          if (wide) {
            gsap.utils.toArray<HTMLElement>(".fp-gal-col").forEach((column, index) => {
              gsap.fromTo(
                column,
                { y: index === 1 ? -90 : 70 },
                {
                  y: index === 1 ? 90 : -70,
                  ease: "none",
                  scrollTrigger: {
                    trigger: ".fp-gal-grid",
                    start: "top bottom",
                    end: "bottom top",
                    scrub: 0.5,
                  },
                },
              );
            });
          }

          // Closing section: the product tiles gather toward the headline.
          gsap.from(".fp-tile", {
            x: (index) => (index % 2 ? 1 : -1) * (wide ? 140 : 50),
            y: (index) => (index % 3) * 26 - 20,
            autoAlpha: 0,
            rotate: (index) => (index % 2 ? 10 : -10),
            ease: "none",
            stagger: 0.03,
            scrollTrigger: { trigger: ".fp-cta", start: "top 92%", end: "top 30%", scrub: 0.6 },
          });
        },
      );
      return () => el?.removeEventListener("toggle", refresh, true);
    },
    { scope: root },
  );

  return <div ref={root}>{children}</div>;
}
