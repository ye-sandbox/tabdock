import type { FramePolicyAdapter, HealthCheckResult, StorageAdapter } from '../../core/ports';
import { ChromeFramePolicyAdapter } from './frame-policy';
import { ChromeStorageAdapter, WORKSPACE_STORAGE_KEY } from './storage';

export const HEALTH_CHECK_MESSAGE_TYPE = 'tabdock:health-check';
const DEFAULT_HEALTH_TIMEOUT_MS = 4000;

export interface HealthCheckMessage {
  type: typeof HEALTH_CHECK_MESSAGE_TYPE;
  url: string;
}

export interface BackgroundSyncDeps {
  storage: StorageAdapter;
  framePolicy: FramePolicyAdapter;
}

export interface BackgroundChromeEvents {
  onInstalled: Pick<typeof chrome.runtime.onInstalled, 'addListener'>;
  onStartup: Pick<typeof chrome.runtime.onStartup, 'addListener'>;
  onStorageChanged: Pick<typeof chrome.storage.onChanged, 'addListener'>;
  onMessage?: Pick<typeof chrome.runtime.onMessage, 'addListener'>;
}

function isHealthCheckMessage(message: unknown): message is HealthCheckMessage {
  return (
    typeof message === 'object' &&
    message !== null &&
    (message as { type?: unknown }).type === HEALTH_CHECK_MESSAGE_TYPE &&
    typeof (message as { url?: unknown }).url === 'string'
  );
}

export async function checkServiceReachability(
  url: string,
  fetchImpl: typeof fetch = fetch,
  timeoutMs = DEFAULT_HEALTH_TIMEOUT_MS
): Promise<HealthCheckResult> {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return {
      reachable: false,
      checkedAt: new Date().toISOString(),
      error: 'Invalid URL',
    };
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return {
      reachable: false,
      checkedAt: new Date().toISOString(),
      error: 'Unsupported protocol',
    };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const startedAt = Date.now();

  try {
    await fetchImpl(parsed.href, {
      method: 'HEAD',
      mode: 'no-cors',
      cache: 'no-store',
      signal: controller.signal,
    });
    return {
      reachable: true,
      checkedAt: new Date().toISOString(),
      latencyMs: Math.max(0, Date.now() - startedAt),
    };
  } catch (err) {
    return {
      reachable: false,
      checkedAt: new Date().toISOString(),
      latencyMs: Math.max(0, Date.now() - startedAt),
      error: err instanceof Error ? err.message : 'Request failed',
    };
  } finally {
    clearTimeout(timer);
  }
}

export async function syncFromStoredWorkspace(deps?: BackgroundSyncDeps): Promise<void> {
  const storage = deps?.storage ?? new ChromeStorageAdapter();
  const framePolicy = deps?.framePolicy ?? new ChromeFramePolicyAdapter();

  const snapshot = await storage.load();
  // INVARIANT: Always sync (even with []) so clearing or emptying the workspace removes stale DNR rules.
  const embedUrls = snapshot
    ? snapshot.services.filter((s) => s.openMode === 'embed').map((s) => s.url)
    : [];
  await framePolicy.syncOrigins(embedUrls);
}

export function registerBackgroundSyncListeners(
  events?: BackgroundChromeEvents,
  onSync: () => Promise<void> = () => syncFromStoredWorkspace(),
  onHealthCheck: (url: string) => Promise<HealthCheckResult> = (url) =>
    checkServiceReachability(url)
): void {
  const runtimeEvents =
    events ??
    (typeof chrome !== 'undefined' && chrome.runtime && chrome.storage
      ? {
          onInstalled: chrome.runtime.onInstalled,
          onStartup: chrome.runtime.onStartup,
          onStorageChanged: chrome.storage.onChanged,
          onMessage: chrome.runtime.onMessage,
        }
      : null);

  if (!runtimeEvents) {
    return;
  }

  runtimeEvents.onInstalled.addListener(() => {
    void onSync();
  });

  runtimeEvents.onStartup.addListener(() => {
    void onSync();
  });

  runtimeEvents.onStorageChanged.addListener((changes, areaName) => {
    if (
      areaName === 'local' &&
      Object.prototype.hasOwnProperty.call(changes, WORKSPACE_STORAGE_KEY)
    ) {
      void onSync();
    }
  });

  runtimeEvents.onMessage?.addListener((message, _sender, sendResponse) => {
    if (!isHealthCheckMessage(message)) {
      return false;
    }
    void onHealthCheck(message.url).then(sendResponse);
    // INVARIANT: Returning true keeps the MV3 message channel open for async sendResponse.
    return true;
  });
}
