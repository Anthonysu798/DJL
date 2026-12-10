// The overlay and preview windows get this bridge and nothing else: messages in, Stop and the
// Screen Recording settings pane out.
import type { AgentComputerSurfaceBridge, AgentComputerSurfaceMessage } from "@djl/contracts";
import { contextBridge, ipcRenderer } from "electron";

import { COMPUTER_SURFACE_CHANNELS } from "./computerSurfaceChannels";

const bridge: AgentComputerSurfaceBridge = {
  onMessage: (listener) => {
    const receive = (_event: Electron.IpcRendererEvent, message: AgentComputerSurfaceMessage) => {
      if (message && typeof message === "object" && typeof message.kind === "string")
        listener(message);
    };
    ipcRenderer.on(COMPUTER_SURFACE_CHANNELS.message, receive);
    return () => ipcRenderer.removeListener(COMPUTER_SURFACE_CHANNELS.message, receive);
  },
  ready: () => ipcRenderer.send(COMPUTER_SURFACE_CHANNELS.ready),
  stop: (threadId) => {
    if (typeof threadId === "string") ipcRenderer.send(COMPUTER_SURFACE_CHANNELS.stop, threadId);
  },
  openScreenRecordingSettings: () => ipcRenderer.send(COMPUTER_SURFACE_CHANNELS.openScreenSettings),
};
contextBridge.exposeInMainWorld("djlComputerSurface", bridge);
