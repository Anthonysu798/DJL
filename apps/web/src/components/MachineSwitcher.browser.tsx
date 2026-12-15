import "../index.css";

import type { DesktopMachinesState } from "@djl/contracts";
import { createInstance } from "i18next";
import { I18nextProvider, initReactI18next } from "react-i18next";
import { afterEach, describe, expect, it, vi } from "vitest";
import { page } from "vitest/browser";
import { cleanup, render } from "vitest-browser-react";

import englishCatalog from "../i18n/locales/en.json";
import { MachineSwitcher } from "./MachineSwitcher";

const navigate = vi.hoisted(() => vi.fn());
vi.mock("@tanstack/react-router", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@tanstack/react-router")>()),
  useNavigate: () => navigate,
}));

const STATE: DesktopMachinesState = {
  activeId: "local",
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
    {
      id: "mini",
      name: "mac-mini",
      kind: "link",
      serverId: null,
      endpoint: "http://100.64.1.9:3773",
      version: "0.8.0",
      status: "offline",
      message: null,
    },
  ],
};

function makeBridge(state: DesktopMachinesState = STATE) {
  return {
    getState: vi.fn(async () => state),
    listSshServers: vi.fn(async () => []),
    addSsh: vi.fn(),
    addLink: vi.fn(),
    rename: vi.fn(),
    remove: vi.fn(),
    switchTo: vi.fn(async (id: string) => ({ ...state, activeId: id })),
    connect: vi.fn(async () => state),
    update: vi.fn(),
    restart: vi.fn(),
    stop: vi.fn(),
    logs: vi.fn(),
    onState: vi.fn(() => () => {}),
  };
}

async function mount(bridge: ReturnType<typeof makeBridge> | null) {
  if (bridge) vi.stubGlobal("desktopBridge", { machines: bridge });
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
      <MachineSwitcher placement="header" />
      <MachineSwitcher placement="banner" />
    </I18nextProvider>,
  );
}

afterEach(async () => {
  await cleanup();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe("MachineSwitcher", () => {
  it("renders nothing without the desktop machines bridge", async () => {
    const screen = await mount(null);
    expect(screen.container.querySelector(".machine-switcher-trigger")).toBeNull();
  });

  it("shows this computer, lists saved machines with their status and switches", async () => {
    const bridge = makeBridge();
    await mount(bridge);
    const trigger = page.getByRole("button", { name: /^Machine: This (Mac|computer)$/ });
    await expect.element(trigger).toBeVisible();
    await trigger.click();

    await expect.element(page.getByRole("menuitem", { name: /hk-vps/ })).toBeVisible();
    await expect.element(page.getByRole("menuitem", { name: /mac-mini/ })).toBeVisible();
    await expect.element(page.getByText("Connected", { exact: true }).first()).toBeVisible();
    await expect.element(page.getByText("Offline", { exact: true }).first()).toBeVisible();

    await page.getByRole("menuitem", { name: /hk-vps/ }).click();
    expect(bridge.switchTo).toHaveBeenCalledExactlyOnceWith("vps");
    // The window reloads after a switch, so the trigger keeps a pending label until then.
    await expect.element(page.getByText("Switching to hk-vps…")).toBeVisible();
  });

  it("connects an offline machine without switching to it", async () => {
    const bridge = makeBridge();
    await mount(bridge);
    await page.getByRole("button", { name: /^Machine:/ }).click();
    await page.getByRole("button", { name: "Connect" }).click();
    expect(bridge.connect).toHaveBeenCalledExactlyOnceWith("mini");
    expect(bridge.switchTo).not.toHaveBeenCalled();
  });

  it("shows the remote machine when it is active", async () => {
    await mount(makeBridge({ ...STATE, activeId: "vps" }));
    const banner = page.getByRole("button", { name: "Machine: hk-vps" });
    await expect.element(banner).toBeVisible();
    // On a remote machine only the full-width row shows, naming the machine and its status.
    expect(banner.element().getAttribute("data-placement")).toBe("banner");
    await expect.element(banner.getByText("hk-vps")).toBeVisible();
    await expect.element(banner.getByText("Connected")).toBeVisible();
    expect(document.querySelectorAll(".machine-switcher-trigger")).toHaveLength(1);
  });

  it("opens Settings › Machines with the add dialog", async () => {
    await mount(makeBridge());
    await page.getByRole("button", { name: /^Machine:/ }).click();
    await page.getByRole("menuitem", { name: "Add machine…" }).click();
    expect(navigate).toHaveBeenCalledWith({
      to: "/settings",
      search: { section: "machines", target: "add-machine" },
    });
  });

  it("drops the pending state when the switch fails", async () => {
    const bridge = makeBridge();
    bridge.switchTo.mockRejectedValueOnce(new Error("tunnel refused"));
    await mount(bridge);
    await page.getByRole("button", { name: /^Machine:/ }).click();
    await page.getByRole("menuitem", { name: /hk-vps/ }).click();
    await expect
      .element(page.getByRole("button", { name: /^Machine: This (Mac|computer)$/ }))
      .toBeVisible();
    await expect.element(page.getByText("Switching to hk-vps…")).not.toBeInTheDocument();
  });
});
