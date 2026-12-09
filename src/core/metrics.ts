import type { HealthSample, MetricsEventV1, ServiceMetrics } from './types';

export const MAX_HEALTH_HISTORY = 30;
export const MAX_METRICS_EVENTS = 500;
export const DEGRADED_LATENCY_THRESHOLD_MS = 600;

export interface InternalServiceMetrics {
  healthHistory: HealthSample[];
  activationCount: number;
  idleSleepCount: number;
  accumulatedLiveMs: number;
  lastActiveAt: string | null;
}

export function createEmptyServiceMetrics(): InternalServiceMetrics {
  return {
    healthHistory: [],
    activationCount: 0,
    idleSleepCount: 0,
    accumulatedLiveMs: 0,
    lastActiveAt: null,
  };
}

export function parseMetricsJsonl(raw: string): MetricsEventV1[] {
  if (!raw.trim()) return [];
  const events: MetricsEventV1[] = [];

  for (const line of raw.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    try {
      const parsed: unknown = JSON.parse(trimmed);
      if (isMetricsEventV1(parsed)) {
        events.push(parsed);
      }
    } catch {
      // INVARIANT: Ignore corrupted JSONL lines so a partial write never breaks workspace startup.
    }
  }

  return events;
}

export function serializeMetricsJsonl(events: MetricsEventV1[]): string {
  if (events.length === 0) return '';
  return `${events.map((event) => JSON.stringify(event)).join('\n')}\n`;
}

function isMetricsEventV1(value: unknown): value is MetricsEventV1 {
  if (typeof value !== 'object' || value === null) return false;
  const candidate = value as Record<string, unknown>;
  if (typeof candidate.serviceId !== 'string') return false;

  if (candidate.type === 'health') {
    return typeof candidate.checkedAt === 'string' && typeof candidate.reachable === 'boolean';
  }

  if (candidate.type === 'lifecycle') {
    return (
      typeof candidate.at === 'string' &&
      (candidate.action === 'activate' ||
        candidate.action === 'sleep' ||
        candidate.action === 'idle-sleep')
    );
  }

  return false;
}

export function computeHealthStats(history: HealthSample[]): {
  uptimePercent: number | null;
  avgLatencyMs: number | null;
  p95LatencyMs: number | null;
} {
  if (history.length === 0) {
    return { uptimePercent: null, avgLatencyMs: null, p95LatencyMs: null };
  }

  const reachableCount = history.filter((sample) => sample.reachable).length;
  const uptimePercent = Math.round((reachableCount / history.length) * 100);

  const latencies = history
    .map((sample) => sample.latencyMs)
    .filter((ms): ms is number => typeof ms === 'number' && Number.isFinite(ms))
    .sort((a, b) => a - b);

  if (latencies.length === 0) {
    return { uptimePercent, avgLatencyMs: null, p95LatencyMs: null };
  }

  const sum = latencies.reduce((acc, value) => acc + value, 0);
  const avgLatencyMs = Math.round(sum / latencies.length);
  const p95Index = Math.min(latencies.length - 1, Math.ceil(latencies.length * 0.95) - 1);
  const p95LatencyMs = latencies[p95Index] ?? null;

  return { uptimePercent, avgLatencyMs, p95LatencyMs };
}

export function toServiceMetrics(
  serviceId: string,
  state: InternalServiceMetrics | undefined,
  liveStartedAtMs?: number,
  nowMs = Date.now()
): ServiceMetrics {
  const base = state ?? createEmptyServiceMetrics();
  const stats = computeHealthStats(base.healthHistory);
  const activeLiveMs = liveStartedAtMs !== undefined ? Math.max(0, nowMs - liveStartedAtMs) : 0;

  return {
    serviceId,
    healthHistory: base.healthHistory,
    uptimePercent: stats.uptimePercent,
    avgLatencyMs: stats.avgLatencyMs,
    p95LatencyMs: stats.p95LatencyMs,
    activationCount: base.activationCount,
    idleSleepCount: base.idleSleepCount,
    accumulatedLiveMs: base.accumulatedLiveMs + activeLiveMs,
    lastActiveAt: base.lastActiveAt,
  };
}

export function applyMetricsEvent(
  byServiceId: Record<string, InternalServiceMetrics>,
  event: MetricsEventV1
): Record<string, InternalServiceMetrics> {
  const prev = byServiceId[event.serviceId] ?? createEmptyServiceMetrics();

  if (event.type === 'health') {
    const sample: HealthSample = {
      checkedAt: event.checkedAt,
      reachable: event.reachable,
      ...(event.latencyMs !== undefined ? { latencyMs: event.latencyMs } : {}),
      ...(event.dnsMs !== undefined ? { dnsMs: event.dnsMs } : {}),
      ...(event.tcpMs !== undefined ? { tcpMs: event.tcpMs } : {}),
      ...(event.error !== undefined ? { error: event.error } : {}),
    };
    const nextHistory = [...prev.healthHistory, sample].slice(-MAX_HEALTH_HISTORY);
    return {
      ...byServiceId,
      [event.serviceId]: {
        ...prev,
        healthHistory: nextHistory,
      },
    };
  }

  const nextState: InternalServiceMetrics = {
    ...prev,
    activationCount: event.action === 'activate' ? prev.activationCount + 1 : prev.activationCount,
    idleSleepCount: event.action === 'idle-sleep' ? prev.idleSleepCount + 1 : prev.idleSleepCount,
    accumulatedLiveMs:
      event.liveDurationMs !== undefined
        ? prev.accumulatedLiveMs + Math.max(0, event.liveDurationMs)
        : prev.accumulatedLiveMs,
    lastActiveAt: event.action === 'activate' ? event.at : prev.lastActiveAt,
  };

  return {
    ...byServiceId,
    [event.serviceId]: nextState,
  };
}

export function compactMetricsEvents(
  events: MetricsEventV1[],
  validServiceIds?: readonly string[] | ReadonlySet<string>
): MetricsEventV1[] {
  const validSet = Array.isArray(validServiceIds)
    ? new Set(validServiceIds)
    : (validServiceIds as ReadonlySet<string> | undefined);
  const filtered = validSet ? events.filter((event) => validSet.has(event.serviceId)) : events;

  const healthByService = new Map<string, MetricsEventV1[]>();
  const lifecycleEvents: MetricsEventV1[] = [];

  for (const event of filtered) {
    if (event.type === 'health') {
      const bucket = healthByService.get(event.serviceId) ?? [];
      bucket.push(event);
      if (bucket.length > MAX_HEALTH_HISTORY) {
        bucket.shift();
      }
      healthByService.set(event.serviceId, bucket);
    } else {
      lifecycleEvents.push(event);
    }
  }

  const keptHealth = Array.from(healthByService.values()).flat();
  const remainingSlots = Math.max(0, MAX_METRICS_EVENTS - keptHealth.length);
  const keptLifecycle = lifecycleEvents.slice(-remainingSlots);

  return [...keptLifecycle, ...keptHealth];
}
