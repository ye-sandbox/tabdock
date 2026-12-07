import type { StorageAdapter } from '../../core/ports';
import type { WorkspaceSnapshotV1 } from '../../core/types';
import { defaultTauriInvoker, type TauriInvoker } from './ipc';

export class TauriStorageAdapter implements StorageAdapter {
  constructor(private readonly invoker: TauriInvoker = defaultTauriInvoker) {}

  async load(): Promise<WorkspaceSnapshotV1 | null> {
    const raw = await this.invoker<WorkspaceSnapshotV1 | null>('load_workspace');
    if (!raw || raw.version !== 1) return null;
    return raw;
  }

  async save(snapshot: WorkspaceSnapshotV1): Promise<void> {
    await this.invoker<void>('save_workspace', { snapshot });
  }
}
