// FILE: computerSurface.tsx
// Purpose: Entry of the desktop app's computer-use overlay and floating preview windows. A small
//          page of its own: it gets the agent's activity from its preload and renders one of the
//          two surfaces, nothing of the app itself.

import type { AgentComputerRect, AgentComputerSurfaceBridge } from "@djl/contracts";
import { useEffect, useState } from "react";
import ReactDOM from "react-dom/client";

import "./index.css";

import {
  EMPTY_AGENT_COMPUTER_VIEW,
  reduceAgentComputer,
  type AgentComputerView,
} from "./components/agentComputer/agentComputerActivity";
import { AgentComputerOverlay } from "./components/agentComputer/AgentComputerOverlay";
import { AgentComputerPreview } from "./components/agentComputer/AgentComputerPreview";
import { initializeRendererI18n } from "./i18n";

declare global {
  interface Window {
    djlComputerSurface?: AgentComputerSurfaceBridge;
  }
}

const surface = new URLSearchParams(window.location.search).get("surface");
const bridge = window.djlComputerSurface;

function useMedia(query: string): boolean {
  const [matches, setMatches] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const media = window.matchMedia(query);
    const change = () => setMatches(media.matches);
    media.addEventListener("change", change);
    return () => media.removeEventListener("change", change);
  }, [query]);
  return matches;
}

function Surface({ bridge }: { readonly bridge: AgentComputerSurfaceBridge }) {
  const [view, setView] = useState<AgentComputerView>(EMPTY_AGENT_COMPUTER_VIEW);
  const [display, setDisplay] = useState<AgentComputerRect | null>(null);
  const [preview, setPreview] = useState<{
    appIcon: string | null;
    thumbnail: { dataUrl: string; width: number; height: number } | null;
    screenAccess: boolean;
  }>({ appIcon: null, thumbnail: null, screenAccess: false });
  const [stopping, setStopping] = useState(false);
  const reducedMotion = useMedia("(prefers-reduced-motion: reduce)");
  const dark = useMedia("(prefers-color-scheme: dark)");
  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
  }, [dark]);
  useEffect(() => {
    const unsubscribe = bridge.onMessage((message) => {
      if (message.kind === "display") setDisplay(message.bounds);
      else if (message.kind === "preview") setPreview(message);
      else {
        if (message.event.type === "batch-start") setStopping(false);
        setView((current) => reduceAgentComputer(current, message.event, Date.now()));
      }
    });
    bridge.ready();
    return unsubscribe;
  }, [bridge]);

  if (surface === "overlay")
    return display ? (
      <AgentComputerOverlay view={view} display={display} reducedMotion={reducedMotion} />
    ) : null;
  return (
    <AgentComputerPreview
      view={view}
      appIcon={preview.appIcon}
      thumbnail={preview.thumbnail}
      screenAccess={preview.screenAccess}
      stopping={stopping}
      onStop={(threadId) => {
        setStopping(true);
        bridge.stop(threadId);
      }}
      onTurnOnPreview={() => bridge.openScreenRecordingSettings()}
    />
  );
}

if (bridge) {
  document.documentElement.dataset.surface = surface ?? "";
  void initializeRendererI18n().then(() => {
    ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
      <Surface bridge={bridge} />,
    );
  });
}
