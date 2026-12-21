// FILE: ClaudeCallTerminal.tsx
// Purpose: Claude Code's own screen during a call with Claude, live, for what only it can answer
// (a permission, a choice). What you type here goes straight to Claude Code.

import "@xterm/xterm/css/xterm.css";

import { Terminal } from "@xterm/xterm";
import { useEffect, useRef } from "react";

import { controlClaudeCall, onClaudeCallOutput } from "~/voice/claudeCall";

// The size Claude Code runs at on the server, so its screen lays out the same here.
const COLS = 120;
const ROWS = 40;

export function ClaudeCallTerminal(props: { readonly threadId: string }) {
  const host = useRef<HTMLDivElement>(null);
  const { threadId } = props;
  useEffect(() => {
    if (!host.current) return;
    const terminal = new Terminal({
      cols: COLS,
      rows: ROWS,
      fontSize: 11,
      cursorBlink: true,
      convertEol: false,
      theme: { background: "#0b0b0c" },
    });
    terminal.open(host.current);
    const stopOutput = onClaudeCallOutput((data) => terminal.write(data));
    const input = terminal.onData((data) => {
      // Not Esc alone (it would stop Claude's work while closing this view), and not this
      // terminal's own answers to Claude Code's queries (focus changes, device attributes).
      if (
        data === "\x1b" ||
        data === "\x1b[I" ||
        data === "\x1b[O" ||
        (data.startsWith("\x1b[?") && data.endsWith("c"))
      )
        return;
      controlClaudeCall(threadId, "keys", data);
    });
    terminal.focus();
    return () => {
      stopOutput();
      input.dispose();
      terminal.dispose();
    };
  }, [threadId]);
  return <div ref={host} className="overflow-auto rounded-md bg-[#0b0b0c] p-2" />;
}
