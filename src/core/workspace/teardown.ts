import type { InternalServiceMetrics } from '../metrics';
import type { SurfaceHostAdapter } from '../ports';
import type { MetricsEventV1, ServiceHealthState, ServiceItem, StageMode } from '../types';
import { nowIso } from './snapshot';

export interface ServiceTrackingMaps {
  lastActiveAtByServiceId: Record<string, number>;
  liveStartedAtByServiceId: Record<string, number>;
}

export interface TeardownState {
  services: ServiceItem[];
  mountedIds: string[];
  activeServiceId: string | null;
  editingServiceId: string | null;
  stageMode: StageMode;
  healthByServiceId: Record<string, ServiceHealthState>;
  metricsByServiceId: Record<string, InternalServiceMetrics>;
}

export function consumeLiveDurationMs(
  liveStartedAtByServiceId: Record<string, number>,
  serviceId: string,
  nowMs = Date.now()
): number | undefined {
  const startedAt = liveStartedAtByServiceId[serviceId];
  delete liveStartedAtByServiceId[serviceId];
  if (startedAt === undefined) return undefined;
  return Math.max(0, nowMs - startedAt);
}

export function omitRecordKeys<T>(
  record: Record<string, T>,
  idsToRemove: ReadonlySet<string>
): Record<string, T> {
  if (idsToRemove.size === 0) return record;
  let changed = false;
  for (const id of idsToRemove) {
    if (id in record) {
      changed = true;
      break;
    }
  }
  if (!changed) return record;

  const next = { ...record };
  for (const id of idsToRemove) {
    delete next[id];
  }
  return next;
}

export interface UnmountServicesOptions {
  action: 'sleep' | 'idle-sleep';
  nowMs?: number;
  timestamp?: string;
}

export function unmountServices(
  state: TeardownState,
  tracking: ServiceTrackingMaps,
  serviceIds: readonly string[],
  options: UnmountServicesOptions
): { events: MetricsEventV1[]; unmountedIds: string[] } {
  if (serviceIds.length === 0) {
    return { events: [], unmountedIds: [] };
  }

  const targetSet = new Set(serviceIds);
  const nowMs = options.nowMs ?? Date.now();
  const timestamp = options.timestamp ?? nowIso();
  const mountedSet = new Set(state.mountedIds);
  const events: MetricsEventV1[] = [];
  const unmountedIds: string[] = [];

  for (const id of targetSet) {
    delete tracking.lastActiveAtByServiceId[id];
    const liveDurationMs = consumeLiveDurationMs(tracking.liveStartedAtByServiceId, id, nowMs);
    if (mountedSet.has(id)) {
      unmountedIds.push(id);
      events.push({
        type: 'lifecycle',
        serviceId: id,
        action: options.action,
        at: timestamp,
        ...(liveDurationMs !== undefined ? { liveDurationMs } : {}),
      });
    }
  }

  if (unmountedIds.length > 0) {
    state.mountedIds = state.mountedIds.filter((id) => !targetSet.has(id));
  }
  if (state.activeServiceId && targetSet.has(state.activeServiceId)) {
    state.activeServiceId = null;
  }

  return { events, unmountedIds };
}

export function deleteServicesFromState(
  state: TeardownState,
  tracking: ServiceTrackingMaps,
  serviceIds: readonly string[]
): void {
  if (serviceIds.length === 0) return;

  const targetSet = new Set(serviceIds);
  state.services = state.services.filter((s) => !targetSet.has(s.id));
  state.mountedIds = state.mountedIds.filter((id) => !targetSet.has(id));

  for (const id of targetSet) {
    delete tracking.lastActiveAtByServiceId[id];
    delete tracking.liveStartedAtByServiceId[id];
  }

  state.healthByServiceId = omitRecordKeys(state.healthByServiceId, targetSet);
  state.metricsByServiceId = omitRecordKeys(state.metricsByServiceId, targetSet);

  if (state.editingServiceId && targetSet.has(state.editingServiceId)) {
    state.editingServiceId = null;
    if (state.stageMode === 'edit-service') {
      state.stageMode = 'surface';
    }
  }

  if (state.activeServiceId && targetSet.has(state.activeServiceId)) {
    state.activeServiceId = state.mountedIds[0] ?? null;
  }
}

export async function closeSurfaces(
  surfaceHost: SurfaceHostAdapter | undefined,
  serviceIds: readonly string[]
): Promise<void> {
  if (!surfaceHost || serviceIds.length === 0) return;
  await Promise.all(serviceIds.map((id) => surfaceHost.closeSurface(id)));
}
