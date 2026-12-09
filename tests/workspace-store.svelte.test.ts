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
    externalNavigation: {
      async openExternalTab(url) {
        openedTabs.push(url);
      },
      async focusOrOpenWorkspace() {},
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

  it('tracks bounded health history, lifecycle metrics, JSONL persistence, and health polling', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-07T17:00:00.000Z'));

    const persistedEvents: import('../src/core/types').MetricsEventV1[] = [];
    const { adapters } = createMemoryAdapters();
    let probeCount = 0;

    adapters.healthCheck = {
      async checkUrl() {
        probeCount += 1;
        return {
          reachable: probeCount % 5 !== 0,
          checkedAt: new Date().toISOString(),
          latencyMs: probeCount * 10,
          dnsMs: 2,
          tcpMs: probeCount * 10 - 2,
        };
      },
    };
    adapters.metricsStorage = {
      async loadEvents() {
        return [...persistedEvents];
      },
      async appendEvents(events) {
        persistedEvents.push(...events);
      },
      async compactEvents(events) {
        persistedEvents.splice(0, persistedEvents.length, ...events);
      },
    };
    adapters.systemMetrics = {
      async collectAppMetrics() {
        return {
          rssBytes: 128 * 1024 * 1024,
          cpuPercent: 3.5,
          processCount: 4,
          sampledAt: new Date().toISOString(),
        };
      },
    };

    let cleanup!: () => void;
    try {
      await new Promise<void>((resolve) => {
        cleanup = $effect.root(() => {
          void (async () => {
            const store = new TabDockStore(adapters);
            await store.load();
            await store.setIdleSleepMinutes(5);
            await store.setHealthPollMinutes(2);

            const svc = await store.addService({
              groupId: 'group-homelab',
              name: 'Grafana',
              url: 'http://192.168.1.10:3000',
            });

            // Simulate 35 health checks to verify 30-sample ring buffer cap
            for (let i = 0; i < 35; i += 1) {
              await store.checkServiceHealth(svc.id);
            }
            flushSync();

            const afterHealth = store.getServiceMetrics(svc.id);
            expect(afterHealth.healthHistory).toHaveLength(30);
            expect(afterHealth.uptimePercent).toBe(80);
            expect(afterHealth.avgLatencyMs).toBeGreaterThan(0);
            expect(afterHealth.p95LatencyMs).toBeGreaterThanOrEqual(afterHealth.avgLatencyMs ?? 0);

            // Advance 5 minutes -> triggers idle sleep and 2 health polls (2m, 4m)
            const stopHealth = store.startHealthMonitor();
            const stopIdle = store.startIdleMonitor(60_000);

            await vi.advanceTimersByTimeAsync(5 * 60_000);
            flushSync();

            const afterSleep = store.getServiceMetrics(svc.id);
            expect(afterSleep.idleSleepCount).toBe(1);
            expect(afterSleep.accumulatedLiveMs).toBeGreaterThanOrEqual(5 * 60_000);
            expect(probeCount).toBe(37);
            expect(store.workspaceMetrics.totalIdleSleeps).toBe(1);

            const sys = await store.refreshSystemMetrics();
            expect(sys?.processCount).toBe(4);
            expect(store.systemMetrics?.rssBytes).toBe(128 * 1024 * 1024);

            // Re-hydrate a second store from persisted JSONL events
            const rehydrated = new TabDockStore(adapters);
            await rehydrated.load();
            expect(rehydrated.getServiceMetrics(svc.id).healthHistory).toHaveLength(30);
            expect(rehydrated.getServiceMetrics(svc.id).idleSleepCount).toBe(1);

            stopHealth();
            stopIdle();
            resolve();
          })();
        });
      });

      cleanup();
    } finally {
      vi.useRealTimers();
    }
  });

  it('renames and removes groups, moves or deletes services, and respects autoWakeOnSelect', async () => {
    const { adapters, getSyncedOrigins } = createMemoryAdapters();
    let cleanup!: () => void;

    await new Promise<void>((resolve) => {
      cleanup = $effect.root(() => {
        void (async () => {
          const store = new TabDockStore(adapters);
          await store.load();
          await store.setAutoWakeOnSelect(false);

          const svc = await store.addService({
            groupId: 'group-homelab',
            name: 'Portainer',
            url: 'http://192.168.1.10:9000',
          });
          await store.sleepService(svc.id);
          flushSync();
          expect(store.getSurfaceStatus(svc.id)).toBe('sleeping');

          // Selecting while autoWakeOnSelect=false focuses without waking
          await store.selectService(svc.id);
          flushSync();
          expect(store.activeServiceId).toBe(svc.id);
          expect(store.getSurfaceStatus(svc.id)).toBe('sleeping');

          // Explicit wakeService mounts the surface
          await store.wakeService(svc.id);
          flushSync();
          expect(store.getSurfaceStatus(svc.id)).toBe('live');

          await store.updateGroup('group-homelab', 'Core Lab');
          flushSync();
          expect(store.groups.find((g) => g.id === 'group-homelab')?.name).toBe('Core Lab');

          // Removing group while moving services to group-tools preserves services
          await store.removeGroup('group-homelab', {
            targetGroupId: 'group-tools',
            deleteServices: false,
          });
          flushSync();
          expect(store.groups.map((g) => g.id)).toEqual(['group-tools']);
          expect(store.services.find((s) => s.id === svc.id)?.groupId).toBe('group-tools');
          expect(getSyncedOrigins()).toEqual(['http://192.168.1.10:9000/']);

          // Removing last group with deleteServices removes services and resyncs origins
          await store.removeGroup('group-tools', { deleteServices: true });
          flushSync();
          expect(store.groups).toHaveLength(0);
          expect(store.services).toHaveLength(0);
          expect(getSyncedOrigins()).toEqual([]);

          resolve();
        })();
      });
    });

    cleanup();
  });

  it('operates cleanly when optional framePolicy and tabCapture adapters are omitted', async () => {
    const openedTabs: string[] = [];
    let saved: WorkspaceSnapshotV1 | null = null;
    const adapters: WorkspaceAdapters = {
      storage: {
        async load() {
          return saved;
        },
        async save(snapshot) {
          saved = snapshot;
        },
      },
      externalNavigation: {
        async openExternalTab(url) {
          openedTabs.push(url);
        },
        async focusOrOpenWorkspace() {},
      },
    };

    let cleanup = () => {};
    await new Promise<void>((resolve) => {
      cleanup = $effect.root(() => {
        void (async () => {
          const store = new TabDockStore(adapters);
          await store.load();
          flushSync();

          const svc = await store.addService({
            groupId: store.groups[0]!.id,
            name: 'Docs',
            url: 'https://docs.example.com/',
            openMode: 'embed',
            pinned: false,
          });
          flushSync();

          await store.openInNativeTab(svc.id);
          expect(openedTabs).toEqual(['https://docs.example.com/']);
          resolve();
        })();
      });
    });

    cleanup();
  });

  it('cleans healthByServiceId, metricsByServiceId, edit state, and surfaces on removeGroup({ deleteServices: true })', async () => {
    const { adapters: baseAdapters } = createMemoryAdapters();
    const closedSurfaceIds: string[] = [];
    const adapters: WorkspaceAdapters = {
      ...baseAdapters,
      healthCheck: {
        async checkUrl() {
          return { reachable: true, checkedAt: '2026-12-09T12:00:00.000Z', latencyMs: 12 };
        },
      },
      surfaceHost: {
        async openSurface() {},
        async focusSurface() {},
        async hideSurface() {},
        async closeSurface(serviceId) {
          closedSurfaceIds.push(serviceId);
        },
      },
    };

    let cleanup = () => {};
    await new Promise<void>((resolve) => {
      cleanup = $effect.root(() => {
        void (async () => {
          const store = new TabDockStore(adapters);
          await store.load();

          const labSvc = await store.addService({
            groupId: 'group-homelab',
            name: 'Proxmox',
            url: 'https://proxmox.lan/',
            pinned: true,
          });
          const toolSvc = await store.addService({
            groupId: 'group-tools',
            name: 'Docs',
            url: 'https://docs.example.com/',
            pinned: true,
          });

          await store.checkAllServicesHealth();
          store.startEditService(labSvc.id);
          await store.selectService(labSvc.id);
          // Re-enter edit mode for labSvc while keeping toolSvc live
          store.startEditService(labSvc.id);
          flushSync();

          expect(store.healthByServiceId[labSvc.id]).toBeDefined();
          expect(store.metricsByServiceId[labSvc.id]).toBeDefined();
          expect(store.editingServiceId).toBe(labSvc.id);
          expect(store.stageMode).toBe('edit-service');

          await store.removeGroup('group-homelab', { deleteServices: true });
          flushSync();

          expect(store.services.map((s) => s.id)).toEqual([toolSvc.id]);
          expect(store.healthByServiceId[labSvc.id]).toBeUndefined();
          expect(store.metricsByServiceId[labSvc.id]).toBeUndefined();
          expect(store.healthByServiceId[toolSvc.id]).toBeDefined();
          expect(store.metricsByServiceId[toolSvc.id]).toBeDefined();
          expect(store.mountedIds).toEqual([toolSvc.id]);
          expect(store.activeServiceId).toBe(toolSvc.id);
          expect(store.editingServiceId).toBeNull();
          expect(store.stageMode).toBe('surface');
          expect(closedSurfaceIds).toEqual([labSvc.id]);
          resolve();
        })();
      });
    });

    cleanup();
  });

  it('unifies surface teardown and lifecycle metrics across sleepService, sleepAllUnpinned, sleepIdleServices, and removeService', async () => {
    const { adapters: baseAdapters } = createMemoryAdapters();
    const closedSurfaceIds: string[] = [];
    const adapters: WorkspaceAdapters = {
      ...baseAdapters,
      surfaceHost: {
        async openSurface() {},
        async focusSurface() {},
        async hideSurface() {},
        async closeSurface(serviceId) {
          closedSurfaceIds.push(serviceId);
        },
      },
    };

    let cleanup = () => {};
    await new Promise<void>((resolve) => {
      cleanup = $effect.root(() => {
        void (async () => {
          const store = new TabDockStore(adapters);
          await store.load();
          await store.setIdleSleepMinutes(5);

          const pinned = await store.addService({
            groupId: 'group-homelab',
            name: 'Portainer',
            url: 'http://192.168.1.10:9000',
            pinned: true,
          });
          const unpinnedA = await store.addService({
            groupId: 'group-homelab',
            name: 'Grafana',
            url: 'http://192.168.1.10:3000',
            pinned: false,
          });
          const unpinnedB = await store.addService({
            groupId: 'group-homelab',
            name: 'Prom',
            url: 'http://192.168.1.10:9090',
            pinned: false,
          });

          // 1) sleepService
          await store.sleepService(unpinnedA.id);
          flushSync();
          expect(store.getSurfaceStatus(unpinnedA.id)).toBe('sleeping');
          expect(closedSurfaceIds).toEqual([unpinnedA.id]);

          // 2) sleepIdleServices
          store.touchService(unpinnedB.id, 1_000);
          const sleptIdle = await store.sleepIdleServices(1_000 + 6 * 60_000);
          flushSync();
          expect(sleptIdle).toEqual([unpinnedB.id]);
          expect(store.getSurfaceStatus(unpinnedB.id)).toBe('sleeping');
          expect(store.getServiceMetrics(unpinnedB.id).idleSleepCount).toBe(1);
          expect(closedSurfaceIds).toEqual([unpinnedA.id, unpinnedB.id]);

          // 3) Wake unpinnedA and sleepAllUnpinned
          await store.wakeService(unpinnedA.id);
          await store.sleepAllUnpinned();
          flushSync();
          expect(store.mountedIds).toEqual([pinned.id]);
          expect(store.activeServiceId).toBeNull();
          expect(closedSurfaceIds).toEqual([unpinnedA.id, unpinnedB.id, unpinnedA.id]);

          // 4) removeService
          await store.removeService(pinned.id);
          flushSync();
          expect(store.services.map((s) => s.id)).toEqual([unpinnedA.id, unpinnedB.id]);
          expect(closedSurfaceIds).toEqual([unpinnedA.id, unpinnedB.id, unpinnedA.id, pinned.id]);
          resolve();
        })();
      });
    });

    cleanup();
  });
});
