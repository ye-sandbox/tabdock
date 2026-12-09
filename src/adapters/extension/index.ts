import type { WorkspaceAdapters } from '../../core/ports';
import { ChromeExternalNavigationAdapter } from './external-navigation';
import { ChromeFramePolicyAdapter } from './frame-policy';
import { ChromeHealthCheckAdapter } from './health-check';
import { ChromeMetricsStorageAdapter } from './metrics-storage';
import { ChromeStorageAdapter } from './storage';
import { ChromeTabCaptureAdapter } from './tab-capture';

export function createExtensionAdapters(): WorkspaceAdapters {
  return {
    storage: new ChromeStorageAdapter(),
    externalNavigation: new ChromeExternalNavigationAdapter(),
    framePolicy: new ChromeFramePolicyAdapter(),
    tabCapture: new ChromeTabCaptureAdapter(),
    healthCheck: new ChromeHealthCheckAdapter(),
    metricsStorage: new ChromeMetricsStorageAdapter(),
  };
}
