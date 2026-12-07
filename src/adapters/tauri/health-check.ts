import type { HealthCheckAdapter, HealthCheckResult } from '../../core/ports';
import { defaultTauriInvoker, type TauriInvoker } from './ipc';

export class TauriHealthCheckAdapter implements HealthCheckAdapter {
  constructor(private readonly invoker: TauriInvoker = defaultTauriInvoker) {}

  async checkUrl(url: string): Promise<HealthCheckResult> {
    try {
      const result = await this.invoker<HealthCheckResult>('check_service_health', { url });
      return {
        ...result,
        checkedAt:
          result.checkedAt && result.checkedAt !== 'now'
            ? result.checkedAt
            : new Date().toISOString(),
      };
    } catch (error) {
      return {
        reachable: false,
        checkedAt: new Date().toISOString(),
        error: error instanceof Error ? error.message : 'Health check failed',
      };
    }
  }
}
