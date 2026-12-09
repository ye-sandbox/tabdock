import { describe, expect, it, vi } from 'vitest';
import { createTauriAdapters, type TauriInvoker } from '../src/adapters/tauri';
import type { WorkspaceSnapshotV1 } from '../src/core/types';

function createMockInvoker(
  impl: (command: string, args?: Record<string, unknown>) => Promise<unknown>
) {
  const spy = vi.fn(impl);
  const invoker: TauriInvoker = <T>(command: string, args?: Record<string, unknown>) =>
    spy(command, args) as Promise<T>;
  return { spy, invoker };
}

describe('Tauri adapters', () => {
  it('loads and saves WorkspaceSnapshotV1 via IPC commands', async () => {
    const now = '2026-12-07T16:00:00.000Z';
    let persisted: WorkspaceSnapshotV1 | null = null;

    const { spy, invoker } = createMockInvoker(async (command, args) => {
      if (command === 'load_workspace') {
        return persisted;
      }
      if (command === 'save_workspace') {
        persisted = (args?.snapshot as WorkspaceSnapshotV1) ?? null;
        return undefined;
      }
      return undefined;
    });

    const adapters = createTauriAdapters(invoker);
    expect(await adapters.storage.load()).toBeNull();

    const snapshot: WorkspaceSnapshotV1 = {
      version: 1,
      groups: [{ id: 'g1', name: 'Homelab', collapsed: false, order: 0 }],
      services: [],
      activeServiceId: null,
      updatedAt: now,
    };

    await adapters.storage.save(snapshot);
    expect(await adapters.storage.load()).toEqual(snapshot);
    expect(spy).toHaveBeenCalledWith('save_workspace', { snapshot });
  });

  it('forwards surface host, external URL, focus, and health checks to Tauri commands', async () => {
    const checkedAt = '2026-12-09T12:00:00.000Z';
    const { spy, invoker } = createMockInvoker(async (command) => {
      if (command === 'check_service_health') {
        return {
          reachable: true,
          checkedAt,
          latencyMs: 12,
        };
      }
      return undefined;
    });

    const adapters = createTauriAdapters(invoker);
    const bounds = { x: 260, y: 0, width: 1020, height: 840 };

    expect(adapters.framePolicy).toBeUndefined();
    expect(adapters.tabCapture).toBeUndefined();

    await adapters.surfaceHost.openSurface('svc-1', 'https://grafana.lan/', bounds);
    await adapters.surfaceHost.focusSurface('svc-1', bounds);
    await adapters.surfaceHost.hideSurface('svc-1');
    await adapters.surfaceHost.closeSurface('svc-1');
    await adapters.externalNavigation.openExternalTab('https://grafana.lan/');
    await adapters.externalNavigation.focusOrOpenWorkspace();

    const health = await adapters.healthCheck?.checkUrl('https://grafana.lan/');

    expect(health?.reachable).toBe(true);
    expect(health?.latencyMs).toBe(12);
    expect(health?.checkedAt).toBe(checkedAt);
    expect(spy).toHaveBeenCalledWith('open_service_webview', {
      serviceId: 'svc-1',
      url: 'https://grafana.lan/',
      bounds,
    });
    expect(spy).toHaveBeenCalledWith('focus_service_webview', {
      serviceId: 'svc-1',
      bounds,
    });
    expect(spy).toHaveBeenCalledWith('hide_service_webview', { serviceId: 'svc-1' });
    expect(spy).toHaveBeenCalledWith('close_service_webview', { serviceId: 'svc-1' });
    expect(spy).toHaveBeenCalledWith('open_external_url', { url: 'https://grafana.lan/' });
    expect(spy).toHaveBeenCalledWith('focus_main_window', undefined);
  });

  it('returns unreachable result when health check IPC rejects', async () => {
    const { invoker } = createMockInvoker(async () => {
      throw new Error('Connection refused');
    });

    const adapters = createTauriAdapters(invoker);
    const result = await adapters.healthCheck?.checkUrl('http://localhost:9999');

    expect(result?.reachable).toBe(false);
    expect(result?.error).toBe('Connection refused');
  });

  it('forwards vault status, unlock, search, TOTP copy, autofill, and lock commands', async () => {
    const { spy, invoker } = createMockInvoker(async (command) => {
      if (command === 'vault_status') {
        return { provider: 'bw', status: 'locked' };
      }
      if (command === 'vault_unlock') {
        return { provider: 'bw', status: 'unlocked' };
      }
      if (command === 'vault_search') {
        return [
          {
            id: 'item-1',
            name: 'Grafana Admin',
            username: 'admin',
            uris: ['https://grafana.lan/login'],
            hasTotp: true,
          },
        ];
      }
      if (command === 'vault_copy_totp') {
        return { copied: true, expiresInSeconds: 30 };
      }
      if (command === 'vault_lock') {
        return { provider: 'bw', status: 'locked' };
      }
      return undefined;
    });

    const adapters = createTauriAdapters(invoker);

    expect(await adapters.vault.getStatus()).toEqual({ provider: 'bw', status: 'locked' });
    expect(await adapters.vault.unlock('hunter2')).toEqual({
      provider: 'bw',
      status: 'unlocked',
    });

    const items = await adapters.vault.search('grafana', 'https://grafana.lan/');
    expect(items).toHaveLength(1);
    expect(items[0]?.username).toBe('admin');

    expect(await adapters.vault.copyTotp('item-1')).toEqual({
      copied: true,
      expiresInSeconds: 30,
    });

    await adapters.vault.autofillService('svc-1', 'item-1');
    expect(await adapters.vault.lock()).toEqual({ provider: 'bw', status: 'locked' });

    expect(spy).toHaveBeenCalledWith('vault_unlock', { password: 'hunter2' });
    expect(spy).toHaveBeenCalledWith('vault_search', {
      query: 'grafana',
      urlHint: 'https://grafana.lan/',
    });
    expect(spy).toHaveBeenCalledWith('vault_copy_totp', { itemId: 'item-1' });
    expect(spy).toHaveBeenCalledWith('vault_autofill_service', {
      serviceId: 'svc-1',
      itemId: 'item-1',
    });
  });

  it('collects system metrics and persists JSONL metrics via Tauri IPC', async () => {
    const sampledAt = '2026-12-09T12:00:00.000Z';
    let jsonlBuffer = '';
    const { spy, invoker } = createMockInvoker(async (command, args) => {
      if (command === 'collect_system_metrics') {
        return {
          rssBytes: 64_000_000,
          cpuPercent: 1.25,
          processCount: 3,
          sampledAt,
        };
      }
      if (command === 'load_metrics_jsonl') {
        return jsonlBuffer;
      }
      if (command === 'append_metrics_jsonl') {
        jsonlBuffer += (args as { content: string }).content;
        return undefined;
      }
      if (command === 'compact_metrics_jsonl') {
        jsonlBuffer = (args as { content: string }).content;
        return undefined;
      }
      return undefined;
    });

    const adapters = createTauriAdapters(invoker);
    const sys = await adapters.systemMetrics.collectAppMetrics();
    expect(sys?.rssBytes).toBe(64_000_000);
    expect(sys?.sampledAt).toBe(sampledAt);

    await adapters.metricsStorage.appendEvents([
      {
        type: 'health',
        serviceId: 'svc-1',
        checkedAt: '2026-12-07T17:00:00.000Z',
        reachable: true,
        latencyMs: 11,
        dnsMs: 2,
        tcpMs: 9,
      },
    ]);
    const loaded = await adapters.metricsStorage.loadEvents();
    expect(loaded).toHaveLength(1);
    expect(spy).toHaveBeenCalledWith('collect_system_metrics', undefined);
    expect(spy).toHaveBeenCalledWith('load_metrics_jsonl', undefined);
  });
});
