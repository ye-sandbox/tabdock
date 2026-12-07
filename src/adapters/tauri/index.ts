import type { WorkspaceAdapters } from '../../core/ports';
import { TauriFramePolicyAdapter } from './frame-policy';
import { TauriHealthCheckAdapter } from './health-check';
import { defaultTauriInvoker, type TauriInvoker } from './ipc';
import { TauriStorageAdapter } from './storage';
import { TauriSurfaceHostAdapter } from './surface-host';
import { TauriTabCaptureAdapter } from './tab-capture';

export interface TauriWorkspaceAdapters extends WorkspaceAdapters {
  surfaceHost: TauriSurfaceHostAdapter;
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
  };
}

export {
  TauriFramePolicyAdapter,
  TauriHealthCheckAdapter,
  TauriStorageAdapter,
  TauriSurfaceHostAdapter,
  TauriTabCaptureAdapter,
};
export type { TauriInvoker } from './ipc';
export type { SurfaceBounds } from './surface-host';
