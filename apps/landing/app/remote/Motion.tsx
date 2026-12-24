"use client";

import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";
import { useRef, type ReactNode } from "react";

gsap.registerPlugin(useGSAP, ScrollTrigger, SplitText);

const CIPHER = "0123456789abcdef#%&+=/";

// Every scroll effect of the page that is not tied to a component's own state. Sections stay server
// rendered and fully visible: with reduced motion, or before this runs, nothing is hidden.
export function Motion({ children }: { children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);

  useGSAP(
    (_, contextSafe) => {
      const media = gsap.matchMedia();

      media.add(
        { motion: "(prefers-reduced-motion: no-preference)", wide: "(min-width: 900px)" },
        (context) => {
          const { motion, wide } = context.conditions as { motion: boolean; wide: boolean };
          if (!motion) return;
          let restore = () => {};

          // Hero: the phone lies back in the sky, then stands up and climbs over the headline while
          // the words, the sky and the two phones behind it move at their own speeds. Structure
          // after "Phone Scroll Hero" by Ruixen UI on 21st.dev.
          const hero = gsap.timeline({
            defaults: { ease: "none" },
            scrollTrigger: { trigger: ".rm-hero", start: "top top", end: "bottom 35%", scrub: 0.5 },
          });
          hero
            .fromTo(
              ".rm-hero-phone",
              { rotateX: wide ? 30 : 20, scale: 0.94 },
              { rotateX: 0, scale: 1, yPercent: wide ? -13 : -8, duration: 0.6 },
              0,
            )
            .to(".rm-hero-phone", { yPercent: wide ? -22 : -14, duration: 0.4 }, 0.6)
            .to(".rm-hero-copy", { y: wide ? -70 : -40, autoAlpha: 0, duration: 0.45 }, 0.05)
            .to(".rm-hero .rm-sky", { yPercent: 16, duration: 1 }, 0)
            .fromTo(
              ".rm-hero-side--left",
              { xPercent: 42, yPercent: 24 },
              { xPercent: 0, yPercent: -20, rotate: -9, duration: 1 },
              0,
            )
            .fromTo(
              ".rm-hero-side--right",
              { xPercent: -42, yPercent: 34 },
              { xPercent: 0, yPercent: -34, rotate: 9, duration: 1 },
              0,
            );

          // Headings rise line by line.
          for (const heading of gsap.utils.toArray<HTMLElement>("[data-split]")) {
            SplitText.create(heading, {
              type: "lines",
              mask: "lines",
              autoSplit: true,
              onSplit: (self) =>
                gsap.from(self.lines, {
                  yPercent: 108,
                  duration: 1,
                  stagger: 0.09,
                  ease: "power4.out",
                  scrollTrigger: { trigger: heading, start: "top 88%", once: true },
                }),
            });
          }

          // Gallery: the photographs rush past at different speeds while the lake grows until it
          // fills the screen. After "Zoom Parallax" by Efferd on 21st.dev.
          const zoom = gsap.timeline({
            defaults: { ease: "none", duration: 1 },
            scrollTrigger: {
              trigger: ".rm-gallery",
              start: "top top",
              end: "bottom bottom",
              scrub: 0.4,
            },
          });
          const small = wide ? 0.27 : 0.42;
          zoom
            .fromTo(".rm-shot--0", { scale: small }, { scale: 1 }, 0)
            .fromTo(
              ".rm-shot--0 .rm-shot-frame",
              { borderRadius: 18 / small },
              { borderRadius: 0 },
              0,
            );
          [5, 6, 5, 6, 8, 9].forEach((scale, index) => {
            zoom.fromTo(
              `.rm-shot--${index + 1}`,
              { scale: 1 },
              { scale: wide ? scale : scale * 0.7 },
              0,
            );
          });
          zoom
            .to(".rm-gallery-title", { autoAlpha: 0, y: -40, duration: 0.14 }, 0.26)
            .fromTo(
              ".rm-gallery-end",
              { autoAlpha: 0, y: 50 },
              { autoAlpha: 1, y: 0, duration: 0.16 },
              0.46,
            );

          // Cards lift in, and the app pieces inside them drift against the card.
          ScrollTrigger.batch(".rm-card", {
            start: "top 88%",
            once: true,
            onEnter: (cards) =>
              gsap.from(cards, {
                y: 56,
                autoAlpha: 0,
                duration: 0.9,
                stagger: 0.09,
                ease: "power3.out",
              }),
          });
          for (const piece of gsap.utils.toArray<HTMLElement>(".rm-card-shot img")) {
            gsap.fromTo(
              piece,
              { yPercent: 9 },
              {
                yPercent: -5,
                ease: "none",
                scrollTrigger: {
                  trigger: piece.closest(".rm-card"),
                  start: "top bottom",
                  end: "bottom top",
                  scrub: true,
                },
              },
            );
          }

          // Privacy: the message crosses from phone to computer and is unreadable on the way.
          const track = root.current?.querySelector<HTMLElement>(".rm-wire");
          const packet = root.current?.querySelector<HTMLElement>(".rm-packet");
          const words = packet?.querySelector<HTMLElement>("span");
          if (track && packet && words) {
            const plain = words.dataset.plain ?? "";
            let shown = -1;
            restore = () => {
              words.textContent = plain;
              packet.removeAttribute("data-locked");
            };
            gsap.fromTo(
              packet,
              { x: 0 },
              {
                x: () => track.offsetWidth - packet.offsetWidth,
                ease: "none",
                scrollTrigger: {
                  trigger: ".rm-route",
                  start: "top 78%",
                  end: "bottom 38%",
                  scrub: 0.5,
                  invalidateOnRefresh: true,
                },
                onUpdate() {
                  const progress = this.progress();
                  const locked = progress > 0.16 && progress < 0.84;
                  packet.toggleAttribute("data-locked", locked);
                  const tick = Math.floor(progress * 60);
                  if (tick === shown) return;
                  shown = tick;
                  words.textContent = locked
                    ? Array.from(
                        { length: Math.max(16, plain.length) },
                        (_, index) => CIPHER[(index * 7 + tick * 5) % CIPHER.length],
                      ).join("")
                    : plain;
                },
              },
            );
            gsap.fromTo(
              ".rm-wire-fill",
              { scaleX: 0 },
              {
                scaleX: 1,
                ease: "none",
                scrollTrigger: {
                  trigger: ".rm-route",
                  start: "top 78%",
                  end: "bottom 38%",
                  scrub: 0.5,
                },
              },
            );
          }

          // Setup: the line draws itself from step to step.
          gsap.fromTo(
            ".rm-setup-fill",
            { scaleX: wide ? 0 : 1, scaleY: wide ? 1 : 0 },
            {
              scaleX: 1,
              scaleY: 1,
              ease: "none",
              scrollTrigger: {
                trigger: ".rm-setup-list",
                start: "top 75%",
                end: "bottom 55%",
                scrub: 0.5,
              },
            },
          );

          // Night falls and the phone comes up from below.
          const dusk = gsap.timeline({
            defaults: { ease: "none" },
            scrollTrigger: {
              trigger: ".rm-cta",
              start: "top bottom",
              end: "bottom bottom",
              scrub: 0.5,
            },
          });
          dusk
            .fromTo(".rm-cta .rm-sky", { yPercent: -14 }, { yPercent: 0 }, 0)
            .fromTo(
              ".rm-cta-phone",
              { yPercent: 46, rotateX: -18 },
              { yPercent: 0, rotateX: 0 },
              0,
            );

          // The wordmark stands up letter by letter. After "Wordmark Reveal Footer" by dhxwhy on
          // 21st.dev, tied to the scroll here.
          gsap.from(".rm-wordmark span", {
            yPercent: 105,
            stagger: 0.08,
            ease: "power2.out",
            scrollTrigger: {
              trigger: ".rm-footer",
              start: "top 80%",
              end: "bottom bottom",
              scrub: 0.6,
            },
          });

          return () => restore();
        },
      );

      // A soft light follows the pointer across a card. After "Bento Grid" by kara ui on 21st.dev.
      const bento = root.current?.querySelector<HTMLElement>(".rm-bento");
      const follow = contextSafe?.((event: PointerEvent) => {
        const card = (event.target as Element).closest<HTMLElement>(".rm-card");
        if (!card) return;
        const box = card.getBoundingClientRect();
        card.style.setProperty("--mx", `${event.clientX - box.left}px`);
        card.style.setProperty("--my", `${event.clientY - box.top}px`);
      }) as ((event: PointerEvent) => void) | undefined;
      if (follow) bento?.addEventListener("pointermove", follow);

      // Fonts change line heights, and every trigger below them.
      let live = true;
      document.fonts?.ready.then(() => live && ScrollTrigger.refresh());
      return () => {
        live = false;
        if (follow) bento?.removeEventListener("pointermove", follow);
      };
    },
    { scope: root },
  );

  return (
    <div className="rm-page" ref={root}>
      {children}
    </div>
  );
}
