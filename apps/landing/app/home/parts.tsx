import type { ReactNode } from "react";
import { cn } from "../cn";
import { PROVIDER_ICON, type ProviderId } from "./providerIcons";

export type ArtTone = "dusk" | "sage" | "mist" | "clay" | "stone";

// A soft painted ground for product windows: colour fields plus paper grain (see home.css).
export function Art({
  tone,
  className,
  children,
}: {
  tone: ArtTone;
  className?: string;
  children: ReactNode;
}) {
  return <div className={cn("h-art", `h-art--${tone}`, className)}>{children}</div>;
}

// A light macOS window in the DJL app's own colours.
export function Window({
  title,
  className,
  bodyClassName,
  children,
}: {
  title?: string;
  className?: string;
  bodyClassName?: string;
  children: ReactNode;
}) {
  return (
    <div className={cn("h-win", className)}>
      <div className="h-win-bar" aria-hidden="true">
        <span className="h-win-dots">
          <i />
          <i />
          <i />
        </span>
        <span className="h-win-title">{title}</span>
        <span />
      </div>
      <div className={cn("h-win-body", bodyClassName)}>{children}</div>
    </div>
  );
}

const PROVIDER_BY_AGENT: Record<string, ProviderId> = {
  "Claude Code": "claude",
  Codex: "codex",
  Gemini: "gemini",
};

// An agent wears its provider's logo in a small white disc, as in the DJL app.
export function AgentAvatar({ name }: { name: string }) {
  const Icon = PROVIDER_ICON[PROVIDER_BY_AGENT[name] ?? "codex"];
  return (
    <span className="ui-avatar" aria-hidden="true">
      <Icon />
    </span>
  );
}
