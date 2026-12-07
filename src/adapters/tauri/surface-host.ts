import type { SurfaceBounds, SurfaceHostAdapter } from '../../core/ports';
import { defaultTauriInvoker, type TauriInvoker } from './ipc';

export type { SurfaceBounds };

export class TauriSurfaceHostAdapter implements SurfaceHostAdapter {
  constructor(private readonly invoker: TauriInvoker = defaultTauriInvoker) {}

  async openSurface(serviceId: string, url: string, bounds: SurfaceBounds): Promise<void> {
    await this.invoker<void>('open_service_webview', { serviceId, url, bounds });
  }

  async focusSurface(serviceId: string, bounds: SurfaceBounds): Promise<void> {
    await this.invoker<void>('focus_service_webview', { serviceId, bounds });
  }

  async hideSurface(serviceId: string): Promise<void> {
    await this.invoker<void>('hide_service_webview', { serviceId });
  }

  async closeSurface(serviceId: string): Promise<void> {
    await this.invoker<void>('close_service_webview', { serviceId });
  }
}
