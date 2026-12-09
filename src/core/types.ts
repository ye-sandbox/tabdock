export type OpenMode = 'embed' | 'tab';

export type SleepPolicy = 'never' | 'idle';

export type SurfaceStatus = 'sleeping' | 'live';

export type ServiceHealthStatus = 'unknown' | 'checking' | 'reachable' | 'unreachable';

export interface ServiceHealthState {
  status: ServiceHealthStatus;
  checkedAt: string | null;
  latencyMs?: number;
  dnsMs?: number;
  tcpMs?: number;
  error?: string;
}

export interface HealthSample {
  checkedAt: string;
  reachable: boolean;
  latencyMs?: number;
  dnsMs?: number;
  tcpMs?: number;
  error?: string;
}

export type MetricsEventV1 =
  | {
      type: 'health';
      serviceId: string;
      checkedAt: string;
      reachable: boolean;
      latencyMs?: number;
      dnsMs?: number;
      tcpMs?: number;
      error?: string;
    }
  | {
      type: 'lifecycle';
      serviceId: string;
      action: 'activate' | 'sleep' | 'idle-sleep';
      at: string;
      liveDurationMs?: number;
    };

export interface ServiceMetrics {
  serviceId: string;
  healthHistory: HealthSample[];
  uptimePercent: number | null;
  avgLatencyMs: number | null;
  p95LatencyMs: number | null;
  activationCount: number;
  idleSleepCount: number;
  accumulatedLiveMs: number;
  lastActiveAt: string | null;
}

export interface ProcessResourceMetrics {
  rssBytes: number;
  cpuPercent: number;
  processCount: number;
  sampledAt: string;
}

export interface WorkspaceMetricsSummary {
  totalServices: number;
  liveServices: number;
  sleepingServices: number;
  pinnedServices: number;
  embedServices: number;
  tabServices: number;
  reachableServices: number;
  unreachableServices: number;
  totalIdleSleeps: number;
}

export type StageMode =
  'surface' | 'add-service' | 'edit-service' | 'settings' | 'command-palette' | 'vault' | 'metrics';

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
export const DEFAULT_HEALTH_POLL_MINUTES = 0;
export const DEFAULT_OPEN_MODE: OpenMode = 'embed';
export const DEFAULT_AUTO_WAKE_ON_SELECT = true;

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
  healthPollMinutes?: number;
  defaultOpenMode?: OpenMode;
  autoWakeOnSelect?: boolean;
  updatedAt: string;
}

export interface ServiceDraft {
  groupId: string;
  name: string;
  url: string;
  pinned: boolean;
  openMode: OpenMode;
  notes?: string;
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
