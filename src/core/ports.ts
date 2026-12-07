import type { VaultItemSummary, VaultStatus, VaultTotpResult, WorkspaceSnapshotV1 } from './types';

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

export interface TabCaptureAdapter {
  getActiveTab(): Promise<CapturedTabInfo | null>;
  listWindowTabs(): Promise<CapturedTabInfo[]>;
  closeTabs(tabIds: number[]): Promise<void>;
  openExternalTab(url: string): Promise<void>;
  focusOrOpenWorkspace(): Promise<void>;
}

export interface HealthCheckResult {
  reachable: boolean;
  checkedAt: string;
  latencyMs?: number;
  error?: string;
}

export interface HealthCheckAdapter {
  checkUrl(url: string): Promise<HealthCheckResult>;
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
  framePolicy: FramePolicyAdapter;
  tabCapture: TabCaptureAdapter;
  healthCheck?: HealthCheckAdapter;
  surfaceHost?: SurfaceHostAdapter;
  vault?: VaultAdapter;
}
