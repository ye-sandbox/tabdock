import type { HealthCheckAdapter, HealthCheckResult } from '../../core/ports';
import { checkServiceReachability, HEALTH_CHECK_MESSAGE_TYPE } from './background-sync';

export class ChromeHealthCheckAdapter implements HealthCheckAdapter {
  async checkUrl(url: string): Promise<HealthCheckResult> {
    if (typeof chrome !== 'undefined' && chrome.runtime?.sendMessage) {
      try {
        const response = (await chrome.runtime.sendMessage({
          type: HEALTH_CHECK_MESSAGE_TYPE,
          url,
        })) as HealthCheckResult | undefined;

        if (response && typeof response.reachable === 'boolean') {
          return response;
        }
      } catch (err) {
        return {
          reachable: false,
          checkedAt: new Date().toISOString(),
          error: err instanceof Error ? err.message : 'Background health check failed',
        };
      }
    }

    return checkServiceReachability(url);
  }
}
