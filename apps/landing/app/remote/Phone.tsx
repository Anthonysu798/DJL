import type { CSSProperties, ReactNode } from "react";

// An iPhone drawn to the real proportions (71.5 mm body, 66.6 mm display, 62 pt corners). The size
// comes from --phone-w, everything else follows it. The Dynamic Island is part of the screen
// recordings, so the frame does not draw one. `beside` sits next to the frame and moves with it.
export function Phone({
  children,
  beside,
  className = "",
  style,
}: {
  children: ReactNode;
  beside?: ReactNode;
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <div className={`rm-phone ${className}`} style={style}>
      <span className="rm-key rm-key--action" />
      <span className="rm-key rm-key--up" />
      <span className="rm-key rm-key--down" />
      <span className="rm-key rm-key--side" />
      <div className="rm-rim">
        <div className="rm-bezel">
          <div className="rm-screen">{children}</div>
        </div>
      </div>
      {beside}
    </div>
  );
}
