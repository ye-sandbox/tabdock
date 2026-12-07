import { parseMetricsJsonl, serializeMetricsJsonl } from '../../core/metrics';
import type { MetricsStorageAdapter } from '../../core/ports';
import type { MetricsEventV1 } from '../../core/types';

export const METRICS_STORAGE_KEY = 'tabdock:metrics:v1';

async function readRawJsonl(): Promise<string> {
  if (typeof chrome !== 'undefined' && chrome.storage?.local) {
    const result = await chrome.storage.local.get(METRICS_STORAGE_KEY);
    const raw = result[METRICS_STORAGE_KEY];
    return typeof raw === 'string' ? raw : '';
  }

  return localStorage.getItem(METRICS_STORAGE_KEY) ?? '';
}

async function writeRawJsonl(raw: string): Promise<void> {
  if (typeof chrome !== 'undefined' && chrome.storage?.local) {
    await chrome.storage.local.set({ [METRICS_STORAGE_KEY]: raw });
    return;
  }

  localStorage.setItem(METRICS_STORAGE_KEY, raw);
}

export class ChromeMetricsStorageAdapter implements MetricsStorageAdapter {
  async loadEvents(): Promise<MetricsEventV1[]> {
    const raw = await readRawJsonl();
    return parseMetricsJsonl(raw);
  }

  async appendEvents(events: MetricsEventV1[]): Promise<void> {
    if (events.length === 0) return;
    const existing = await readRawJsonl();
    const chunk = serializeMetricsJsonl(events);
    const separator = existing && !existing.endsWith('\n') ? '\n' : '';
    await writeRawJsonl(`${existing}${separator}${chunk}`);
  }

  async compactEvents(events: MetricsEventV1[]): Promise<void> {
    await writeRawJsonl(serializeMetricsJsonl(events));
  }
}
