import type {
  MetricsEventV1,
  ProcessResourceMetrics,
  VaultItemSummary,
  VaultStatus,
  VaultTotpResult,
  WorkspaceSnapshotV1,
} from './types';

export interface StorageAdapter {
  load(): Promise<WorkspaceSnapshotV1 | null>;
  save(snapshot: WorkspaceSnapshotV1): Promise<void>;
}

export interface FramePolicyAdapter {
  syncOrigins(urls: string[]): Promise<void>;
}

export interface CapturedTabInfo {
  id?: number;
  title: string;
  url: string;
}

export interface ExternalNavigationAdapter {
  openExternalTab(url: string): Promise<void>;
  focusOrOpenWorkspace(): Promise<void>;
}

export interface TabCaptureAdapter {
  getActiveTab(): Promise<CapturedTabInfo | null>;
  listWindowTabs(): Promise<CapturedTabInfo[]>;
  closeTabs(tabIds: number[]): Promise<void>;
}

export interface HealthCheckResult {
  reachable: boolean;
  checkedAt: string;
  latencyMs?: number;
  dnsMs?: number;
  tcpMs?: number;
  error?: string;
}

export interface HealthCheckAdapter {
  checkUrl(url: string): Promise<HealthCheckResult>;
}

export interface MetricsStorageAdapter {
  loadEvents(): Promise<MetricsEventV1[]>;
  appendEvents(events: MetricsEventV1[]): Promise<void>;
  compactEvents?(events: MetricsEventV1[]): Promise<void>;
}

export interface SystemMetricsAdapter {
  collectAppMetrics(): Promise<ProcessResourceMetrics | null>;
}

export interface SurfaceBounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface SurfaceHostAdapter {
  openSurface(serviceId: string, url: string, bounds: SurfaceBounds): Promise<void>;
  focusSurface(serviceId: string, bounds: SurfaceBounds): Promise<void>;
  hideSurface(serviceId: string): Promise<void>;
  closeSurface(serviceId: string): Promise<void>;
}

export interface VaultAdapter {
  getStatus(): Promise<VaultStatus>;
  unlock(password: string): Promise<VaultStatus>;
  lock(): Promise<VaultStatus>;
  search(query: string, urlHint?: string): Promise<VaultItemSummary[]>;
  copyTotp(itemId: string): Promise<VaultTotpResult>;
  autofillService(serviceId: string, itemId: string): Promise<void>;
}

export interface WorkspaceAdapters {
  storage: StorageAdapter;
  externalNavigation: ExternalNavigationAdapter;
  framePolicy?: FramePolicyAdapter;
  tabCapture?: TabCaptureAdapter;
  healthCheck?: HealthCheckAdapter;
  surfaceHost?: SurfaceHostAdapter;
  vault?: VaultAdapter;
  metricsStorage?: MetricsStorageAdapter;
  systemMetrics?: SystemMetricsAdapter;
}
