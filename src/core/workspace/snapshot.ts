import {
  DEFAULT_AUTO_WAKE_ON_SELECT,
  DEFAULT_HEALTH_POLL_MINUTES,
  DEFAULT_IDLE_SLEEP_MINUTES,
  DEFAULT_OPEN_MODE,
  type OpenMode,
  type ServiceGroup,
  type ServiceItem,
  type WorkspaceSnapshotV1,
} from '../types';

export function createId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `td-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function nowIso(): string {
  return new Date().toISOString();
}

export function createDefaultSnapshot(): WorkspaceSnapshotV1 {
  return {
    version: 1,
    groups: [
      { id: 'group-homelab', name: 'Homelab', collapsed: false, order: 0 },
      { id: 'group-tools', name: 'Web & Tools', collapsed: false, order: 1 },
    ],
    services: [],
    activeServiceId: null,
    idleSleepMinutes: DEFAULT_IDLE_SLEEP_MINUTES,
    healthPollMinutes: DEFAULT_HEALTH_POLL_MINUTES,
    defaultOpenMode: DEFAULT_OPEN_MODE,
    autoWakeOnSelect: DEFAULT_AUTO_WAKE_ON_SELECT,
    updatedAt: nowIso(),
  };
}

export interface NormalizedSnapshotState {
  groups: ServiceGroup[];
  services: ServiceItem[];
  activeServiceId: string | null;
  idleSleepMinutes: number;
  healthPollMinutes: number;
  defaultOpenMode: OpenMode;
  autoWakeOnSelect: boolean;
}

export function normalizeSnapshotState(snapshot: WorkspaceSnapshotV1): NormalizedSnapshotState {
  return {
    groups: [...snapshot.groups].sort((a, b) => a.order - b.order),
    services: snapshot.services,
    activeServiceId: snapshot.activeServiceId,
    idleSleepMinutes:
      typeof snapshot.idleSleepMinutes === 'number' &&
      Number.isFinite(snapshot.idleSleepMinutes) &&
      snapshot.idleSleepMinutes >= 0
        ? Math.floor(snapshot.idleSleepMinutes)
        : DEFAULT_IDLE_SLEEP_MINUTES,
    healthPollMinutes:
      typeof snapshot.healthPollMinutes === 'number' &&
      Number.isFinite(snapshot.healthPollMinutes) &&
      snapshot.healthPollMinutes >= 0
        ? Math.floor(snapshot.healthPollMinutes)
        : DEFAULT_HEALTH_POLL_MINUTES,
    defaultOpenMode: snapshot.defaultOpenMode === 'tab' ? 'tab' : DEFAULT_OPEN_MODE,
    autoWakeOnSelect:
      typeof snapshot.autoWakeOnSelect === 'boolean'
        ? snapshot.autoWakeOnSelect
        : DEFAULT_AUTO_WAKE_ON_SELECT,
  };
}

export interface InitialMountedState {
  mountedIds: string[];
  lastActiveAtByServiceId: Record<string, number>;
  liveStartedAtByServiceId: Record<string, number>;
}

export function computeInitialMountedState(
  services: ServiceItem[],
  activeServiceId: string | null,
  nowMs = Date.now()
): InitialMountedState {
  const mountedIds: string[] = [];
  const lastActiveAtByServiceId: Record<string, number> = {};
  const liveStartedAtByServiceId: Record<string, number> = {};

  for (const svc of services) {
    if (
      svc.openMode === 'embed' &&
      (svc.pinned || svc.id === activeServiceId) &&
      !mountedIds.includes(svc.id)
    ) {
      mountedIds.push(svc.id);
      lastActiveAtByServiceId[svc.id] = nowMs;
      liveStartedAtByServiceId[svc.id] = nowMs;
    }
  }

  return { mountedIds, lastActiveAtByServiceId, liveStartedAtByServiceId };
}

export interface SnapshotBuildParams {
  groups: ServiceGroup[];
  services: ServiceItem[];
  activeServiceId: string | null;
  idleSleepMinutes: number;
  healthPollMinutes: number;
  defaultOpenMode: OpenMode;
  autoWakeOnSelect: boolean;
}

export function buildWorkspaceSnapshot(params: SnapshotBuildParams): WorkspaceSnapshotV1 {
  return {
    version: 1,
    groups: params.groups,
    services: params.services,
    activeServiceId: params.activeServiceId,
    idleSleepMinutes: params.idleSleepMinutes,
    healthPollMinutes: params.healthPollMinutes,
    defaultOpenMode: params.defaultOpenMode,
    autoWakeOnSelect: params.autoWakeOnSelect,
    updatedAt: nowIso(),
  };
}
