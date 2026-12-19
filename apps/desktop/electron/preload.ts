import { contextBridge, ipcRenderer } from 'electron';

type ProviderId = 'openai' | 'anthropic' | 'gemini' | 'ollama';

const studioBridgeApi = {
  exportProject: (folderName: string, files: Record<string, string>) =>
    ipcRenderer.invoke('zero2ai:exportProject', folderName, files),

  openPath: (targetPath: string) =>
    ipcRenderer.invoke('zero2ai:openPath', targetPath),

  runSafeCommand: (command: string, cwd?: string) =>
    ipcRenderer.invoke('zero2ai:runSafeCommand', command, cwd),

  testProviderCall: (req: {
    provider: ProviderId;
    apiKey?: string;
    baseUrl?: string;
    model: string;
    systemPrompt?: string;
    prompt: string;
  }) => ipcRenderer.invoke('zero2ai:testProviderCall', req),

  getEnvironmentInfo: () =>
    ipcRenderer.invoke('zero2ai:getEnvironmentInfo'),

  loadProgress: () =>
    ipcRenderer.invoke('zero2ai:loadProgress'),

  saveProgress: (progress: unknown) =>
    ipcRenderer.invoke('zero2ai:saveProgress', progress),

  saveApiKey: (provider: ProviderId, apiKey: string) =>
    ipcRenderer.invoke('zero2ai:saveApiKey', provider, apiKey),

  clearApiKey: (provider: ProviderId) =>
    ipcRenderer.invoke('zero2ai:clearApiKey', provider),

  getApiKeyStatus: () =>
    ipcRenderer.invoke('zero2ai:getApiKeyStatus'),

  registerPreview: (html: string) =>
    ipcRenderer.invoke('marain:registerPreview', html),
};

contextBridge.exposeInMainWorld('marain', studioBridgeApi);
contextBridge.exposeInMainWorld('zero2ai', studioBridgeApi);
