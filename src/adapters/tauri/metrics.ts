import { parseMetricsJsonl, serializeMetricsJsonl } from '../../core/metrics';
import type { MetricsStorageAdapter, SystemMetricsAdapter } from '../../core/ports';
import type { MetricsEventV1, ProcessResourceMetrics } from '../../core/types';
import { defaultTauriInvoker, type TauriInvoker } from './ipc';

export class TauriSystemMetricsAdapter implements SystemMetricsAdapter {
  constructor(private readonly invoker: TauriInvoker = defaultTauriInvoker) {}

  async collectAppMetrics(): Promise<ProcessResourceMetrics | null> {
    try {
      const result = await this.invoker<ProcessResourceMetrics | null>('collect_system_metrics');
      if (!result) return null;
      return {
        ...result,
        sampledAt:
          result.sampledAt && result.sampledAt !== 'now'
            ? result.sampledAt
            : new Date().toISOString(),
      };
    } catch {
      return null;
    }
  }
}

export class TauriMetricsStorageAdapter implements MetricsStorageAdapter {
  constructor(private readonly invoker: TauriInvoker = defaultTauriInvoker) {}

  async loadEvents(): Promise<MetricsEventV1[]> {
    const raw = await this.invoker<string>('load_metrics_jsonl');
    return parseMetricsJsonl(raw);
  }

  async appendEvents(events: MetricsEventV1[]): Promise<void> {
    if (events.length === 0) return;
    await this.invoker<void>('append_metrics_jsonl', {
      content: serializeMetricsJsonl(events),
    });
  }

  async compactEvents(events: MetricsEventV1[]): Promise<void> {
    await this.invoker<void>('compact_metrics_jsonl', {
      content: serializeMetricsJsonl(events),
    });
  }
}
