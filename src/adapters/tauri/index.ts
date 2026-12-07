import type { WorkspaceAdapters } from '../../core/ports';
import { TauriFramePolicyAdapter } from './frame-policy';
import { TauriHealthCheckAdapter } from './health-check';
import { defaultTauriInvoker, type TauriInvoker } from './ipc';
import { TauriMetricsStorageAdapter, TauriSystemMetricsAdapter } from './metrics';
import { TauriStorageAdapter } from './storage';
import { TauriSurfaceHostAdapter } from './surface-host';
import { TauriTabCaptureAdapter } from './tab-capture';
import { TauriVaultAdapter } from './vault';

export interface TauriWorkspaceAdapters extends WorkspaceAdapters {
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
    framePolicy: new TauriFramePolicyAdapter(),
    tabCapture: new TauriTabCaptureAdapter(invoker),
    healthCheck: new TauriHealthCheckAdapter(invoker),
    surfaceHost: new TauriSurfaceHostAdapter(invoker),
    vault: new TauriVaultAdapter(invoker),
    metricsStorage: new TauriMetricsStorageAdapter(invoker),
    systemMetrics: new TauriSystemMetricsAdapter(invoker),
  };
}

export {
  TauriFramePolicyAdapter,
  TauriHealthCheckAdapter,
  TauriMetricsStorageAdapter,
  TauriStorageAdapter,
  TauriSurfaceHostAdapter,
  TauriSystemMetricsAdapter,
  TauriTabCaptureAdapter,
  TauriVaultAdapter,
};
export type { TauriInvoker } from './ipc';
export type { SurfaceBounds } from './surface-host';
