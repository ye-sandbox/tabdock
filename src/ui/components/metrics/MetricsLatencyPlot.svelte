<script lang="ts">
  import { getTabDockStore } from '../../../core/workspace.svelte';
  import type { LatencyChartModel } from './metricsChartMath';
  import { formatExactTimestamp } from './metricsModel';

  type Props = {
    serviceName: string;
    chart: LatencyChartModel;
    width: number;
    height: number;
    reducedMotion: boolean;
  };

  let { serviceName, chart, width, height, reducedMotion }: Props = $props();
  const store = getTabDockStore();
  const patternId = `latency-down-${Math.random().toString(36).slice(2, 9)}`;
  let hoveredIdx = $state<number | null>(null);

  function statusLabel(status: string): string {
    if (status === 'unreachable') return store.t.metrics.plotStatusDown;
    if (status === 'degraded') return store.t.metrics.plotStatusDegraded;
    if (status === 'healthy') return store.t.metrics.plotStatusHealthy;
    return store.t.common.unknown;
  }

  const activePoint = $derived(
    hoveredIdx !== null && chart.points[hoveredIdx] ? chart.points[hoveredIdx] : null
  );
  const tooltipAlignClass = $derived(
    !activePoint
      ? 'left-3'
      : activePoint.x < width * 0.34
        ? 'left-3'
        : activePoint.x > width * 0.66
          ? 'right-3'
          : 'left-1/2 -translate-x-1/2'
  );
</script>

<div role="presentation" class="relative w-full" onmouseleave={() => (hoveredIdx = null)}>
  <svg
    viewBox={`0 0 ${width} ${height}`}
    role="img"
    aria-label={store.t.metrics.plotAria(serviceName)}
    class="w-full h-56 block overflow-visible"
  >
    <defs>
      <pattern
        id={patternId}
        width="6"
        height="6"
        patternUnits="userSpaceOnUse"
        patternTransform="rotate(45)"
      >
        <rect width="6" height="6" fill="var(--danger-soft)" />
        <line x1="0" y1="0" x2="0" y2="6" stroke="var(--danger)" stroke-width="2" />
      </pattern>
    </defs>

    {#each chart.yTicks as tick (tick.value)}
      <g>
        <line
          x1={chart.plotLeft}
          x2={chart.plotRight}
          y1={tick.y}
          y2={tick.y}
          stroke="var(--border)"
          stroke-dasharray={tick.value === 0 ? undefined : '3 3'}
        />
        <text
          x={chart.plotLeft - 8}
          y={tick.y + 3}
          text-anchor="end"
          fill="var(--ink-muted)"
          class="font-mono text-xs"
        >
          {tick.value}ms
        </text>
      </g>
    {/each}

    {#each chart.points as pt (`${pt.timestamp}-${pt.index}`)}
      {@const active = hoveredIdx === pt.index}
      {@const fill = pt.isUnreachable
        ? `url(#${patternId})`
        : pt.status === 'degraded'
          ? 'var(--warning)'
          : 'var(--accent)'}
      <g>
        <rect
          x={pt.barX}
          y={pt.barY}
          width={pt.barWidth}
          height={pt.barHeight}
          rx="2"
          {fill}
          stroke={pt.isUnreachable ? 'var(--danger)' : active ? 'var(--ink)' : 'none'}
          stroke-width={pt.isUnreachable ? '1.25' : active ? '1.5' : '0'}
          fill-opacity={active ? 1 : pt.isUnreachable ? 0.92 : 0.72}
          class={reducedMotion ? '' : 'transition-opacity duration-150'}
        />
        {#if pt.isUnreachable}
          <path
            d={`M ${pt.x - 4} ${pt.barY - 9} L ${pt.x + 4} ${pt.barY - 1} M ${pt.x + 4} ${pt.barY - 9} L ${pt.x - 4} ${pt.barY - 1}`}
            stroke="var(--danger)"
            stroke-width="1.75"
            stroke-linecap="round"
          />
        {/if}
      </g>
    {/each}

    {#if chart.polylinePath}
      <path
        d={chart.polylinePath}
        fill="none"
        stroke="var(--ink)"
        stroke-opacity="0.45"
        stroke-width="1.5"
        stroke-linejoin="round"
        stroke-linecap="round"
      />
    {/if}

    {#if activePoint}
      <line
        x1={activePoint.x}
        x2={activePoint.x}
        y1={chart.plotTop}
        y2={chart.plotBottom}
        stroke="var(--border-strong)"
        stroke-dasharray="2 2"
      />
    {/if}

    {#each chart.xLabels as lbl (lbl.index)}
      <text
        x={lbl.x}
        y={height - 8}
        text-anchor="middle"
        fill="var(--ink-muted)"
        class="font-mono text-xs"
      >
        {lbl.label}
      </text>
    {/each}

    {#each chart.points as pt (`hit-${pt.timestamp}-${pt.index}`)}
      <rect
        x={pt.barX - 4}
        y={chart.plotTop}
        width={pt.barWidth + 8}
        height={chart.plotBottom - chart.plotTop}
        fill="transparent"
        tabindex="0"
        role="button"
        aria-label={`${formatExactTimestamp(pt.timestamp)}: ${statusLabel(pt.status)}${pt.latencyMs !== null ? store.t.metrics.plotMsAria(pt.latencyMs) : ''}`}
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
    {/each}
  </svg>

  {#if activePoint}
    <div
      role="status"
      class={`pointer-events-none absolute top-2 z-10 ${tooltipAlignClass} rounded-inner bg-surface-raised border border-border-strong shadow-card px-3 py-2 text-xs flex flex-col gap-1 min-w-52`}
    >
      <div class="flex items-center justify-between gap-3 font-mono tabular-nums">
        <span class="text-ink-muted">{formatExactTimestamp(activePoint.timestamp)}</span>
        <span
          class={activePoint.isUnreachable
            ? 'text-danger font-semibold'
            : activePoint.status === 'degraded'
              ? 'text-warning font-semibold'
              : 'text-success font-semibold'}
        >
          {statusLabel(activePoint.status)}
        </span>
      </div>
      <div class="font-mono tabular-nums text-ink font-semibold">
        {activePoint.latencyMs !== null
          ? store.t.metrics.plotLatency(activePoint.latencyMs)
          : store.t.metrics.plotNoResponse}
      </div>
      {#if typeof activePoint.dnsMs === 'number' || typeof activePoint.tcpMs === 'number'}
        <div class="font-mono tabular-nums text-ink-muted flex items-center gap-3">
          {#if typeof activePoint.dnsMs === 'number'}
            <span>DNS: {activePoint.dnsMs} ms</span>
          {/if}
          {#if typeof activePoint.tcpMs === 'number'}
            <span>TCP: {activePoint.tcpMs} ms</span>
          {/if}
        </div>
      {/if}
      {#if activePoint.error}
        <div class="text-danger text-xs leading-snug">{activePoint.error}</div>
      {/if}
    </div>
  {/if}
</div>
