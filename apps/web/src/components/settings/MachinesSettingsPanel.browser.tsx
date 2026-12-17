import "../../index.css";

import {
  encodeMachineAccessLink,
  type DesktopMachineSshServer,
  type DesktopMachinesState,
  type MachineHostCapabilities,
} from "@djl/contracts";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createInstance } from "i18next";
import { I18nextProvider, initReactI18next } from "react-i18next";
import { afterEach, describe, expect, it, vi } from "vitest";
import { page } from "vitest/browser";
import { cleanup, render } from "vitest-browser-react";

import englishCatalog from "../../i18n/locales/en.json";
import { MachinesSettingsPanel } from "./MachinesSettingsPanel";
import { toastManager } from "../ui/toast";

const mocks = vi.hoisted(() => ({
  navigate: vi.fn(),
  capabilities: vi.fn(),
  phonePairing: vi.fn(),
  refreshPhonePairing: vi.fn(),
  accessAddresses: vi.fn(),
  createAccessLink: vi.fn(),
  listAccess: vi.fn(),
  revokeAccessLink: vi.fn(),
  revokeAccessDevice: vi.fn(),
}));

vi.mock("@tanstack/react-router", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@tanstack/react-router")>()),
  useNavigate: () => mocks.navigate,
}));

vi.mock("~/nativeApi", () => ({
  ensureNativeApi: () => ({
    machine: {
      capabilities: mocks.capabilities,
      phonePairing: mocks.phonePairing,
      refreshPhonePairing: mocks.refreshPhonePairing,
      accessAddresses: mocks.accessAddresses,
      createAccessLink: mocks.createAccessLink,
      listAccess: mocks.listAccess,
      revokeAccessLink: mocks.revokeAccessLink,
      revokeAccessDevice: mocks.revokeAccessDevice,
    },
  }),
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

const SERVERS: DesktopMachineSshServer[] = [
  { id: "srv-hk", name: "hk-edge", host: "edge.example.test", username: "deploy" },
  { id: "srv-db", name: "tokyo-db", host: "db.example.test", username: "root" },
];

const LOCAL_CAPABILITIES: MachineHostCapabilities = {
  machineName: "Studio Mac",
  hostname: "studio.local",
  os: "darwin",
  arch: "arm64",
  version: "0.8.0",
  serveMode: false,
  headless: false,
  computerUse: true,
  dictation: true,
  localModels: true,
  phoneGateway: false,
};

const SERVE_CAPABILITIES: MachineHostCapabilities = {
  ...LOCAL_CAPABILITIES,
  machineName: "hk-vps",
  os: "linux",
  serveMode: true,
  headless: true,
  computerUse: false,
  dictation: false,
  localModels: false,
  phoneGateway: true,
};

function makeBridge(state: DesktopMachinesState = STATE, servers = SERVERS) {
  return {
    getState: vi.fn(async () => state),
    listSshServers: vi.fn(async () => servers),
    addSsh: vi.fn(),
    addLink: vi.fn(),
    rename: vi.fn(async () => state),
    remove: vi.fn(async (id: string) => ({
      ...state,
      machines: state.machines.filter((machine) => machine.id !== id),
    })),
    switchTo: vi.fn(async (id: string) => ({ ...state, activeId: id })),
    connect: vi.fn(async () => state),
    update: vi.fn(async () => state),
    restart: vi.fn(async () => state),
    stop: vi.fn(async () => state),
    logs: vi.fn(async () => "djl serve listening on 127.0.0.1:41873\nphone gateway ready"),
    onState: vi.fn(() => () => {}),
  };
}

type Bridge = ReturnType<typeof makeBridge>;

async function mount(
  options: {
    bridge?: Bridge | null;
    capabilities?: MachineHostCapabilities;
    reachable?: boolean;
    openAdd?: boolean;
  } = {},
) {
  const bridge = options.bridge === undefined ? makeBridge() : options.bridge;
  if (bridge) vi.stubGlobal("desktopBridge", { machines: bridge });
  mocks.capabilities.mockResolvedValue(options.capabilities ?? LOCAL_CAPABILITIES);
  mocks.accessAddresses.mockResolvedValue({
    port: 3773,
    reachable: options.reachable ?? true,
    addresses: [
      { address: "192.168.1.20", kind: "lan", interfaceName: "en0" },
      { address: "100.64.1.2", kind: "tailscale", interfaceName: "utun4" },
    ],
  });
  mocks.listAccess.mockResolvedValue({
    links: [
      {
        id: "link-1",
        label: "Old laptop",
        createdAt: Date.now() - 60_000,
        expiresAt: Date.now() + 9 * 60_000,
      },
    ],
    devices: [
      {
        id: "dev-1",
        label: "Work MacBook",
        createdAt: Date.now() - 86_400_000,
        lastSeenAt: Date.now() - 120_000,
      },
    ],
  });
  mocks.revokeAccessLink.mockResolvedValue(undefined);
  mocks.revokeAccessDevice.mockResolvedValue(undefined);
  const i18n = createInstance();
  await i18n.use(initReactI18next).init({
    defaultNS: "common",
    fallbackLng: "en",
    lng: "en",
    interpolation: { escapeValue: false },
    resources: { en: englishCatalog },
  });
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const screen = await render(
    <QueryClientProvider client={queryClient}>
      <I18nextProvider i18n={i18n}>
        <MachinesSettingsPanel openAdd={options.openAdd ?? false} />
      </I18nextProvider>
    </QueryClientProvider>,
  );
  return { screen, bridge: bridge! };
}

afterEach(async () => {
  await cleanup();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe("MachinesSettingsPanel", () => {
  it("lists this computer and each saved machine with address, status and version", async () => {
    await mount();
    await expect.element(page.getByText(/^This (Mac|computer)$/)).toBeVisible();
    await expect.element(page.getByText("Current", { exact: true })).toBeVisible();
    await expect.element(page.getByText("hk-vps", { exact: true })).toBeVisible();
    await expect.element(page.getByText("deploy@edge.example.test")).toBeVisible();
    await expect.element(page.getByText("100.64.1.9:3773")).toBeVisible();
    await expect.element(page.getByText("Offline", { exact: true })).toBeVisible();
    await expect.element(page.getByText(/Version 0\.8\.0/).first()).toBeVisible();
  });

  it("switches to a machine and connects an offline one", async () => {
    const { bridge } = await mount();
    await page.getByRole("button", { name: "Connect" }).click();
    expect(bridge.connect).toHaveBeenCalledExactlyOnceWith("mini");
    await page.getByRole("button", { name: "Switch to" }).first().click();
    expect(bridge.switchTo).toHaveBeenCalledExactlyOnceWith("vps");
  });

  it("adds a machine from an access link and offers to switch to it", async () => {
    const { bridge } = await mount();
    const link = encodeMachineAccessLink({
      endpoint: "http://100.64.1.7:3773",
      code: "one-time-code",
      name: "studio",
    });
    bridge.addLink.mockResolvedValue({
      ...STATE,
      machines: [
        ...STATE.machines,
        {
          id: "studio-id",
          name: "Studio",
          kind: "link",
          serverId: null,
          endpoint: "http://100.64.1.7:3773",
          version: "0.8.0",
          status: "connected",
          message: null,
        },
      ],
    });

    await page.getByRole("button", { name: "Add machine" }).click();
    await page.getByRole("radio", { name: "Paste access link" }).click();
    await page.getByRole("textbox", { name: "Access link" }).fill("https://example.test");
    await page.getByRole("button", { name: "Add", exact: true }).click();
    await expect.element(page.getByText(/This is not a DJL access link/)).toBeVisible();
    expect(bridge.addLink).not.toHaveBeenCalled();

    await page.getByRole("textbox", { name: "Access link" }).fill(link);
    await page.getByRole("textbox", { name: "Name" }).fill("Studio");
    await page.getByRole("button", { name: "Add", exact: true }).click();
    expect(bridge.addLink).toHaveBeenCalledExactlyOnceWith({ link, name: "Studio" });
    await expect.element(page.getByText("Studio is ready")).toBeVisible();
    await page.getByRole("button", { name: "Switch and sign in" }).click();
    expect(bridge.switchTo).toHaveBeenCalledExactlyOnceWith("studio-id");
    // The reloaded window opens Studio's AI accounts.
    expect(sessionStorage.getItem("djl.machineSetupLanding")).toBe("studio-id");
  });

  it("installs over SSH in the background and reports the error in a toast", async () => {
    const addToast = vi.spyOn(toastManager, "add");
    const updateToast = vi.spyOn(toastManager, "update");
    const { bridge } = await mount({ openAdd: true });
    let reject: ((error: Error) => void) | undefined;
    bridge.addSsh.mockImplementationOnce(
      () =>
        new Promise((_resolve, fail) => {
          reject = fail;
        }),
    );
    await expect.element(page.getByRole("dialog")).toBeVisible();
    await page.getByRole("radio", { name: /hk-edge/ }).click();
    await page.getByRole("button", { name: "Install" }).click();
    expect(bridge.addSsh).toHaveBeenCalledExactlyOnceWith({ serverId: "srv-hk" });
    // The dialog closes; a loading toast follows the install.
    await expect.element(page.getByRole("dialog")).not.toBeInTheDocument();
    expect(addToast).toHaveBeenCalledWith(
      expect.objectContaining({ type: "loading", title: "Installing DJL on hk-edge" }),
    );

    reject?.(new Error("uname: unsupported architecture mips"));
    await vi.waitFor(() =>
      expect(updateToast).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({
          type: "error",
          title: "Couldn't install DJL on hk-edge",
          description: "uname: unsupported architecture mips",
        }),
      ),
    );
    addToast.mockRestore();
    updateToast.mockRestore();
  });

  it("points to Settings › Servers when there is no saved server", async () => {
    await mount({ bridge: makeBridge(STATE, []), openAdd: true });
    await expect.element(page.getByText(/No saved servers yet/)).toBeVisible();
    await page.getByRole("button", { name: "Add a server" }).click();
    expect(mocks.navigate).toHaveBeenCalledWith({
      to: "/settings",
      search: { section: "servers" },
    });
  });

  it("creates a share link on the Tailscale address, copies and revokes access", async () => {
    const writeText = vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue(undefined);
    mocks.createAccessLink.mockResolvedValue({
      id: "link-2",
      link: "djl://machine?v=1&endpoint=http%3A%2F%2F100.64.1.2%3A3773&code=xyz&name=Studio",
      expiresAt: Date.now() + 15 * 60_000,
    });
    await mount();
    await expect.element(page.getByRole("heading", { name: "Share this computer" })).toBeVisible();
    await expect
      .element(page.getByRole("radio", { name: /100\.64\.1\.2:3773/ }))
      .toHaveAttribute("aria-checked", "true");

    await page.getByRole("textbox", { name: "Label" }).fill("Office iMac");
    await page.getByRole("button", { name: "Create link" }).click();
    expect(mocks.createAccessLink).toHaveBeenCalledExactlyOnceWith({
      address: "100.64.1.2",
      label: "Office iMac",
    });
    await expect.element(page.getByTestId("machine-access-link")).toHaveTextContent(/^djl:\/\//);
    await expect.element(page.getByText(/Expires in 15 min/)).toBeVisible();
    await page.getByRole("button", { name: "Copy" }).click();
    expect(writeText).toHaveBeenCalledWith(expect.stringMatching(/^djl:\/\/machine\?/));

    await page.getByRole("button", { name: "Revoke Old laptop" }).click();
    expect(mocks.revokeAccessLink).toHaveBeenCalledExactlyOnceWith("link-1");
    await expect.element(page.getByText("Old laptop")).not.toBeInTheDocument();
    await page.getByRole("button", { name: "Revoke Work MacBook" }).click();
    expect(mocks.revokeAccessDevice).toHaveBeenCalledExactlyOnceWith("dev-1");
  });

  it("explains a machine that only listens locally", async () => {
    await mount({ reachable: false });
    await expect.element(page.getByText("Other devices cannot reach this machine")).toBeVisible();
    await expect.element(page.getByRole("button", { name: "Create link" })).toBeDisabled();
  });

  it("points to Remote settings for this computer's phone", async () => {
    await mount();
    await page.getByRole("button", { name: "Open Remote" }).click();
    expect(mocks.navigate).toHaveBeenCalledWith({ to: "/settings", search: { section: "remote" } });
    expect(mocks.phonePairing).not.toHaveBeenCalled();
  });

  it("polls the phone pairing on a djl serve machine and refreshes the code", async () => {
    mocks.phonePairing
      .mockResolvedValueOnce({
        status: "waiting",
        pairingCode: "482913",
        pairingExpiresAt: Date.now() + 5 * 60_000,
        phoneName: null,
        message: null,
      })
      .mockResolvedValue({
        status: "paired",
        pairingCode: null,
        pairingExpiresAt: null,
        phoneName: "Toni's iPhone",
        message: null,
      });
    mocks.refreshPhonePairing.mockResolvedValue({
      status: "waiting",
      pairingCode: "777111",
      pairingExpiresAt: Date.now() + 5 * 60_000,
      phoneName: null,
      message: null,
    });
    await mount({
      bridge: makeBridge({ ...STATE, activeId: "vps" }),
      capabilities: SERVE_CAPABILITIES,
    });
    await expect.element(page.getByRole("heading", { name: "Share hk-vps" })).toBeVisible();
    await expect.element(page.getByTestId("machine-phone-code")).toHaveTextContent("482913");
    await expect.element(page.getByText("Phone: Toni's iPhone"), { timeout: 6_000 }).toBeVisible();
    expect(mocks.phonePairing.mock.calls.length).toBeGreaterThanOrEqual(2);

    await page.getByRole("button", { name: "New code" }).click();
    expect(mocks.refreshPhonePairing).toHaveBeenCalledTimes(1);
  });

  it("shows logs and forgets a machine from its menu", async () => {
    const { bridge } = await mount();
    await page.getByRole("button", { name: "More options for hk-vps" }).click();
    await page.getByRole("menuitem", { name: "View logs" }).click();
    await expect.element(page.getByTestId("machine-logs")).toHaveTextContent(/phone gateway ready/);
    expect(bridge.logs).toHaveBeenCalledWith("vps");
    await page.getByRole("button", { name: "Close", exact: true }).first().click();

    await page.getByRole("button", { name: "More options for hk-vps" }).click();
    await page.getByRole("menuitem", { name: "Forget" }).click();
    await expect.element(page.getByText("Forget hk-vps?")).toBeVisible();
    await page.getByRole("button", { name: "Forget" }).click();
    expect(bridge.remove).toHaveBeenCalledExactlyOnceWith("vps");
  });

  it("keeps only the share and phone sections in a plain browser", async () => {
    await mount({ bridge: null });
    await expect.element(page.getByRole("heading", { name: "Share this computer" })).toBeVisible();
    await expect.element(page.getByRole("button", { name: "Add machine" })).not.toBeInTheDocument();
  });
});
