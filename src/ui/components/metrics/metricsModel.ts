import type {
  ProcessResourceMetrics,
  ServiceHealthState,
  ServiceItem,
  ServiceMetrics,
  SurfaceStatus,
  WorkspaceMetricsSummary,
} from '../../../core/types';
import { DEGRADED_LATENCY_THRESHOLD_MS } from '../commandPaletteModel';

export const MAX_SYSTEM_RING_BUFFER = 30;

export type ServiceTableFilter = 'all' | 'live' | 'unreachable';

export interface SystemSamplePoint {
  rssMb: number;
  cpuPercent: number;
  processCount: number;
  webviewCount: number;
  sampledAt: number;
}

export interface ServiceBreakdownRow {
  service: ServiceItem;
  groupName: string;
  health: ServiceHealthState | undefined;
  metrics: ServiceMetrics | undefined;
  surfaceStatus: SurfaceStatus;
  isLive: boolean;
  isUnreachable: boolean;
}

export interface ExtendedSummaryCounts {
  healthyServices: number;
  degradedServices: number;
}

export function toSystemSamplePoint(
  sample: ProcessResourceMetrics,
  webviewCount: number
): SystemSamplePoint {
  const parsed = Date.parse(sample.sampledAt);
  return {
    rssMb: Number((sample.rssBytes / (1024 * 1024)).toFixed(1)),
    cpuPercent: sample.cpuPercent,
    processCount: sample.processCount,
    webviewCount,
    sampledAt: Number.isFinite(parsed) ? parsed : Date.now(),
  };
}

export function pushSystemSample(
  buffer: readonly SystemSamplePoint[],
  sample: SystemSamplePoint,
  limit = MAX_SYSTEM_RING_BUFFER
): SystemSamplePoint[] {
  const last = buffer[buffer.length - 1];
  if (last && last.sampledAt === sample.sampledAt) {
    return [...buffer];
  }
  const next = [...buffer, { ...sample }];
  return next.length > limit ? next.slice(next.length - limit) : next;
}

export function resolveSelectedServiceId(
  selectedId: string | null,
  activeServiceId: string | null,
  services: readonly ServiceItem[],
  getMetrics: (serviceId: string) => ServiceMetrics
): string | null {
  if (services.length === 0) return null;
  if (selectedId && services.some((s) => s.id === selectedId)) return selectedId;
  if (activeServiceId && services.some((s) => s.id === activeServiceId)) return activeServiceId;
  const withSamples = services.find((s) => getMetrics(s.id).healthHistory.length > 0);
  return withSamples?.id ?? services[0]?.id ?? null;
}

export function computeHealthBreakdown(
  services: readonly ServiceItem[],
  healthByServiceId: Record<string, ServiceHealthState>,
  summary: WorkspaceMetricsSummary
): ExtendedSummaryCounts {
  let degradedServices = 0;
  for (const svc of services) {
    const h = healthByServiceId[svc.id];
    if (
      h?.status === 'reachable' &&
      typeof h.latencyMs === 'number' &&
      h.latencyMs > DEGRADED_LATENCY_THRESHOLD_MS
    ) {
      degradedServices += 1;
    }
  }
  return {
    healthyServices: Math.max(0, summary.reachableServices - degradedServices),
    degradedServices,
  };
}

export function buildServiceBreakdownRows(
  services: readonly ServiceItem[],
  groupNamesById: ReadonlyMap<string, string>,
  healthByServiceId: Record<string, ServiceHealthState>,
  getMetrics: (serviceId: string) => ServiceMetrics,
  surfaceStatusById: Record<string, SurfaceStatus>
): ServiceBreakdownRow[] {
  return services.map((service) => {
    const health = healthByServiceId[service.id];
    const metrics = getMetrics(service.id);
    const surfaceStatus = surfaceStatusById[service.id] ?? 'sleeping';
    const isLive = service.openMode === 'embed' && surfaceStatus === 'live';
    const isUnreachable = health?.status === 'unreachable';
    return {
      service,
      groupName: groupNamesById.get(service.groupId) ?? 'Workspace',
      health,
      metrics,
      surfaceStatus,
      isLive,
      isUnreachable,
    };
  });
}

export function filterServiceRows(
  rows: readonly ServiceBreakdownRow[],
  filter: ServiceTableFilter
): ServiceBreakdownRow[] {
  if (filter === 'live') return rows.filter((r) => r.isLive);
  if (filter === 'unreachable') return rows.filter((r) => r.isUnreachable);
  return [...rows];
}

export function formatShortTime(timestamp: number): string {
  return new Date(timestamp).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatExactTimestamp(timestamp: number): string {
  return new Date(timestamp).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

export function formatDuration(ms: number): string {
  if (!Number.isFinite(ms) || ms <= 0) return '0m';
  const totalSeconds = Math.floor(ms / 1000);
  if (totalSeconds < 60) return `${totalSeconds}s`;
  const totalMinutes = Math.floor(totalSeconds / 60);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours === 0) return `${minutes}m`;
  return minutes === 0 ? `${hours}h` : `${hours}h ${minutes}m`;
}

export function formatMemoryMb(rssMb: number): string {
  if (rssMb >= 1024) {
    return `${(rssMb / 1024).toFixed(2)} GB`;
  }
  return `${Math.round(rssMb)} MB`;
}

export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}
