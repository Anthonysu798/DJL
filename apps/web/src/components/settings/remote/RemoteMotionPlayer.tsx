import { useEffect, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { DJL_LOGO_DOT_ROWS } from "./djlLogoDots";
import { RemoteDevices } from "./RemoteDevices";

// The scene is drawn once. CSS moves and fades whole layers (transform and opacity only), so the
// loop runs on the compositor and never changes the DOM. The Remotion player it replaces
// re-rendered about 800 SVG circles 30 times a second and kept half a CPU core busy.
const LOGO_DOTS = DJL_LOGO_DOT_ROWS.flatMap((row, y) =>
  [...row].flatMap((value, x) =>
    value === " " ? [] : [{ x: (x - 20.5) * 6, y: (y - 16.5) * 6, tone: Number(value) }],
  ),
);

function SceneLayer({ name, children }: { name: string; children: ReactNode }) {
  return (
    <div className={`remote-scene-layer remote-scene-${name}`}>
      <svg viewBox="0 0 840 350" width="100%" height="100%" aria-hidden="true">
        {children}
      </svg>
    </div>
  );
}

function RemoteSceneLayers() {
  return (
    <>
      <SceneLayer name="devices">
        <RemoteDevices reply={0} />
        <path d="M260 170H295M365 170H405" stroke="#737d8d" strokeWidth="1" strokeDasharray="1 5" />
        <text x="330" y="215" textAnchor="middle" fill="#8e96a3" fontSize="9" letterSpacing="3">
          DJL
        </text>
      </SceneLayer>
      <SceneLayer name="reply">
        <RemoteDevices />
      </SceneLayer>
      <SceneLayer name="logo">
        <g transform="translate(420 170)">
          {LOGO_DOTS.map((dot) => (
            <circle
              key={`${dot.x}:${dot.y}`}
              cx={dot.x}
              cy={dot.y}
              r={1.55 + dot.tone * 0.085}
              fill="#edf0f5"
              opacity={0.45 + dot.tone * 0.06}
            />
          ))}
        </g>
      </SceneLayer>
      {[0, 1, 2].map((i) => (
        <div
          key={i}
          className="remote-scene-layer remote-scene-pulse"
          style={{ animationDelay: `${i * 0.5}s` }}
        >
          <span />
        </div>
      ))}
    </>
  );
}

export default function RemoteMotionPlayer({ visible }: { visible: boolean }) {
  const { t } = useTranslation("settings");
  const [userPaused, setUserPaused] = useState(false);
  const [documentHidden, setDocumentHidden] = useState(() => document.hidden);
  useEffect(() => {
    const sync = () => setDocumentHidden(document.hidden);
    document.addEventListener("visibilitychange", sync);
    return () => document.removeEventListener("visibilitychange", sync);
  }, []);
  const playing = visible && !documentHidden && !userPaused;
  return (
    <>
      <div
        className="remote-scene"
        data-testid="remote-scene"
        data-paused={playing ? undefined : ""}
        aria-hidden="true"
      >
        <RemoteSceneLayers />
      </div>
      <button
        type="button"
        className="remote-motion-control"
        aria-label={t(playing ? "remote.design.pause" : "remote.design.play")}
        onClick={() => setUserPaused(playing)}
      >
        <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
          {playing ? (
            <path d="M7 5v10M13 5v10" stroke="currentColor" strokeWidth="2" />
          ) : (
            <path d="m7 5 8 5-8 5Z" fill="currentColor" />
          )}
        </svg>
      </button>
    </>
  );
}
