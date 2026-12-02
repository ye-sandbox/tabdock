import type { StorageAdapter } from '../../core/ports';
import type { WorkspaceSnapshotV1 } from '../../core/types';

export const WORKSPACE_STORAGE_KEY = 'tabdock:workspace:v1';

export class ChromeStorageAdapter implements StorageAdapter {
  async load(): Promise<WorkspaceSnapshotV1 | null> {
    if (typeof chrome !== 'undefined' && chrome.storage?.local) {
      const result = await chrome.storage.local.get(WORKSPACE_STORAGE_KEY);
      const raw = result[WORKSPACE_STORAGE_KEY] as WorkspaceSnapshotV1 | undefined;
      return raw ?? null;
    }

    const fallback = localStorage.getItem(WORKSPACE_STORAGE_KEY);
    return fallback ? (JSON.parse(fallback) as WorkspaceSnapshotV1) : null;
  }

  async save(snapshot: WorkspaceSnapshotV1): Promise<void> {
    if (typeof chrome !== 'undefined' && chrome.storage?.local) {
      await chrome.storage.local.set({ [WORKSPACE_STORAGE_KEY]: snapshot });
      return;
    }

    localStorage.setItem(WORKSPACE_STORAGE_KEY, JSON.stringify(snapshot));
  }
}
