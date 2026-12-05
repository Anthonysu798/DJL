import { expect, it, vi } from "vitest";
import { render } from "vitest-browser-react";
import ChatMarkdown from "./ChatMarkdown";

it("preserves the highlighted tokens and wrap choice when text after a fence changes and the turn settles", async () => {
  const fence = "```js\nconst total = 42;\n```\n\n";
  const screen = await render(
    <ChatMarkdown cwd={undefined} text={fence + "Working"} isStreaming />,
  );
  try {
    const tokens = () => screen.container.querySelector(".chat-markdown-shiki pre code span");
    await vi.waitFor(() => expect(tokens()).not.toBeNull(), { timeout: 10000 });
    const original = tokens();
    const wrap = screen.container.querySelector<HTMLButtonElement>(
      ".chat-markdown-codeblock__action",
    )!;
    wrap.click();
    await screen.rerender(
      <ChatMarkdown cwd={undefined} text={fence + "Working on it"} isStreaming />,
    );
    await vi.waitFor(() => expect(screen.container.textContent).toContain("Working on it"));
    expect(tokens()).toBe(original);
    await screen.rerender(<ChatMarkdown cwd={undefined} text={fence + "Finished"} />);
    await vi.waitFor(() => expect(screen.container.textContent).toContain("Finished"));
    expect(tokens()).toBe(original);
    expect(
      screen.container.querySelector(".chat-markdown-codeblock")?.getAttribute("data-wrap"),
    ).toBe("true");
  } finally {
    await screen.unmount();
  }
});

it("keeps a long fence readable and the same height while scroll-time highlighting is deferred", async () => {
  const code = Array.from({ length: 180 }, (_, i) => `const output${i} = ${i} + 1;`).join("\n");
  const screen = await render(
    <div data-chat-scroll-container style={{ height: 400, overflow: "auto" }}>
      <ChatMarkdown cwd={undefined} text={"```js\n" + code + "\n```"} />
    </div>,
  );
  try {
    const body = screen.container.querySelector<HTMLElement>(".chat-markdown-codeblock__body")!;
    expect(body.textContent).toBe(code + "\n");
    const height = body.getBoundingClientRect().height;
    await vi.waitFor(() => expect(body.querySelector(".chat-markdown-shiki")).not.toBeNull(), {
      timeout: 10000,
    });
    expect(body.textContent).toBe(code + "\n");
    expect(Math.abs(body.getBoundingClientRect().height - height)).toBeLessThanOrEqual(1);
  } finally {
    await screen.unmount();
  }
});
