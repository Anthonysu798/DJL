import "../../../index.css";

import type { DesktopMachinesState } from "@djl/contracts";
import { createInstance } from "i18next";
import { I18nextProvider, initReactI18next } from "react-i18next";
import { afterEach, describe, expect, it, vi } from "vitest";
import { page } from "vitest/browser";
import { cleanup, render } from "vitest-browser-react";

import englishCatalog from "../../../i18n/locales/en.json";
import { MachineAccountsNote } from "./MachineAccountsNote";

const remoteState: DesktopMachinesState = {
  activeId: "vps",
  machines: [
    {
      id: "vps",
      name: "hk-vps",
      kind: "ssh",
      serverId: "srv-hk",
      endpoint: null,
      version: "0.8.0",
      status: "connected",
      message: null,
    },
  ],
};

async function mount(state: DesktopMachinesState) {
  vi.stubGlobal("desktopBridge", {
    machines: { getState: vi.fn(async () => state), onState: vi.fn(() => () => {}) },
  });
  const i18n = createInstance();
  await i18n.use(initReactI18next).init({
    defaultNS: "common",
    fallbackLng: "en",
    lng: "en",
    interpolation: { escapeValue: false },
    resources: { en: englishCatalog },
  });
  return render(
    <I18nextProvider i18n={i18n}>
      <MachineAccountsNote />
    </I18nextProvider>,
  );
}

afterEach(async () => {
  await cleanup();
  vi.unstubAllGlobals();
});

describe("MachineAccountsNote", () => {
  it("names the remote machine the accounts live on", async () => {
    await mount(remoteState);
    await expect.element(page.getByText("Accounts on hk-vps")).toBeVisible();
  });

  it("stays hidden on this computer", async () => {
    const screen = await mount({ ...remoteState, activeId: "local" });
    // Give the bridge state a moment to arrive before asserting absence.
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(screen.container.querySelector('[data-testid="machine-accounts-note"]')).toBeNull();
  });
});
