import type { CapturedTabInfo, TabCaptureAdapter } from '../../core/ports';
import { defaultTauriInvoker, type TauriInvoker } from './ipc';

export class TauriTabCaptureAdapter implements TabCaptureAdapter {
  constructor(private readonly invoker: TauriInvoker = defaultTauriInvoker) {}

  async getActiveTab(): Promise<CapturedTabInfo | null> {
    return null;
  }

  async listWindowTabs(): Promise<CapturedTabInfo[]> {
    return [];
  }

  async closeTabs(): Promise<void> {}

  async openExternalTab(url: string): Promise<void> {
    await this.invoker<void>('open_external_url', { url });
  }

  async focusOrOpenWorkspace(): Promise<void> {
    await this.invoker<void>('focus_main_window');
  }
}
