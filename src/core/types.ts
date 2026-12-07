export type OpenMode = 'embed' | 'tab';

export type SleepPolicy = 'never' | 'idle';

export type SurfaceStatus = 'sleeping' | 'live';

export type ServiceHealthStatus = 'unknown' | 'checking' | 'reachable' | 'unreachable';

export interface ServiceHealthState {
  status: ServiceHealthStatus;
  checkedAt: string | null;
  latencyMs?: number;
  error?: string;
}

export type StageMode =
  'surface' | 'add-service' | 'edit-service' | 'settings' | 'command-palette' | 'vault';

export type VaultProvider = 'bw' | 'rbw' | 'none';

export type VaultLockStatus = 'unavailable' | 'locked' | 'unlocked';

export interface VaultStatus {
  provider: VaultProvider;
  status: VaultLockStatus;
  message?: string;
}

export interface VaultItemSummary {
  id: string;
  name: string;
  username?: string;
  uris: string[];
  hasTotp: boolean;
}

export interface VaultTotpResult {
  copied: boolean;
  expiresInSeconds?: number;
}

export const DEFAULT_IDLE_SLEEP_MINUTES = 15;

export interface ServiceGroup {
  id: string;
  name: string;
  collapsed: boolean;
  order: number;
}

export interface ServiceItem {
  id: string;
  groupId: string;
  name: string;
  url: string;
  pinned: boolean;
  openMode: OpenMode;
  sleepPolicy: SleepPolicy;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface WorkspaceSnapshotV1 {
  version: 1;
  groups: ServiceGroup[];
  services: ServiceItem[];
  activeServiceId: string | null;
  idleSleepMinutes?: number;
  updatedAt: string;
}

export interface CreateServiceInput {
  groupId: string;
  name: string;
  url: string;
  pinned?: boolean;
  openMode?: OpenMode;
  notes?: string;
}

export interface UpdateServiceInput {
  groupId?: string;
  name?: string;
  url?: string;
  pinned?: boolean;
  openMode?: OpenMode;
  notes?: string;
}
