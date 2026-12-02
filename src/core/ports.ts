import type { WorkspaceSnapshotV1 } from './types';

export interface StorageAdapter {
  load(): Promise<WorkspaceSnapshotV1 | null>;
  save(snapshot: WorkspaceSnapshotV1): Promise<void>;
}

export interface FramePolicyAdapter {
  syncOrigins(urls: string[]): Promise<void>;
}

export interface CapturedTabInfo {
  title: string;
  url: string;
}

export interface TabCaptureAdapter {
  getActiveTab(): Promise<CapturedTabInfo | null>;
  openExternalTab(url: string): Promise<void>;
  focusOrOpenWorkspace(): Promise<void>;
}

export interface WorkspaceAdapters {
  storage: StorageAdapter;
  framePolicy: FramePolicyAdapter;
  tabCapture: TabCaptureAdapter;
}
