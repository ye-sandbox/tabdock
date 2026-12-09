import { MAX_HEALTH_HISTORY } from '../../../core/metrics';
import type { HealthSample } from '../../../core/types';
import { DEGRADED_LATENCY_THRESHOLD_MS } from '../commandPaletteModel';
import { formatShortTime, MAX_SYSTEM_RING_BUFFER, type SystemSamplePoint } from './metricsModel';

export type SampleVisualStatus = 'healthy' | 'degraded' | 'unreachable';

export interface LatencyChartPoint {
  index: number;
  timestamp: number;
  latencyMs: number | null;
  status: SampleVisualStatus;
  isUnreachable: boolean;
  dnsMs?: number;
  tcpMs?: number;
  error?: string;
  x: number;
  barX: number;
  barWidth: number;
  barY: number;
  barHeight: number;
  y: number;
}

export interface LatencyChartModel {
  points: LatencyChartPoint[];
  polylinePath: string;
  yTicks: Array<{ value: number; y: number }>;
  xLabels: Array<{ index: number; label: string; x: number }>;
  maxLatencyMs: number;
  hasTimingBreakdown: boolean;
  plotLeft: number;
  plotRight: number;
  plotTop: number;
  plotBottom: number;
}

export interface SystemTrendPoint {
  index: number;
  sampledAt: number;
  rssMb: number;
  cpuPercent: number;
  webviewCount: number;
  processCount: number;
  x: number;
  rssY: number;
  cpuY: number;
}

export interface SystemTrendModel {
  points: SystemTrendPoint[];
  rssPath: string;
  rssAreaPath: string;
  cpuPath: string;
  minRssMb: number;
  maxRssMb: number;
  maxCpuPercent: number;
  plotLeft: number;
  plotRight: number;
  plotTop: number;
  plotBottom: number;
}

function classifySample(sample: HealthSample): SampleVisualStatus {
  if (!sample.reachable) return 'unreachable';
  if (typeof sample.latencyMs === 'number' && sample.latencyMs > DEGRADED_LATENCY_THRESHOLD_MS) {
    return 'degraded';
  }
  return 'healthy';
}

export function buildLatencyChartModel(
  rawSamples: readonly HealthSample[],
  width = 760,
  height = 232
): LatencyChartModel {
  const samples = rawSamples.slice(-MAX_HEALTH_HISTORY).map((s) => ({ ...s }));
  const plotLeft = 48;
  const plotRight = width - 16;
  const plotTop = 18;
  const plotBottom = height - 30;
  const plotWidth = Math.max(1, plotRight - plotLeft);
  const plotHeight = Math.max(1, plotBottom - plotTop);

  const numericLatencies = samples
    .map((s) => s.latencyMs)
    .filter((v): v is number => typeof v === 'number');
  const rawMax = numericLatencies.length ? Math.max(...numericLatencies) : 100;
  const maxLatencyMs = Math.max(60, Math.ceil(rawMax / 20) * 20);

  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((ratio) => ({
    value: Math.round(maxLatencyMs * ratio),
    y: plotBottom - ratio * plotHeight,
  }));

  const count = samples.length;
  const slotWidth = count > 0 ? plotWidth / count : plotWidth;
  const barWidth = Math.max(6, Math.min(20, Math.floor(slotWidth * 0.58)));

  const points: LatencyChartPoint[] = samples.map((sample, index) => {
    const x = plotLeft + slotWidth * index + slotWidth / 2;
    const status = classifySample(sample);
    const isUnreachable = status === 'unreachable' || sample.latencyMs === undefined;
    const value = isUnreachable ? maxLatencyMs * 0.88 : (sample.latencyMs ?? 0);
    const ratio = Math.max(0.05, Math.min(1, value / maxLatencyMs));
    const barHeight = Math.max(4, Math.round(ratio * plotHeight));
    const barY = plotBottom - barHeight;
    const parsedTs = Date.parse(sample.checkedAt);
    return {
      index,
      timestamp: Number.isFinite(parsedTs) ? parsedTs : Date.now(),
      latencyMs: sample.latencyMs ?? null,
      status,
      isUnreachable,
      ...(sample.dnsMs !== undefined ? { dnsMs: sample.dnsMs } : {}),
      ...(sample.tcpMs !== undefined ? { tcpMs: sample.tcpMs } : {}),
      ...(sample.error !== undefined ? { error: sample.error } : {}),
      x,
      barX: x - barWidth / 2,
      barWidth,
      barY,
      barHeight,
      y: isUnreachable ? plotTop + 6 : barY,
    };
  });

  const pathSegments: string[] = [];
  let penDown = false;
  for (const pt of points) {
    if (pt.isUnreachable) {
      penDown = false;
      continue;
    }
    pathSegments.push(`${penDown ? 'L' : 'M'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`);
    penDown = true;
  }

  const labelStep = count <= 6 ? 1 : Math.ceil(count / 5);
  const xLabels: Array<{ index: number; label: string; x: number }> = [];
  for (let i = 0; i < count; i += labelStep) {
    const pt = points[i];
    if (pt) {
      xLabels.push({ index: i, label: formatShortTime(pt.timestamp), x: pt.x });
    }
  }
  if (count > 1 && xLabels[xLabels.length - 1]?.index !== count - 1) {
    const last = points[count - 1];
    if (last) {
      xLabels.push({ index: count - 1, label: formatShortTime(last.timestamp), x: last.x });
    }
  }

  const hasTimingBreakdown = samples.some(
    (s) => typeof s.dnsMs === 'number' || typeof s.tcpMs === 'number'
  );

  return {
    points,
    polylinePath: pathSegments.join(' '),
    yTicks,
    xLabels,
    maxLatencyMs,
    hasTimingBreakdown,
    plotLeft,
    plotRight,
    plotTop,
    plotBottom,
  };
}

export function buildSystemTrendModel(
  rawSamples: readonly SystemSamplePoint[],
  width = 560,
  height = 148
): SystemTrendModel {
  const samples = rawSamples.slice(-MAX_SYSTEM_RING_BUFFER).map((s) => ({ ...s }));
  const plotLeft = 44;
  const plotRight = width - 40;
  const plotTop = 14;
  const plotBottom = height - 24;
  const plotWidth = Math.max(1, plotRight - plotLeft);
  const plotHeight = Math.max(1, plotBottom - plotTop);

  const rssValues = samples.map((s) => s.rssMb);
  const cpuValues = samples.map((s) => s.cpuPercent);
  const rawMinRss = rssValues.length ? Math.min(...rssValues) : 0;
  const rawMaxRss = rssValues.length ? Math.max(...rssValues) : 256;
  const minRssMb = Math.max(0, Math.floor((rawMinRss - 16) / 16) * 16);
  const maxRssMb = Math.max(minRssMb + 32, Math.ceil((rawMaxRss + 16) / 16) * 16);
  const maxCpuPercent = Math.max(
    10,
    Math.ceil((cpuValues.length ? Math.max(...cpuValues) : 5) / 5) * 5
  );

  const count = samples.length;
  const points: SystemTrendPoint[] = samples.map((sample, index) => {
    const x = count <= 1 ? plotLeft : plotLeft + (index / (count - 1)) * plotWidth;
    const rssRatio = (sample.rssMb - minRssMb) / (maxRssMb - minRssMb);
    const cpuRatio = sample.cpuPercent / maxCpuPercent;
    return {
      index,
      sampledAt: sample.sampledAt,
      rssMb: sample.rssMb,
      cpuPercent: sample.cpuPercent,
      webviewCount: sample.webviewCount,
      processCount: sample.processCount,
      x,
      rssY: plotBottom - Math.max(0, Math.min(1, rssRatio)) * plotHeight,
      cpuY: plotBottom - Math.max(0, Math.min(1, cpuRatio)) * plotHeight,
    };
  });

  const rssPath = points
    .map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.rssY.toFixed(1)}`)
    .join(' ');
  const firstPt = points[0];
  const lastPt = points[points.length - 1];
  const rssAreaPath =
    points.length >= 2 && firstPt && lastPt
      ? `${rssPath} L ${lastPt.x.toFixed(1)} ${plotBottom} L ${firstPt.x.toFixed(1)} ${plotBottom} Z`
      : '';
  const cpuPath = points
    .map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.cpuY.toFixed(1)}`)
    .join(' ');

  return {
    points,
    rssPath,
    rssAreaPath,
    cpuPath,
    minRssMb,
    maxRssMb,
    maxCpuPercent,
    plotLeft,
    plotRight,
    plotTop,
    plotBottom,
  };
}
