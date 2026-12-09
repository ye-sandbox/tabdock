import {
  applyMetricsEvent,
  compactMetricsEvents,
  MAX_METRICS_EVENTS,
  type InternalServiceMetrics,
} from '../metrics';
import type { HealthCheckAdapter, MetricsStorageAdapter, SystemMetricsAdapter } from '../ports';
import type {
  MetricsEventV1,
  ProcessResourceMetrics,
  ServiceHealthState,
  ServiceItem,
  WorkspaceMetricsSummary,
} from '../types';
import { nowIso } from './snapshot';

export function computeWorkspaceMetrics(params: {
  services: readonly ServiceItem[];
  liveCount: number;
  healthByServiceId: Record<string, ServiceHealthState>;
  metricsByServiceId: Record<string, InternalServiceMetrics>;
}): WorkspaceMetricsSummary {
  let pinnedServices = 0;
  let embedServices = 0;
  let tabServices = 0;
  let reachableServices = 0;
  let unreachableServices = 0;
  let totalIdleSleeps = 0;

  for (const svc of params.services) {
    if (svc.pinned) pinnedServices += 1;
    if (svc.openMode === 'embed') embedServices += 1;
    else tabServices += 1;

    const health = params.healthByServiceId[svc.id];
    if (health?.status === 'reachable') reachableServices += 1;
    else if (health?.status === 'unreachable') unreachableServices += 1;

    totalIdleSleeps += params.metricsByServiceId[svc.id]?.idleSleepCount ?? 0;
  }

  const totalServices = params.services.length;
  return {
    totalServices,
    liveServices: params.liveCount,
    sleepingServices: Math.max(0, totalServices - params.liveCount),
    pinnedServices,
    embedServices,
    tabServices,
    reachableServices,
    unreachableServices,
    totalIdleSleeps,
  };
}

export async function loadPersistedMetricsState(
  metricsStorage: MetricsStorageAdapter | undefined,
  validServiceIds: string[]
): Promise<{
  bufferedEvents: MetricsEventV1[];
  metricsByServiceId: Record<string, InternalServiceMetrics>;
} | null> {
  if (!metricsStorage) return null;
  try {
    const events = await metricsStorage.loadEvents();
    const compacted = compactMetricsEvents(events, validServiceIds);
    let metricsByServiceId: Record<string, InternalServiceMetrics> = {};
    for (const event of compacted) {
      metricsByServiceId = applyMetricsEvent(metricsByServiceId, event);
    }
    return { bufferedEvents: compacted, metricsByServiceId };
  } catch {
    // Non-fatal: metrics hydration must never block workspace loading.
    return null;
  }
}

export async function appendAndCompactMetrics(params: {
  metricsStorage: MetricsStorageAdapter | undefined;
  bufferedEvents: MetricsEventV1[];
  metricsByServiceId: Record<string, InternalServiceMetrics>;
  events: MetricsEventV1[];
  validServiceIds: string[];
}): Promise<{
  bufferedEvents: MetricsEventV1[];
  metricsByServiceId: Record<string, InternalServiceMetrics>;
}> {
  let nextMetrics = params.metricsByServiceId;
  for (const event of params.events) {
    nextMetrics = applyMetricsEvent(nextMetrics, event);
  }

  if (!params.metricsStorage) {
    return { bufferedEvents: params.bufferedEvents, metricsByServiceId: nextMetrics };
  }

  let nextBuffered = [...params.bufferedEvents, ...params.events];
  if (nextBuffered.length > MAX_METRICS_EVENTS && params.metricsStorage.compactEvents) {
    nextBuffered = compactMetricsEvents(nextBuffered, params.validServiceIds);
    await params.metricsStorage.compactEvents(nextBuffered);
    return { bufferedEvents: nextBuffered, metricsByServiceId: nextMetrics };
  }

  await params.metricsStorage.appendEvents(params.events);
  return { bufferedEvents: nextBuffered, metricsByServiceId: nextMetrics };
}

export async function executeHealthCheck(
  healthCheck: HealthCheckAdapter,
  service: ServiceItem
): Promise<{ health: ServiceHealthState; event: MetricsEventV1 }> {
  try {
    const result = await healthCheck.checkUrl(service.url);
    const health: ServiceHealthState = {
      status: result.reachable ? 'reachable' : 'unreachable',
      checkedAt: result.checkedAt,
      ...(result.latencyMs !== undefined ? { latencyMs: result.latencyMs } : {}),
      ...(result.dnsMs !== undefined ? { dnsMs: result.dnsMs } : {}),
      ...(result.tcpMs !== undefined ? { tcpMs: result.tcpMs } : {}),
      ...(result.error !== undefined ? { error: result.error } : {}),
    };
    const event: MetricsEventV1 = {
      type: 'health',
      serviceId: service.id,
      checkedAt: result.checkedAt,
      reachable: result.reachable,
      ...(result.latencyMs !== undefined ? { latencyMs: result.latencyMs } : {}),
      ...(result.dnsMs !== undefined ? { dnsMs: result.dnsMs } : {}),
      ...(result.tcpMs !== undefined ? { tcpMs: result.tcpMs } : {}),
      ...(result.error !== undefined ? { error: result.error } : {}),
    };
    return { health, event };
  } catch (err) {
    const checkedAt = nowIso();
    const error = err instanceof Error ? err.message : 'Health check failed';
    return {
      health: { status: 'unreachable', checkedAt, error },
      event: { type: 'health', serviceId: service.id, checkedAt, reachable: false, error },
    };
  }
}

export async function collectSystemMetrics(
  systemMetrics: SystemMetricsAdapter | undefined,
  fallback: ProcessResourceMetrics | null
): Promise<ProcessResourceMetrics | null> {
  if (!systemMetrics) return null;
  try {
    return await systemMetrics.collectAppMetrics();
  } catch {
    return fallback;
  }
}
