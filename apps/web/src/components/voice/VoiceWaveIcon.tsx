// FILE: VoiceWaveIcon.tsx
// Purpose: The voice call mark: five upright bars, still or moving while a call is live.

import { cn } from "~/lib/utils";

const BARS = [
  { x: 3, height: 6 },
  { x: 7.5, height: 12 },
  { x: 12, height: 18 },
  { x: 16.5, height: 12 },
  { x: 21, height: 6 },
];

export function VoiceWaveIcon(props: { readonly live?: boolean; readonly className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className={cn("size-4", props.live && "voice-wave--live", props.className)}
    >
      {BARS.map((bar, index) => (
        <line
          key={bar.x}
          className="voice-wave-bar"
          style={props.live ? { animationDelay: `${index * 120}ms` } : undefined}
          x1={bar.x}
          x2={bar.x}
          y1={12 - bar.height / 2}
          y2={12 + bar.height / 2}
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
      ))}
    </svg>
  );
}
