import { ChromeFramePolicyAdapter } from '../src/adapters/extension/frame-policy';
import { ChromeStorageAdapter, WORKSPACE_STORAGE_KEY } from '../src/adapters/extension/storage';

async function syncFromStoredWorkspace(): Promise<void> {
  const storage = new ChromeStorageAdapter();
  const framePolicy = new ChromeFramePolicyAdapter();
  const snapshot = await storage.load();
  if (!snapshot) return;

  const embedUrls = snapshot.services.filter((s) => s.openMode === 'embed').map((s) => s.url);
  await framePolicy.syncOrigins(embedUrls);
}

export default defineBackground(() => {
  chrome.runtime.onInstalled.addListener(() => {
    void syncFromStoredWorkspace();
  });

  chrome.runtime.onStartup.addListener(() => {
    void syncFromStoredWorkspace();
  });

  chrome.storage.onChanged.addListener((changes, areaName) => {
    if (areaName === 'local' && changes[WORKSPACE_STORAGE_KEY]) {
      void syncFromStoredWorkspace();
    }
  });
});
