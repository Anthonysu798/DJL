import { describe, expect, it } from "vitest";

import { parseUserMessageEnvelopes } from "./userMessageEnvelopeParser";

describe("parseUserMessageEnvelopes", () => {
  it("leaves a message with no wrapper alone, including HTML a person pasted", () => {
    expect(parseUserMessageEnvelopes("Fix the build")).toBeNull();
    expect(parseUserMessageEnvelopes('Why is <div class="x">hi</div> blue?')).toBeNull();
  });

  it("shows pasted text as its own part, with the request around it as text", () => {
    const text = [
      '<pasted_content id="c90a">',
      "Edge cases that remain:",
      "- Deleted worktrees",
      '</pasted_content id="c90a">',
      "",
      " solved these edge cases for me as well.",
    ].join("\n");
    expect(parseUserMessageEnvelopes(text)).toEqual([
      { kind: "pasted", text: "Edge cases that remain:\n- Deleted worktrees" },
      { kind: "text", text: " solved these edge cases for me as well." },
    ]);
  });

  it("joins a shell command with what it printed", () => {
    expect(
      parseUserMessageEnvelopes(
        "<bash-input>git status</bash-input><bash-stdout>On branch main\nclean</bash-stdout><bash-stderr></bash-stderr>",
      ),
    ).toEqual([
      { kind: "shell", command: "git status", output: "On branch main\nclean", error: "" },
    ]);
  });

  it("labels a teammate's message and drops framing tags inside notes", () => {
    expect(
      parseUserMessageEnvelopes(
        '<teammate-message teammate_id="researcher" color="blue" summary="done">Found 3 bugs</teammate-message>\n<realtime_delegation>Open <transcript_delta>the settings</transcript_delta></realtime_delegation>',
      ),
    ).toEqual([
      { kind: "note", note: "teammate", text: "Found 3 bugs", label: "researcher", color: "blue" },
      { kind: "note", note: "voice", text: "Open the settings", label: null, color: null },
    ]);
  });

  it("keeps a picked element's markup, which is what was picked", () => {
    const [segment] = parseUserMessageEnvelopes(
      "<launch-selected-element><element><button>Save</button></element></launch-selected-element>",
    )!;
    expect(segment).toMatchObject({ kind: "note", note: "element" });
    expect(segment && "text" in segment ? segment.text : "").toContain("<button>Save</button>");
  });

  it("shows a shell run's output as printed, not HTML-escaped", () => {
    expect(
      parseUserMessageEnvelopes(
        "<bash-input>git pull</bash-input><bash-stdout> * branch main -&gt; FETCH_HEAD &amp; done</bash-stdout>",
      ),
    ).toEqual([
      {
        kind: "shell",
        command: "git pull",
        output: " * branch main -> FETCH_HEAD & done",
        error: "",
      },
    ]);
  });
});
