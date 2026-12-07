import type { FramePolicyAdapter, StorageAdapter } from '../../core/ports';
import { ChromeFramePolicyAdapter } from './frame-policy';
import { ChromeStorageAdapter, WORKSPACE_STORAGE_KEY } from './storage';

export interface BackgroundSyncDeps {
  storage: StorageAdapter;
  framePolicy: FramePolicyAdapter;
}

export interface BackgroundChromeEvents {
  onInstalled: Pick<typeof chrome.runtime.onInstalled, 'addListener'>;
  onStartup: Pick<typeof chrome.runtime.onStartup, 'addListener'>;
  onStorageChanged: Pick<typeof chrome.storage.onChanged, 'addListener'>;
}

export async function syncFromStoredWorkspace(deps?: BackgroundSyncDeps): Promise<void> {
  const storage = deps?.storage ?? new ChromeStorageAdapter();
  const framePolicy = deps?.framePolicy ?? new ChromeFramePolicyAdapter();

  const snapshot = await storage.load();
  // INVARIANT: Always sync (even with []) so clearing or emptying the workspace removes stale DNR rules.
  const embedUrls = snapshot
    ? snapshot.services.filter((s) => s.openMode === 'embed').map((s) => s.url)
    : [];
  await framePolicy.syncOrigins(embedUrls);
}

export function registerBackgroundSyncListeners(
  events?: BackgroundChromeEvents,
  onSync: () => Promise<void> = () => syncFromStoredWorkspace()
): void {
  const runtimeEvents =
    events ??
    (typeof chrome !== 'undefined' && chrome.runtime && chrome.storage
      ? {
          onInstalled: chrome.runtime.onInstalled,
          onStartup: chrome.runtime.onStartup,
          onStorageChanged: chrome.storage.onChanged,
        }
      : null);

  if (!runtimeEvents) {
    return;
  }

  runtimeEvents.onInstalled.addListener(() => {
    void onSync();
  });

  runtimeEvents.onStartup.addListener(() => {
    void onSync();
  });

  runtimeEvents.onStorageChanged.addListener((changes, areaName) => {
    if (
      areaName === 'local' &&
      Object.prototype.hasOwnProperty.call(changes, WORKSPACE_STORAGE_KEY)
    ) {
      void onSync();
    }
  });
}
