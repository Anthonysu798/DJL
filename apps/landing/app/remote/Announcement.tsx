"use client";

import { ArrowRight02Icon, Cancel01Icon } from "@hugeicons/core-free-icons";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useState } from "react";
import type { RemoteContent } from "./content";
import { Icon } from "./Hugeicon";

// The bar above the navigation: the newest published release, one tap from its notes.
export function Announcement({
  t,
  text,
  href,
}: {
  t: RemoteContent["announcement"];
  text: string;
  href: string;
}) {
  const [open, setOpen] = useState(true);
  const dismiss = () => {
    setOpen(false);
    // The button is about to go away: the keyboard continues from the navigation below it.
    document.querySelector<HTMLElement>(".rm-brand")?.focus({ preventScroll: true });
  };
  return (
    <aside
      className="rm-bar"
      aria-label={t.label}
      data-closed={open ? undefined : ""}
      inert={!open}
      // The page moved up by the height of the bar, and every scroll effect with it.
      onTransitionEnd={(event) => {
        if (event.target === event.currentTarget) ScrollTrigger.refresh();
      }}
    >
      <div className="rm-bar-in">
        <a href={href}>
          <span className="rm-bar-text">{text}</span>
          <span className="rm-bar-action">
            {t.action}
            <Icon icon={ArrowRight02Icon} size={16} />
          </span>
        </a>
        <button type="button" aria-label={t.close} onClick={dismiss}>
          <Icon icon={Cancel01Icon} size={16} />
        </button>
      </div>
    </aside>
  );
}
