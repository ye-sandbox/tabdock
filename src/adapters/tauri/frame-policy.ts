import type { FramePolicyAdapter } from '../../core/ports';

// INVARIANT: Tauri child WebViews do not run inside browser iframe sandboxes, so MV3 header stripping is unnecessary.
export class TauriFramePolicyAdapter implements FramePolicyAdapter {
  async syncOrigins(): Promise<void> {}
}
