import * as FS from "node:fs";
import { describe, expect, it } from "vitest";

describe("font fallback stacks", () => {
  it("keeps CJK fallbacks after optional theme-provided families", () => {
    const css = FS.readFileSync(new URL("./index.css", import.meta.url), "utf8");
    const uiStack = css.match(/--font-ui-family:\s*([\s\S]*?);/)?.[1] ?? "";
    const monoStack = css.match(/--font-mono-family:\s*([\s\S]*?);/)?.[1] ?? "";
    const chatCodeStack = css.match(/--font-chat-code-family:\s*([^;]+);/)?.[1]?.trim() ?? "";

    expect(uiStack.indexOf("--theme-font-ui-family")).toBeLessThan(uiStack.indexOf("PingFang SC"));
    expect(monoStack.indexOf("--theme-font-code-family")).toBeLessThan(
      monoStack.indexOf("Noto Sans Mono CJK SC"),
    );
    expect(uiStack).toMatch(/var\(--theme-font-ui-family,[^)]+\),[\s\S]+PingFang SC/);
    expect(monoStack).toMatch(/var\(--theme-font-code-family,[^)]+\),[\s\S]+Noto Sans Mono CJK SC/);
    expect(chatCodeStack).toBe("var(--font-mono-family)");
  });
});

describe("desktop sidebar outline", () => {
  const css = FS.readFileSync(new URL("./index.css", import.meta.url), "utf8");
  const ruleBody = (selector: string) => {
    const start = css.indexOf(`${selector} {`);
    if (start < 0) return "";
    return css.slice(start, css.indexOf("}", start));
  };

  it("desktop sidebar panel draws a 1px hairline", () => {
    expect(css).toMatch(
      /--djl-sidebar-hairline:\s*color-mix\(in srgb, var\(--foreground\) \d+%, transparent\)/,
    );
    const panel = ruleBody(
      `.djl-desktop-shell
  > [data-slot="sidebar"]
  > [data-slot="sidebar-container"]
  > [data-slot="sidebar-inner"]`,
    );
    expect(panel).toContain("border: 1px solid var(--djl-sidebar-hairline)");
    expect(panel).toContain("border-right-width: 0");
    expect(ruleBody(".djl-desktop-shell .chat-content-card")).toContain(
      "--seam-line: var(--djl-sidebar-hairline)",
    );
  });
});
