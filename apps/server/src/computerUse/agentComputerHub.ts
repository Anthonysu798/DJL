// FILE: agentComputerHub.ts
// Purpose: The one place the agent-desktop engine's activity, status and Stop meet the WebSocket
//          API. The Work MCP server registers the engine; the desktop app subscribes to draw its
//          cursor overlay and floating preview, and Settings reads the status.

import type { AgentComputerEvent, AgentComputerStatus } from "@djl/contracts";

import type { ComputerActivitySink } from "./computerUse.ts";

export interface AgentComputerControls {
  status(): Promise<AgentComputerStatus>;
  /** Stops one chat's computer work, or every chat's; returns the chats it stopped. */
  stop(threadId?: string): string[];
}

interface Subscriber {
  readonly listener: (event: AgentComputerEvent) => void;
  readonly cursor: boolean;
}

export class AgentComputerHub implements ComputerActivitySink {
  private readonly subscribers = new Set<Subscriber>();
  private controls: AgentComputerControls | undefined;

  subscribe(
    listener: (event: AgentComputerEvent) => void,
    options: { readonly cursor: boolean },
  ): () => void {
    const subscriber = { listener, cursor: options.cursor };
    this.subscribers.add(subscriber);
    return () => {
      this.subscribers.delete(subscriber);
    };
  }

  publish(event: AgentComputerEvent): void {
    for (const subscriber of this.subscribers) {
      try {
        subscriber.listener(event);
      } catch {
        // A broken viewer never stops the agent or the other viewers.
      }
    }
  }

  watching(): boolean {
    return this.subscribers.size > 0;
  }

  cursorShown(): boolean {
    for (const subscriber of this.subscribers) if (subscriber.cursor) return true;
    return false;
  }

  register(controls: AgentComputerControls | undefined): void {
    this.controls = controls;
  }

  status(): Promise<AgentComputerStatus> {
    return (
      this.controls?.status() ??
      Promise.resolve({ engine: "legacy", installed: false, running: false, version: null })
    );
  }

  stop(threadId?: string): string[] {
    return this.controls?.stop(threadId) ?? [];
  }
}

/** The server's one hub, like the computer approval gate. */
export const agentComputerHub = new AgentComputerHub();
