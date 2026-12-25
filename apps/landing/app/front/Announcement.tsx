"use client";

import { ArrowRight02Icon, Cancel01Icon } from "@hugeicons/core-free-icons";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useEffect, useState } from "react";
import { Icon } from "../remote/Hugeicon";

const DISMISSED = "djl-news-dismissed";

// The bar above the navigation: the newest published release, one tap from its notes. After
// "Banner" by Dub on 21st.dev.
export function Announcement({
  label,
  text,
  action,
  close,
  href,
}: {
  label: string;
  text: string;
  action: string;
  close: string;
  href: string;
}) {
  const [open, setOpen] = useState(true);
  // Dismissed news stays dismissed for the visit; a new release shows the bar again.
  useEffect(() => {
    if (sessionStorage.getItem(DISMISSED) === text) setOpen(false);
  }, [text]);
  const dismiss = () => {
    setOpen(false);
    sessionStorage.setItem(DISMISSED, text);
    // The button is about to go away: the keyboard continues from the navigation below it.
    document.querySelector<HTMLElement>(".fp-brand")?.focus({ preventScroll: true });
  };
  return (
    <aside
      className="fp-bar"
      aria-label={label}
      data-closed={open ? undefined : ""}
      inert={!open}
      // The page moved up by the height of the bar, and every scroll effect with it.
      onTransitionEnd={(event) => {
        if (event.target === event.currentTarget) ScrollTrigger.refresh();
      }}
    >
      <div className="fp-bar-in">
        <a href={href}>
          <span className="fp-bar-dot" aria-hidden="true" />
          <span className="fp-bar-text">{text}</span>
          <span className="fp-bar-action">
            {action}
            <Icon icon={ArrowRight02Icon} size={16} />
          </span>
        </a>
        <button type="button" aria-label={close} onClick={dismiss}>
          <Icon icon={Cancel01Icon} size={16} />
        </button>
      </div>
    </aside>
  );
}
