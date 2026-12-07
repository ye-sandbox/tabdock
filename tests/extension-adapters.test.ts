import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  checkServiceReachability,
  HEALTH_CHECK_MESSAGE_TYPE,
  registerBackgroundSyncListeners,
  syncFromStoredWorkspace,
} from '../src/adapters/extension/background-sync';
import { ChromeFramePolicyAdapter } from '../src/adapters/extension/frame-policy';
import { ChromeHealthCheckAdapter } from '../src/adapters/extension/health-check';
import { ChromeStorageAdapter, WORKSPACE_STORAGE_KEY } from '../src/adapters/extension/storage';
import { ChromeTabCaptureAdapter } from '../src/adapters/extension/tab-capture';
import type { WorkspaceSnapshotV1 } from '../src/core/types';

function createSampleSnapshot(
  urls: Array<{ url: string; openMode: 'embed' | 'tab' }>
): WorkspaceSnapshotV1 {
  const now = '2026-12-07T15:00:00.000Z';
  return {
    version: 1,
    groups: [{ id: 'g1', name: 'Homelab', collapsed: false, order: 0 }],
    services: urls.map((entry, idx) => ({
      id: `svc-${idx}`,
      groupId: 'g1',
      name: `Service ${idx}`,
      url: entry.url,
      pinned: false,
      openMode: entry.openMode,
      sleepPolicy: 'idle',
      createdAt: now,
      updatedAt: now,
    })),
    activeServiceId: null,
    updatedAt: now,
  };
}

describe('extension adapters', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  describe('ChromeStorageAdapter', () => {
    it('loads and saves snapshots via chrome.storage.local', async () => {
      const backing = new Map<string, unknown>();
      const getMock = vi.fn(async (key: string) => ({ [key]: backing.get(key) }));
      const setMock = vi.fn(async (items: Record<string, unknown>) => {
        for (const [k, v] of Object.entries(items)) {
          backing.set(k, v);
        }
      });

      vi.stubGlobal('chrome', {
        storage: {
          local: {
            get: getMock,
            set: setMock,
          },
        },
      });

      const adapter = new ChromeStorageAdapter();
      expect(await adapter.load()).toBeNull();

      const snapshot = createSampleSnapshot([
        { url: 'http://192.168.1.10:9000/', openMode: 'embed' },
      ]);
      await adapter.save(snapshot);

      expect(setMock).toHaveBeenCalledWith({ [WORKSPACE_STORAGE_KEY]: snapshot });
      expect(await adapter.load()).toEqual(snapshot);
    });

    it('falls back to localStorage when chrome.storage is unavailable', async () => {
      vi.stubGlobal('chrome', undefined);
      const adapter = new ChromeStorageAdapter();
      expect(await adapter.load()).toBeNull();

      const snapshot = createSampleSnapshot([{ url: 'https://grafana.lan/', openMode: 'embed' }]);
      await adapter.save(snapshot);

      expect(await adapter.load()).toEqual(snapshot);
    });
  });

  describe('ChromeFramePolicyAdapter', () => {
    it('replaces only TabDock DNR rules and preserves unrelated rule IDs', async () => {
      const existingRules = [
        { id: 500 },
        { id: 1000 },
        { id: 1001 },
        { id: 6000 },
      ] as chrome.declarativeNetRequest.Rule[];

      const getDynamicRules = vi.fn(async () => existingRules);
      const updateDynamicRules = vi.fn<
        (options: chrome.declarativeNetRequest.UpdateRuleOptions) => Promise<void>
      >(async () => {});

      vi.stubGlobal('chrome', {
        declarativeNetRequest: {
          getDynamicRules,
          updateDynamicRules,
        },
      });

      const adapter = new ChromeFramePolicyAdapter();
      await adapter.syncOrigins([
        'https://192.168.1.50:8443/app',
        'http://10.0.0.2:3000/a',
        'http://10.0.0.2:3000/b',
      ]);

      expect(updateDynamicRules).toHaveBeenCalledTimes(1);
      const callArg = updateDynamicRules.mock.calls[0]?.[0];
      expect(callArg).toBeDefined();
      expect(callArg?.removeRuleIds).toEqual([1000, 1001]);
      expect(
        callArg?.addRules?.map((r) => ({ id: r.id, urlFilter: r.condition.urlFilter }))
      ).toEqual([
        { id: 1000, urlFilter: '|http://10.0.0.2:3000/' },
        { id: 1001, urlFilter: '|https://192.168.1.50:8443/' },
      ]);
    });

    it('clears stale rules when syncing empty origin list and skips no-op syncs', async () => {
      let currentRules = [{ id: 1000 }] as chrome.declarativeNetRequest.Rule[];
      const getDynamicRules = vi.fn(async () => currentRules);
      const updateDynamicRules = vi.fn(async () => {
        currentRules = [];
      });

      vi.stubGlobal('chrome', {
        declarativeNetRequest: {
          getDynamicRules,
          updateDynamicRules,
        },
      });

      const adapter = new ChromeFramePolicyAdapter();
      await adapter.syncOrigins([]);
      expect(updateDynamicRules).toHaveBeenCalledWith({
        removeRuleIds: [1000],
        addRules: [],
      });

      updateDynamicRules.mockClear();
      await adapter.syncOrigins([]);
      expect(updateDynamicRules).not.toHaveBeenCalled();
    });

    it('reports missing origin permissions when chrome.permissions.contains returns false', async () => {
      const contains = vi.fn(async ({ origins }: { origins?: string[] }) => {
        return origins?.[0] === 'http://192.168.1.10:9000/*';
      });

      vi.stubGlobal('chrome', {
        permissions: {
          contains,
        },
      });

      const adapter = new ChromeFramePolicyAdapter();
      const missing = await adapter.getMissingOriginPermissions([
        'http://192.168.1.10:9000/ui',
        'https://portainer.lan/home',
      ]);

      expect(missing).toEqual(['https://portainer.lan/*']);
    });
  });

  describe('background sync', () => {
    it('syncs only embed service origins and clears rules when workspace is empty', async () => {
      const syncOrigins = vi.fn(async () => {});
      let stored: WorkspaceSnapshotV1 | null = createSampleSnapshot([
        { url: 'http://192.168.1.10:9000/', openMode: 'embed' },
        { url: 'https://auth.example.com/', openMode: 'tab' },
      ]);

      await syncFromStoredWorkspace({
        storage: {
          load: async () => stored,
          save: async () => {},
        },
        framePolicy: { syncOrigins },
      });

      expect(syncOrigins).toHaveBeenCalledWith(['http://192.168.1.10:9000/']);

      stored = null;
      await syncFromStoredWorkspace({
        storage: {
          load: async () => stored,
          save: async () => {},
        },
        framePolicy: { syncOrigins },
      });

      expect(syncOrigins).toHaveBeenLastCalledWith([]);
    });

    it('triggers sync on install, startup, and local workspace storage changes only', () => {
      let installedCb: (() => void) | undefined;
      let startupCb: (() => void) | undefined;
      let storageChangedCb:
        | ((
            changes: Record<string, chrome.storage.StorageChange>,
            areaName: chrome.storage.AreaName
          ) => void)
        | undefined;

      const onSync = vi.fn(async () => {});

      registerBackgroundSyncListeners(
        {
          onInstalled: {
            addListener: (cb) => {
              installedCb = () => cb({ reason: 'install' as chrome.runtime.OnInstalledReason });
            },
          },
          onStartup: {
            addListener: (cb) => {
              startupCb = cb;
            },
          },
          onStorageChanged: {
            addListener: (cb) => {
              storageChangedCb = cb;
            },
          },
        },
        onSync
      );

      installedCb?.();
      expect(onSync).toHaveBeenCalledTimes(1);

      startupCb?.();
      expect(onSync).toHaveBeenCalledTimes(2);

      storageChangedCb?.({ otherKey: { newValue: 1 } }, 'local');
      storageChangedCb?.({ [WORKSPACE_STORAGE_KEY]: { newValue: {} } }, 'sync');
      expect(onSync).toHaveBeenCalledTimes(2);

      storageChangedCb?.({ [WORKSPACE_STORAGE_KEY]: { oldValue: {} } }, 'local');
      expect(onSync).toHaveBeenCalledTimes(3);
    });
  });

  describe('ChromeTabCaptureAdapter', () => {
    it('lists unpinned http/https tabs in the current window and closes valid tab IDs', async () => {
      const queryMock = vi.fn(async () => [
        { id: 1, title: 'Grafana', url: 'https://grafana.lan/', pinned: false },
        { id: 2, title: 'Pinned Mail', url: 'https://mail.lan/', pinned: true },
        { id: 3, title: 'Extensions', url: 'chrome://extensions', pinned: false },
        { id: 4, title: 'Portainer', url: 'http://192.168.1.10:9000/', pinned: false },
      ]);
      const removeMock = vi.fn(async () => {});

      vi.stubGlobal('chrome', {
        tabs: {
          query: queryMock,
          remove: removeMock,
        },
      });

      const adapter = new ChromeTabCaptureAdapter();
      const tabs = await adapter.listWindowTabs();
      expect(queryMock).toHaveBeenCalledWith({ currentWindow: true });
      expect(tabs).toEqual([
        { id: 1, title: 'Grafana', url: 'https://grafana.lan/' },
        { id: 4, title: 'Portainer', url: 'http://192.168.1.10:9000/' },
      ]);

      await adapter.closeTabs([]);
      expect(removeMock).not.toHaveBeenCalled();

      await adapter.closeTabs([1, 4]);
      expect(removeMock).toHaveBeenCalledWith([1, 4]);
    });
  });

  describe('ChromeHealthCheckAdapter & background health check', () => {
    it('reports reachable and unreachable URLs via checkServiceReachability', async () => {
      const okFetch = vi.fn(async () => new Response(null, { status: 200 }));
      const okResult = await checkServiceReachability('https://grafana.lan', okFetch);
      expect(okResult.reachable).toBe(true);
      expect(typeof okResult.latencyMs).toBe('number');

      const failFetch = vi.fn(async () => {
        throw new Error('ECONNREFUSED');
      });
      const failResult = await checkServiceReachability('http://192.168.1.99:9000', failFetch);
      expect(failResult.reachable).toBe(false);
      expect(failResult.error).toBe('ECONNREFUSED');

      const invalidResult = await checkServiceReachability('ftp://example.com');
      expect(invalidResult.reachable).toBe(false);
      expect(invalidResult.error).toBe('Unsupported protocol');
    });

    it('handles health check messages in background listener and ChromeHealthCheckAdapter', async () => {
      let messageCb:
        | ((
            message: unknown,
            sender: chrome.runtime.MessageSender,
            sendResponse: (response?: unknown) => void
          ) => boolean | void)
        | undefined;

      const onHealthCheck = vi.fn(async (url: string) => ({
        reachable: url.includes('grafana'),
        checkedAt: '2026-12-07T16:30:00.000Z',
        latencyMs: 12,
      }));

      registerBackgroundSyncListeners(
        {
          onInstalled: { addListener: vi.fn() },
          onStartup: { addListener: vi.fn() },
          onStorageChanged: { addListener: vi.fn() },
          onMessage: {
            addListener: (cb) => {
              messageCb = cb;
            },
          },
        },
        vi.fn(async () => {}),
        onHealthCheck
      );

      expect(messageCb?.({ type: 'unrelated' }, {} as chrome.runtime.MessageSender, vi.fn())).toBe(
        false
      );

      const sendResponse = vi.fn();
      const keepOpen = messageCb?.(
        { type: HEALTH_CHECK_MESSAGE_TYPE, url: 'https://grafana.lan/' },
        {} as chrome.runtime.MessageSender,
        sendResponse
      );
      expect(keepOpen).toBe(true);
      await vi.waitFor(() => {
        expect(sendResponse).toHaveBeenCalledWith({
          reachable: true,
          checkedAt: '2026-12-07T16:30:00.000Z',
          latencyMs: 12,
        });
      });

      const sendMessageMock = vi.fn(async () => ({
        reachable: true,
        checkedAt: '2026-12-07T16:30:00.000Z',
        latencyMs: 8,
      }));
      vi.stubGlobal('chrome', {
        runtime: { sendMessage: sendMessageMock },
      });

      const adapter = new ChromeHealthCheckAdapter();
      const res = await adapter.checkUrl('https://grafana.lan/');
      expect(sendMessageMock).toHaveBeenCalledWith({
        type: HEALTH_CHECK_MESSAGE_TYPE,
        url: 'https://grafana.lan/',
      });
      expect(res.reachable).toBe(true);
    });
  });

  describe('ChromeMetricsStorageAdapter', () => {
    it('appends, loads, and compacts JSONL metrics events while ignoring corrupt lines', async () => {
      const { ChromeMetricsStorageAdapter, METRICS_STORAGE_KEY } =
        await import('../src/adapters/extension/metrics-storage');
      const backing: Record<string, unknown> = {
        [METRICS_STORAGE_KEY]:
          '{"type":"health","serviceId":"svc-1","checkedAt":"2026-12-07T00:00:00.000Z","reachable":true,"latencyMs":15}\n{corrupt-json}\n',
      };

      vi.stubGlobal('chrome', {
        storage: {
          local: {
            get: vi.fn(async (key: string) => ({ [key]: backing[key] })),
            set: vi.fn(async (obj: Record<string, unknown>) => {
              Object.assign(backing, obj);
            }),
          },
        },
      });

      const adapter = new ChromeMetricsStorageAdapter();
      const loaded = await adapter.loadEvents();
      expect(loaded).toHaveLength(1);
      expect(loaded[0]?.serviceId).toBe('svc-1');

      await adapter.appendEvents([
        {
          type: 'lifecycle',
          serviceId: 'svc-1',
          action: 'activate',
          at: '2026-12-07T00:01:00.000Z',
        },
      ]);
      const afterAppend = await adapter.loadEvents();
      expect(afterAppend).toHaveLength(2);

      await adapter.compactEvents(afterAppend.slice(-1));
      const afterCompact = await adapter.loadEvents();
      expect(afterCompact).toHaveLength(1);
      expect(afterCompact[0]?.type).toBe('lifecycle');
    });
  });
});
