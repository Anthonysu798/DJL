import type { BotCreateInput } from "@djl/contracts";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { page } from "vitest/browser";
import { cleanup, render } from "vitest-browser-react";

import { BotProfileForm } from "./BotProfileForm";
import "../../index.css";

const api = vi.hoisted(() => ({
  provider: {
    listSkillsCatalog: vi.fn(async () => ({
      skills: [
        {
          name: "djl-research",
          description: "Research with sources",
          path: "/skills/djl-research/SKILL.md",
          enabled: true,
        },
        {
          name: "docx",
          description: "Word documents",
          path: "/skills/docx/SKILL.md",
          enabled: true,
        },
      ],
    })),
  },
}));
vi.mock("~/nativeApi", async (importOriginal) => ({
  ...(await importOriginal<typeof import("~/nativeApi")>()),
  ensureNativeApi: () => api,
  readNativeApi: () => api,
}));
vi.mock("~/routes/-automations.shared", () => ({
  AutomationModelPicker: (props: { value: { model: string } }) => (
    <span data-testid="model-picker">{props.value.model}</span>
  ),
}));

const draft: BotCreateInput = {
  name: "Scout",
  description: "Finds facts.",
  avatar: { emoji: "🔭", color: "#2563EB", image: null },
  soul: "## What I do\nResearch.",
  modelSelection: { provider: "claudeAgent", model: "claude-sonnet-5" },
  computerUse: false,
  skills: [],
  starters: [],
};

function Harness(props: { onChange: (next: BotCreateInput) => void; initial?: BotCreateInput }) {
  const [value, setValue] = useState(props.initial ?? draft);
  return (
    <QueryClientProvider client={new QueryClient()}>
      <BotProfileForm
        value={value}
        onChange={(next) => {
          setValue(next);
          props.onChange(next);
        }}
      />
    </QueryClientProvider>
  );
}

afterEach(() => cleanup());

describe("BotProfileForm", () => {
  it("typing a name updates the draft", async () => {
    const onChange = vi.fn();
    await render(<Harness onChange={onChange} />);
    await page.getByRole("textbox", { name: "Name", exact: true }).fill("Scout Pro");
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ name: "Scout Pro" }));
  });

  it('an empty name shows "Add a name"', async () => {
    await render(<Harness onChange={vi.fn()} />);
    await page.getByRole("textbox", { name: "Name", exact: true }).fill("");
    await expect.element(page.getByText("Add a name", { exact: true })).toBeVisible();
  });

  it("a soul over 20,000 characters shows the too-long message", async () => {
    await render(<Harness onChange={vi.fn()} initial={{ ...draft, soul: "a".repeat(20_001) }} />);
    await expect
      .element(page.getByText("The soul is too long. Keep it under 20,000 characters."))
      .toBeVisible();
  });

  it("the computer use switch flips computerUse", async () => {
    const onChange = vi.fn();
    await render(<Harness onChange={onChange} />);
    await page.getByRole("switch", { name: "Computer use" }).click();
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ computerUse: true }));
  });

  it("thinking shows the model's effort levels and writes the provider's key", async () => {
    const onChange = vi.fn();
    await render(<Harness onChange={onChange} />);
    await page.getByRole("radio", { name: "Max", exact: true }).click();
    expect(onChange).toHaveBeenLastCalledWith(
      expect.objectContaining({
        modelSelection: {
          provider: "claudeAgent",
          model: "claude-sonnet-5",
          options: { effort: "max" },
        },
      }),
    );
  });

  it("skills list the catalog and toggling adds a reference", async () => {
    const onChange = vi.fn();
    await render(<Harness onChange={onChange} />);
    await page.getByRole("switch", { name: "djl-research" }).click();
    expect(onChange).toHaveBeenLastCalledWith(
      expect.objectContaining({
        skills: [{ name: "djl-research", path: "/skills/djl-research/SKILL.md" }],
      }),
    );
  });

  it("a starter keeps its spaces while typing", async () => {
    const onChange = vi.fn();
    await render(<Harness onChange={onChange} />);
    await page.getByRole("textbox", { name: "Try asking 1" }).fill("Plan my ");
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ starters: ["Plan my "] }));
    await expect.element(page.getByRole("textbox", { name: "Try asking 2" })).toBeVisible();
  });

  it("skills switches disable at 32", async () => {
    const full = Array.from({ length: 32 }, (_, index) => ({
      name: `skill-${index}`,
      path: `/skills/${index}/SKILL.md`,
    }));
    await render(<Harness onChange={vi.fn()} initial={{ ...draft, skills: full }} />);
    await expect.element(page.getByRole("switch", { name: "docx" })).toBeDisabled();
  });
  it("hides Thinking for a model without thinking levels", async () => {
    await render(
      <Harness
        onChange={vi.fn()}
        initial={{
          ...draft,
          modelSelection: { provider: "kimi", model: "kimi-code/kimi-for-coding" },
        }}
      />,
    );
    await expect.element(page.getByText("Computer use", { exact: true })).toBeVisible();
    expect(page.getByText("Thinking", { exact: true }).elements()).toHaveLength(0);
  });

  it("a selected bundled skill is listed and can be switched off", async () => {
    const onChange = vi.fn();
    await render(
      <Harness
        onChange={onChange}
        initial={{ ...draft, skills: [{ name: "pptx", path: "djl-starter://pptx" }] }}
      />,
    );
    const toggle = page.getByRole("switch", { name: "pptx" });
    await expect.element(toggle).toBeChecked();
    await toggle.click();
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ skills: [] }));
  });
});
