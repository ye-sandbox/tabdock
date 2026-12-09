import { describe, expect, it } from 'vitest';
import { MAX_HEALTH_HISTORY } from '../src/core/metrics';
import type {
  HealthSample,
  ServiceHealthState,
  ServiceItem,
  ServiceMetrics,
  SurfaceStatus,
} from '../src/core/types';
import {
  buildLatencyChartModel,
  buildSystemTrendModel,
} from '../src/ui/components/metrics/metricsChartMath';
import {
  buildServiceBreakdownRows,
  filterServiceRows,
  formatDuration,
  formatMemoryMb,
  MAX_SYSTEM_RING_BUFFER,
  pushSystemSample,
  resolveSelectedServiceId,
  toSystemSamplePoint,
  type SystemSamplePoint,
} from '../src/ui/components/metrics/metricsModel';

const BASE_TS = Date.parse('2026-12-08T12:00:00.000Z');

const SERVICES: ServiceItem[] = [
  {
    id: 'svc-grafana',
    groupId: 'grp-obs',
    name: 'Grafana',
    url: 'https://grafana.lan/',
    openMode: 'embed',
    pinned: true,
    sleepPolicy: 'never',
    createdAt: '2026-12-08T12:00:00.000Z',
    updatedAt: '2026-12-08T12:00:00.000Z',
  },
  {
    id: 'svc-traefik',
    groupId: 'grp-infra',
    name: 'Traefik',
    url: 'https://traefik.lan/',
    openMode: 'embed',
    pinned: false,
    sleepPolicy: 'idle',
    createdAt: '2026-12-08T12:00:00.000Z',
    updatedAt: '2026-12-08T12:00:00.000Z',
  },
  {
    id: 'svc-forgejo',
    groupId: 'grp-code',
    name: 'Forgejo',
    url: 'https://git.lan/',
    openMode: 'tab',
    pinned: false,
    sleepPolicy: 'idle',
    createdAt: '2026-12-08T12:00:00.000Z',
    updatedAt: '2026-12-08T12:00:00.000Z',
  },
  {
    id: 'svc-fresh',
    groupId: 'grp-obs',
    name: 'Uptime',
    url: 'https://uptime.lan/',
    openMode: 'embed',
    pinned: false,
    sleepPolicy: 'idle',
    createdAt: '2026-12-08T12:00:00.000Z',
    updatedAt: '2026-12-08T12:00:00.000Z',
  },
];

const GROUP_MAP = new Map([
  ['grp-obs', 'Observability'],
  ['grp-infra', 'Infrastructure'],
  ['grp-code', 'Code'],
]);

const HEALTH_MAP: Record<string, ServiceHealthState> = {
  'svc-grafana': { status: 'reachable', latencyMs: 22, checkedAt: '2026-12-08T12:00:00.000Z' },
  'svc-traefik': {
    status: 'unreachable',
    checkedAt: '2026-12-08T12:00:00.000Z',
    error: 'Connection refused on :8080',
  },
};

const METRICS_MAP: Record<string, ServiceMetrics> = {
  'svc-grafana': {
    serviceId: 'svc-grafana',
    healthHistory: [{ checkedAt: '2026-12-08T12:00:00.000Z', reachable: true, latencyMs: 22 }],
    uptimePercent: 100,
    avgLatencyMs: 22,
    p95LatencyMs: 22,
    activationCount: 3,
    idleSleepCount: 0,
    accumulatedLiveMs: 60_000,
    lastActiveAt: '2026-12-08T12:00:00.000Z',
  },
};

const SURFACE_MAP: Record<string, SurfaceStatus> = {
  'svc-grafana': 'live',
  'svc-traefik': 'sleeping',
  'svc-forgejo': 'sleeping',
  'svc-fresh': 'live',
};

function makeEmptyMetrics(serviceId: string): ServiceMetrics {
  return (
    METRICS_MAP[serviceId] ?? {
      serviceId,
      healthHistory: [],
      uptimePercent: null,
      avgLatencyMs: null,
      p95LatencyMs: null,
      activationCount: 0,
      idleSleepCount: 0,
      accumulatedLiveMs: 0,
      lastActiveAt: null,
    }
  );
}

function makeLatencySamples(count: number): HealthSample[] {
  return Array.from({ length: count }, (_, idx) => {
    const checkedAt = new Date(BASE_TS + idx * 60_000).toISOString();
    if (idx === count - 5) {
      return {
        checkedAt,
        reachable: false,
        error: 'ECONNREFUSED 10.0.0.12:8080',
      };
    }
    return {
      checkedAt,
      reachable: true,
      latencyMs: 20 + (idx % 10) * 5,
      dnsMs: 2,
      tcpMs: 8,
    };
  });
}

function makeSystemPoints(count: number): SystemSamplePoint[] {
  return Array.from({ length: count }, (_, idx) => ({
    rssMb: 120 + idx * 8,
    cpuPercent: 1.5 + idx * 0.4,
    processCount: 4,
    webviewCount: 2,
    sampledAt: BASE_TS + idx * 10_000,
  }));
}

describe('metricsModel and metricsChartMath', () => {
  it('resolves selected service id by explicit selection, active service, then first with samples', () => {
    expect(resolveSelectedServiceId('svc-traefik', 'svc-grafana', SERVICES, makeEmptyMetrics)).toBe(
      'svc-traefik'
    );
    expect(resolveSelectedServiceId(null, 'svc-forgejo', SERVICES, makeEmptyMetrics)).toBe(
      'svc-forgejo'
    );
    expect(resolveSelectedServiceId('svc-missing', null, SERVICES, makeEmptyMetrics)).toBe(
      'svc-grafana'
    );
    expect(resolveSelectedServiceId(null, null, [], makeEmptyMetrics)).toBeNull();
  });

  it('builds and filters service breakdown rows', () => {
    const rows = buildServiceBreakdownRows(
      SERVICES,
      GROUP_MAP,
      HEALTH_MAP,
      makeEmptyMetrics,
      SURFACE_MAP
    );

    expect(filterServiceRows(rows, 'all')).toHaveLength(4);
    expect(filterServiceRows(rows, 'live').map((r) => r.service.id)).toEqual([
      'svc-grafana',
      'svc-fresh',
    ]);
    expect(filterServiceRows(rows, 'unreachable').map((r) => r.service.id)).toEqual([
      'svc-traefik',
    ]);
    expect(rows[1]?.health?.error).toBe('Connection refused on :8080');
  });

  it('enforces bounded ring buffer in pushSystemSample and converts rssBytes', () => {
    const converted = toSystemSamplePoint(
      {
        rssBytes: 256 * 1024 * 1024,
        cpuPercent: 4.5,
        processCount: 5,
        sampledAt: '2026-12-08T12:00:00.000Z',
      },
      2
    );
    expect(converted.rssMb).toBe(256);
    expect(converted.webviewCount).toBe(2);

    const initial = makeSystemPoints(MAX_SYSTEM_RING_BUFFER);
    const nextSample: SystemSamplePoint = {
      rssMb: 412,
      webviewCount: 5,
      processCount: 7,
      cpuPercent: 4.2,
      sampledAt: BASE_TS + 999_000,
    };

    const updated = pushSystemSample(initial, nextSample);
    expect(updated).toHaveLength(MAX_SYSTEM_RING_BUFFER);
    expect(updated[0]?.sampledAt).toBe(initial[1]?.sampledAt);
    expect(updated[updated.length - 1]?.rssMb).toBe(412);

    const deduped = pushSystemSample(updated, nextSample);
    expect(deduped).toHaveLength(MAX_SYSTEM_RING_BUFFER);
  });

  it('caps latency chart at MAX_HEALTH_HISTORY and breaks polyline across unreachable probes', () => {
    const model = buildLatencyChartModel(makeLatencySamples(42), 760, 232);
    expect(model.points).toHaveLength(MAX_HEALTH_HISTORY);
    expect(model.hasTimingBreakdown).toBe(true);

    const unreachable = model.points.filter((pt) => pt.isUnreachable);
    expect(unreachable).toHaveLength(1);
    expect(unreachable[0]?.error).toBe('ECONNREFUSED 10.0.0.12:8080');
    expect(model.polylinePath.match(/\bM\b/g) ?? []).toHaveLength(2);

    const emptyModel = buildLatencyChartModel([], 760, 232);
    expect(emptyModel.points).toHaveLength(0);
    expect(emptyModel.polylinePath).toBe('');
  });

  it('computes RSS/CPU trend geometry and formats telemetry units', () => {
    const single = buildSystemTrendModel(makeSystemPoints(1));
    expect(single.points).toHaveLength(1);
    expect(single.rssAreaPath).toBe('');

    const multi = buildSystemTrendModel(makeSystemPoints(6));
    expect(multi.points).toHaveLength(6);
    expect(multi.rssPath).toMatch(/^M /);
    expect(multi.rssAreaPath).toMatch(/Z$/);
    expect(multi.cpuPath).toMatch(/^M /);

    expect(formatDuration(0)).toBe('0m');
    expect(formatDuration(45_000)).toBe('45s');
    expect(formatDuration(1_800_000)).toBe('30m');
    expect(formatDuration(3_600_000)).toBe('1h');
    expect(formatDuration(5_400_000)).toBe('1h 30m');
    expect(formatMemoryMb(348)).toBe('348 MB');
    expect(formatMemoryMb(1536)).toBe('1.50 GB');
  });
});
