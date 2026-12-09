import type { WorkspaceAdapters } from '../../core/ports';
import { TauriExternalNavigationAdapter } from './external-navigation';
import { TauriHealthCheckAdapter } from './health-check';
import { defaultTauriInvoker, type TauriInvoker } from './ipc';
import { TauriMetricsStorageAdapter, TauriSystemMetricsAdapter } from './metrics';
import { TauriStorageAdapter } from './storage';
import { TauriSurfaceHostAdapter } from './surface-host';
import { TauriVaultAdapter } from './vault';

export interface TauriWorkspaceAdapters extends WorkspaceAdapters {
  externalNavigation: TauriExternalNavigationAdapter;
  surfaceHost: TauriSurfaceHostAdapter;
  vault: TauriVaultAdapter;
  metricsStorage: TauriMetricsStorageAdapter;
  systemMetrics: TauriSystemMetricsAdapter;
}

export function createTauriAdapters(
  invoker: TauriInvoker = defaultTauriInvoker
): TauriWorkspaceAdapters {
  return {
    storage: new TauriStorageAdapter(invoker),
    externalNavigation: new TauriExternalNavigationAdapter(invoker),
    healthCheck: new TauriHealthCheckAdapter(invoker),
    surfaceHost: new TauriSurfaceHostAdapter(invoker),
    vault: new TauriVaultAdapter(invoker),
    metricsStorage: new TauriMetricsStorageAdapter(invoker),
    systemMetrics: new TauriSystemMetricsAdapter(invoker),
  };
}

export {
  TauriExternalNavigationAdapter,
  TauriHealthCheckAdapter,
  TauriMetricsStorageAdapter,
  TauriStorageAdapter,
  TauriSurfaceHostAdapter,
  TauriSystemMetricsAdapter,
  TauriVaultAdapter,
};
export type { TauriInvoker } from './ipc';
export type { SurfaceBounds } from './surface-host';
