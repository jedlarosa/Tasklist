/* eslint-disable @typescript-eslint/no-require-imports */
const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("electronDesktop", {
  isElectron: true,
  captureScreenshot: () => ipcRenderer.invoke("desktop:capture-screenshot"),
});
