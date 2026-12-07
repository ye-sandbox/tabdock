import { flushSync } from 'svelte';
import { describe, expect, it } from 'vitest';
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
});
