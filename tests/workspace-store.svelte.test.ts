import { flushSync } from 'svelte';
import { describe, expect, it, vi } from 'vitest';
import type { WorkspaceAdapters } from '../src/core/ports';
import type { WorkspaceSnapshotV1 } from '../src/core/types';
import { TabDockStore } from '../src/core/workspace.svelte';

function createMemoryAdapters() {
  let saved: WorkspaceSnapshotV1 | null = null;
  let syncedOrigins: string[] = [];
  const openedTabs: string[] = [];

  const adapters: WorkspaceAdapters = {
    storage: {
      async load() {
        return saved;
      },
      async save(snapshot) {
        saved = snapshot;
      },
    },
    framePolicy: {
      async syncOrigins(urls) {
        syncedOrigins = urls;
      },
    },
    tabCapture: {
      async getActiveTab() {
        return null;
      },
      async listWindowTabs() {
        return [];
      },
      async closeTabs() {},
      async openExternalTab(url) {
        openedTabs.push(url);
      },
      async focusOrOpenWorkspace() {},
    },
  };

  return {
    adapters,
    getSyncedOrigins: () => syncedOrigins,
    getOpenedTabs: () => openedTabs,
  };
}

describe('TabDockStore', () => {
  it('keeps pinned services live while sleeping unpinned services', async () => {
    const { adapters, getSyncedOrigins } = createMemoryAdapters();
    let cleanup!: () => void;

    await new Promise<void>((resolve) => {
      cleanup = $effect.root(() => {
        void (async () => {
          const store = new TabDockStore(adapters);
          await store.load();

          const portainer = await store.addService({
            groupId: 'group-homelab',
            name: 'Portainer',
            url: 'http://192.168.1.10:9000',
            pinned: true,
          });

          const grafana = await store.addService({
            groupId: 'group-homelab',
            name: 'Grafana',
            url: 'http://192.168.1.10:3000',
            pinned: false,
          });

          flushSync();
          expect(store.liveCount).toBe(2);
          expect(getSyncedOrigins()).toHaveLength(2);

          await store.sleepAllUnpinned();
          flushSync();

          expect(store.getSurfaceStatus(portainer.id)).toBe('live');
          expect(store.getSurfaceStatus(grafana.id)).toBe('sleeping');
          expect(store.liveCount).toBe(1);
          resolve();
        })();
      });
    });

    cleanup();
  });

  it('opens tab-mode services in an external browser tab instead of embedding', async () => {
    const { adapters, getOpenedTabs } = createMemoryAdapters();
    let cleanup!: () => void;

    await new Promise<void>((resolve) => {
      cleanup = $effect.root(() => {
        void (async () => {
          const store = new TabDockStore(adapters);
          await store.load();

          const sso = await store.addService({
            groupId: 'group-tools',
            name: 'Authelia',
            url: 'https://auth.example.com',
            openMode: 'tab',
          });

          await store.selectService(sso.id);
          flushSync();

          expect(getOpenedTabs()).toEqual(['https://auth.example.com/']);
          expect(store.mountedServices).toHaveLength(0);
          expect(store.activeServiceId).toBe(sso.id);
          expect(store.stageMode).toBe('surface');
          resolve();
        })();
      });
    });

    cleanup();
  });

  it('switches service openMode and resyncs frame policy origins', async () => {
    const { adapters, getSyncedOrigins } = createMemoryAdapters();
    let cleanup!: () => void;

    await new Promise<void>((resolve) => {
      cleanup = $effect.root(() => {
        void (async () => {
          const store = new TabDockStore(adapters);
          await store.load();

          const grafana = await store.addService({
            groupId: 'group-homelab',
            name: 'Grafana',
            url: 'https://grafana.local',
            openMode: 'embed',
          });

          flushSync();
          expect(store.mountedServices).toHaveLength(1);
          expect(getSyncedOrigins()).toEqual(['https://grafana.local/']);

          await store.setServiceOpenMode(grafana.id, 'tab');
          flushSync();
          expect(store.mountedServices).toHaveLength(0);
          expect(getSyncedOrigins()).toEqual([]);

          await store.setServiceOpenMode(grafana.id, 'embed');
          flushSync();
          expect(store.mountedServices).toHaveLength(1);
          expect(getSyncedOrigins()).toEqual(['https://grafana.local/']);
          resolve();
        })();
      });
    });

    cleanup();
  });

  it('updates service metadata, normalizes URL, and resyncs frame policy', async () => {
    const { adapters, getSyncedOrigins } = createMemoryAdapters();
    let cleanup!: () => void;

    await new Promise<void>((resolve) => {
      cleanup = $effect.root(() => {
        void (async () => {
          const store = new TabDockStore(adapters);
          await store.load();

          const svc = await store.addService({
            groupId: 'group-homelab',
            name: 'Grafana',
            url: 'http://192.168.1.10:3000',
            pinned: false,
          });

          store.startEditService(svc.id);
          flushSync();
          expect(store.stageMode).toBe('edit-service');
          expect(store.editingService?.id).toBe(svc.id);

          const updated = await store.updateService(svc.id, {
            name: 'Grafana Prod',
            url: 'grafana.internal:3000',
            groupId: 'group-tools',
            pinned: true,
          });

          flushSync();
          expect(updated.name).toBe('Grafana Prod');
          expect(updated.url).toBe('http://grafana.internal:3000/');
          expect(updated.groupId).toBe('group-tools');
          expect(updated.sleepPolicy).toBe('never');
          expect(store.stageMode).toBe('surface');
          expect(store.editingServiceId).toBeNull();
          expect(getSyncedOrigins()).toEqual(['http://grafana.internal:3000/']);
          resolve();
        })();
      });
    });

    cleanup();
  });

  it('reorders groups and persists normalized order indices', async () => {
    const { adapters } = createMemoryAdapters();
    let cleanup!: () => void;

    await new Promise<void>((resolve) => {
      cleanup = $effect.root(() => {
        void (async () => {
          const store = new TabDockStore(adapters);
          await store.load();
          const third = await store.addGroup('Monitoring');

          await store.moveGroup(third.id, 'up');
          flushSync();
          expect(store.groups.map((g) => g.name)).toEqual(['Homelab', 'Monitoring', 'Web & Tools']);
          expect(store.groups.map((g) => g.order)).toEqual([0, 1, 2]);

          await store.reorderGroups(third.id, 'group-homelab');
          flushSync();
          expect(store.groups.map((g) => g.name)).toEqual(['Monitoring', 'Homelab', 'Web & Tools']);
          expect(store.groups.map((g) => g.order)).toEqual([0, 1, 2]);
          resolve();
        })();
      });
    });

    cleanup();
  });

  it('auto-sleeps unpinned idle services after configured timeout while keeping pinned services live', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-07T15:00:00.000Z'));

    const { adapters } = createMemoryAdapters();
    let cleanup!: () => void;

    try {
      await new Promise<void>((resolve) => {
        cleanup = $effect.root(() => {
          void (async () => {
            const store = new TabDockStore(adapters);
            await store.load();
            await store.setIdleSleepMinutes(5);

            const pinnedSvc = await store.addService({
              groupId: 'group-homelab',
              name: 'Portainer',
              url: 'http://192.168.1.10:9000',
              pinned: true,
            });
            const idleSvc = await store.addService({
              groupId: 'group-homelab',
              name: 'Grafana',
              url: 'http://192.168.1.10:3000',
              pinned: false,
            });

            const stopMonitor = store.startIdleMonitor(60_000);
            flushSync();
            expect(store.liveCount).toBe(2);

            await vi.advanceTimersByTimeAsync(5 * 60_000);
            flushSync();

            expect(store.getSurfaceStatus(pinnedSvc.id)).toBe('live');
            expect(store.getSurfaceStatus(idleSvc.id)).toBe('sleeping');
            expect(store.liveCount).toBe(1);

            stopMonitor();
            resolve();
          })();
        });
      });

      cleanup();
    } finally {
      vi.useRealTimers();
    }
  });

  it('captures open window tabs into a new or existing group without mounting them all live', async () => {
    const { adapters, getSyncedOrigins } = createMemoryAdapters();
    let cleanup!: () => void;

    await new Promise<void>((resolve) => {
      cleanup = $effect.root(() => {
        void (async () => {
          const store = new TabDockStore(adapters);
          await store.load();

          const res = await store.captureTabsToGroup({
            newGroupName: 'Captured Session',
            tabs: [
              { id: 10, title: 'Grafana', url: 'https://grafana.lan' },
              { id: 11, title: 'Grafana Dup', url: 'https://grafana.lan/' },
              { id: 12, title: 'Invalid', url: 'javascript:alert(1)' },
              { id: 13, title: 'Portainer', url: 'http://192.168.1.10:9000' },
            ],
          });

          flushSync();
          expect(res.group.name).toBe('Captured Session');
          expect(res.added).toHaveLength(2);
          expect(res.skippedCount).toBe(2);
          expect(store.groups.some((g) => g.name === 'Captured Session')).toBe(true);
          expect(store.liveCount).toBe(0);
          expect(getSyncedOrigins()).toEqual(['https://grafana.lan/', 'http://192.168.1.10:9000/']);
          resolve();
        })();
      });
    });

    cleanup();
  });

  it('tracks service health status and toggles command palette stage safely', async () => {
    const { adapters } = createMemoryAdapters();
    adapters.healthCheck = {
      async checkUrl(url) {
        if (url.includes('3000')) {
          return {
            reachable: true,
            checkedAt: '2026-12-07T16:35:00.000Z',
            latencyMs: 14,
          };
        }
        return {
          reachable: false,
          checkedAt: '2026-12-07T16:35:00.000Z',
          error: 'Connection refused',
        };
      },
    };

    let cleanup!: () => void;
    await new Promise<void>((resolve) => {
      cleanup = $effect.root(() => {
        void (async () => {
          const store = new TabDockStore(adapters);
          await store.load();

          const okSvc = await store.addService({
            groupId: 'group-homelab',
            name: 'Grafana',
            url: 'http://192.168.1.10:3000',
          });
          const downSvc = await store.addService({
            groupId: 'group-homelab',
            name: 'Down App',
            url: 'http://192.168.1.10:9999',
          });

          await store.checkAllServicesHealth();
          flushSync();

          expect(store.getServiceHealth(okSvc.id).status).toBe('reachable');
          expect(store.getServiceHealth(okSvc.id).latencyMs).toBe(14);
          expect(store.getServiceHealth(downSvc.id).status).toBe('unreachable');
          expect(store.getServiceHealth(downSvc.id).error).toBe('Connection refused');

          store.setStageMode('settings');
          store.toggleCommandPalette();
          expect(store.stageMode).toBe('command-palette');
          store.closeCommandPalette();
          expect(store.stageMode).toBe('settings');

          resolve();
        })();
      });
    });

    cleanup();
  });
});
