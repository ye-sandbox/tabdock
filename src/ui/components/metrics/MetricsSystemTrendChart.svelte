<script lang="ts">
  import { getTabDockStore } from '../../../core/workspace.svelte';
  import { buildSystemTrendModel } from './metricsChartMath';
  import { formatExactTimestamp, formatMemoryMb, type SystemSamplePoint } from './metricsModel';

  const CHART_W = 560;
  const CHART_H = 148;

  type Props = {
    samples: readonly SystemSamplePoint[];
    latestTimestamp: number;
    reducedMotion: boolean;
  };

  let { samples, latestTimestamp, reducedMotion }: Props = $props();
  const store = getTabDockStore();
  let hoveredIdx = $state<number | null>(null);

  const trend = $derived(buildSystemTrendModel(samples, CHART_W, CHART_H));
  const activePoint = $derived(
    hoveredIdx !== null && trend.points[hoveredIdx] ? trend.points[hoveredIdx] : null
  );
  const tooltipAlignClass = $derived(
    !activePoint
      ? 'left-2'
      : activePoint.x < CHART_W * 0.35
        ? 'left-2'
        : activePoint.x > CHART_W * 0.65
          ? 'right-2'
          : 'left-1/2 -translate-x-1/2'
  );
</script>

<div class="flex flex-col gap-2">
  <div class="flex flex-wrap items-center justify-between gap-4 text-xs text-ink-muted">
    <div class="flex items-center gap-4">
      <span class="inline-flex items-center gap-2">
        <svg width="16" height="6" aria-hidden="true">
          <line x1="0" y1="3" x2="16" y2="3" stroke="var(--accent)" stroke-width="2" />
        </svg>
        <span>RSS (MB)</span>
      </span>
      <span class="inline-flex items-center gap-2">
        <svg width="16" height="6" aria-hidden="true">
          <line
            x1="0"
            y1="3"
            x2="16"
            y2="3"
            stroke="var(--success)"
            stroke-width="2"
            stroke-dasharray="4 2"
          />
        </svg>
        <span>CPU (%)</span>
      </span>
    </div>
    <span class="font-mono tabular-nums text-subtle">
      {store.t.metrics.updatedAt(formatExactTimestamp(latestTimestamp))}
    </span>
  </div>

  <div role="presentation" class="relative w-full" onmouseleave={() => (hoveredIdx = null)}>
    <svg
      viewBox={`0 0 ${CHART_W} ${CHART_H}`}
      role="img"
      aria-label={store.t.metrics.trendAria}
      class="w-full h-36 block overflow-visible"
    >
      {#each [0, 0.5, 1] as ratio (ratio)}
        {@const y = trend.plotBottom - ratio * (trend.plotBottom - trend.plotTop)}
        {@const rssTick = Math.round(trend.minRssMb + ratio * (trend.maxRssMb - trend.minRssMb))}
        {@const cpuTick = Math.round(ratio * trend.maxCpuPercent)}
        <g>
          <line
            x1={trend.plotLeft}
            x2={trend.plotRight}
            y1={y}
            y2={y}
            stroke="var(--border)"
            stroke-dasharray={ratio === 0 ? undefined : '3 3'}
          />
          <text
            x={trend.plotLeft - 6}
            y={y + 3}
            text-anchor="end"
            fill="var(--ink-muted)"
            class="font-mono text-xs"
          >
            {rssTick}
          </text>
          <text
            x={trend.plotRight + 6}
            y={y + 3}
            text-anchor="start"
            fill="var(--ink-muted)"
            class="font-mono text-xs"
          >
            {cpuTick}%
          </text>
        </g>
      {/each}

      <path
        d={trend.rssAreaPath}
        fill="var(--accent)"
        fill-opacity="0.12"
        class={reducedMotion ? '' : 'transition-opacity duration-150'}
      />
      <path
        d={trend.rssPath}
        fill="none"
        stroke="var(--accent)"
        stroke-width="2"
        stroke-linejoin="round"
        stroke-linecap="round"
      />
      <path
        d={trend.cpuPath}
        fill="none"
        stroke="var(--success)"
        stroke-width="2"
        stroke-dasharray="4 3"
        stroke-linejoin="round"
        stroke-linecap="round"
      />

      {#if activePoint}
        <line
          x1={activePoint.x}
          x2={activePoint.x}
          y1={trend.plotTop}
          y2={trend.plotBottom}
          stroke="var(--border-strong)"
          stroke-dasharray="2 2"
        />
      {/if}

      {#each trend.points as pt (pt.sampledAt)}
        {@const active = hoveredIdx === pt.index}
        <g>
          <circle
            cx={pt.x}
            cy={pt.rssY}
            r={active ? 4 : 2.5}
            fill="var(--accent)"
            stroke="var(--surface)"
            stroke-width="1.5"
          />
          <circle
            cx={pt.x}
            cy={pt.cpuY}
            r={active ? 4 : 2.5}
            fill="var(--success)"
            stroke="var(--surface)"
            stroke-width="1.5"
          />
          <rect
            x={pt.x - 10}
            y={trend.plotTop}
            width={20}
            height={trend.plotBottom - trend.plotTop}
            fill="transparent"
            tabindex="0"
            role="button"
            aria-label={`${formatExactTimestamp(pt.sampledAt)}: RSS ${formatMemoryMb(pt.rssMb)}, CPU ${pt.cpuPercent.toFixed(1)}%`}
            class="cursor-crosshair focus:outline-none"
            onmouseenter={() => (hoveredIdx = pt.index)}
            onfocus={() => (hoveredIdx = pt.index)}
            onblur={() => (hoveredIdx = null)}
            onkeydown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                hoveredIdx = pt.index;
              }
            }}
          />
        </g>
      {/each}
    </svg>

    {#if activePoint}
      <div
        role="status"
        class={`pointer-events-none absolute top-1 z-10 ${tooltipAlignClass} rounded-inner bg-surface-raised border border-border-strong shadow-card px-3 py-2 text-xs font-mono tabular-nums text-ink flex flex-col gap-1 min-w-44`}
      >
        <span class="text-ink-muted">{formatExactTimestamp(activePoint.sampledAt)}</span>
        <span>RSS: {formatMemoryMb(activePoint.rssMb)}</span>
        <span>CPU: {activePoint.cpuPercent.toFixed(1)}%</span>
        <span class="text-subtle">
          {activePoint.processCount} procs · {activePoint.webviewCount} WebViews
        </span>
      </div>
    {/if}
  </div>
</div>
