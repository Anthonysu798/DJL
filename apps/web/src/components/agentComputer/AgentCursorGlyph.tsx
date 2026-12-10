// FILE: AgentCursorGlyph.tsx
// Purpose: DJL's agent cursor: a solid navigation arrow with rounded corners, pointing up and
//          left. The same outline ships as the `djl-agent-cursor` Central icon for chrome; this
//          is the on-screen version, with a white rim and a soft shadow so it reads on any
//          background.

/** The arrow's outline in a 24-unit box; its tip is at (4.6, 4.2). */
export const AGENT_CURSOR_PATH = "M4.6 4.2L20.4 9.4L14.5 11.3Q13.3 11.7 12.9 12.9L10 20.2Z";
export const AGENT_CURSOR_TIP = { x: 4.6, y: 4.2 } as const;
/** The Central icon name of the same arrow, for icons in DJL's own UI. */
export const AGENT_CURSOR_ICON_NAME = "djl-agent-cursor";

export function AgentCursorGlyph({ size = 28 }: { readonly size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      aria-hidden="true"
      style={{ filter: "drop-shadow(0 1.5px 2.5px rgb(0 0 0 / 0.35))", overflow: "visible" }}
    >
      <path
        d={AGENT_CURSOR_PATH}
        fill="none"
        stroke="#ffffff"
        strokeWidth={4.2}
        strokeLinejoin="round"
      />
      <path
        d={AGENT_CURSOR_PATH}
        fill="#111114"
        stroke="#111114"
        strokeWidth={2.4}
        strokeLinejoin="round"
      />
    </svg>
  );
}
