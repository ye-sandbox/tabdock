import type { ExternalNavigationAdapter } from '../../core/ports';
import { defaultTauriInvoker, type TauriInvoker } from './ipc';

export class TauriExternalNavigationAdapter implements ExternalNavigationAdapter {
  constructor(private readonly invoker: TauriInvoker = defaultTauriInvoker) {}

  async openExternalTab(url: string): Promise<void> {
    await this.invoker<void>('open_external_url', { url });
  }

  async focusOrOpenWorkspace(): Promise<void> {
    await this.invoker<void>('focus_main_window');
  }
}
