"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

export type TocGroup = { label: string; items: readonly { id: string; label: string }[] };

// The page's contents, twice: a sticky column beside the article on wide screens and a sticky row
// of chips above it on narrow ones. Both mark the section being read.
export function DocsToc({
  label,
  groups,
  children,
}: {
  label: string;
  groups: readonly TocGroup[];
  /** Further link groups for the column. */
  children?: ReactNode;
}) {
  const items = groups.flatMap((group) => group.items);
  const [active, setActive] = useState(items[0]?.id);
  const chips = useRef<HTMLElement>(null);

  // The current section is the last one whose top has passed a quarter of the screen height.
  // Checked once per frame while scrolling; state only changes when the section does.
  useEffect(() => {
    const ids = groups.flatMap((group) => group.items.map((item) => item.id));
    let frame = 0;
    const update = () => {
      frame = 0;
      const line = Math.max(160, window.innerHeight * 0.25);
      let current = ids[0];
      for (const id of ids) {
        const el = document.getElementById(id);
        if (el && el.getBoundingClientRect().top <= line) current = id;
      }
      setActive(current);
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
  }, [groups]);

  // The chip of the current section stays in view as the row scrolls sideways.
  useEffect(() => {
    const row = chips.current;
    const chip = row?.querySelector<HTMLElement>('[aria-current="location"]');
    if (!row || !chip) return;
    row.scrollTo({ left: chip.offsetLeft - (row.clientWidth - chip.offsetWidth) / 2 });
  }, [active]);

  return (
    <>
      <nav className="dc-chips" aria-label={label} ref={chips}>
        {items.map((item) => (
          <a
            key={item.id}
            href={`#${item.id}`}
            aria-current={item.id === active ? "location" : undefined}
          >
            {item.label}
          </a>
        ))}
      </nav>
      <aside className="dc-side">
        <nav aria-label={label}>
          {groups.map((group) => (
            <div key={group.label} className="dc-side-group">
              <p>{group.label}</p>
              <ul>
                {group.items.map((item) => (
                  <li key={item.id}>
                    <a
                      href={`#${item.id}`}
                      aria-current={item.id === active ? "location" : undefined}
                    >
                      {item.label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
        {children}
      </aside>
    </>
  );
}
