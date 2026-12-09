import { fireEvent, render, screen, waitFor } from '@testing-library/svelte';
import { describe, expect, it, vi } from 'vitest';
import type { SurfaceHostAdapter, VaultAdapter, WorkspaceAdapters } from '../src/core/ports';
import type { WorkspaceSnapshotV1 } from '../src/core/types';
import WorkspaceApp from '../src/ui/WorkspaceApp.svelte';

function createTestAdapters(
  initialSnapshot: WorkspaceSnapshotV1 | null = null,
  surfaceHost?: SurfaceHostAdapter,
  vault?: VaultAdapter
): WorkspaceAdapters {
  let snapshot: WorkspaceSnapshotV1 | null = initialSnapshot;

  return {
    storage: {
      async load() {
        return snapshot;
      },
      async save(next) {
        snapshot = next;
      },
    },
    externalNavigation: {
      async openExternalTab() {},
      async focusOrOpenWorkspace() {},
    },
    framePolicy: {
      async syncOrigins() {},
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
    ...(surfaceHost ? { surfaceHost } : {}),
    ...(vault ? { vault } : {}),
  };
}

describe('WorkspaceApp', () => {
  it('renders sidebar groups, iframe stage, and non-overlapping stage modes in extension mode', async () => {
    const now = '2026-12-07T15:00:00.000Z';
    const adapters = createTestAdapters({
      version: 1,
      groups: [{ id: 'group-homelab', name: 'Homelab', collapsed: false, order: 0 }],
      services: [
        {
          id: 'svc-grafana',
          groupId: 'group-homelab',
          name: 'Grafana',
          url: 'https://grafana.lan/',
          pinned: true,
          openMode: 'embed',
          sleepPolicy: 'never',
          createdAt: now,
          updatedAt: now,
        },
      ],
      activeServiceId: 'svc-grafana',
      updatedAt: now,
    });

    render(WorkspaceApp, { props: { adapters } });

    await screen.findByText('Homelab');
    await waitFor(() => {
      const iframe = screen.getByTitle('Grafana') as HTMLIFrameElement;
      expect(iframe.src).toBe('https://grafana.lan/');
    });

    // Switching to Settings hides the surface stage (non-overlapping invariant)
    await fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
    await screen.findByText('Lifecycle & Health Automation');
    expect(screen.queryByTitle('Grafana')).toBeNull();

    await fireEvent.click(screen.getByRole('button', { name: 'Back to stage' }));
    await waitFor(() => {
      expect(screen.getByTitle('Grafana')).toBeTruthy();
    });
  });

  it('wires TauriSurfaceHostAdapter open, hide, and close lifecycle without overlapping stages', async () => {
    const now = '2026-12-07T15:00:00.000Z';
    const surfaceHost: SurfaceHostAdapter = {
      openSurface: vi.fn(async () => {}),
      focusSurface: vi.fn(async () => {}),
      hideSurface: vi.fn(async () => {}),
      closeSurface: vi.fn(async () => {}),
    };

    const originalGetRect = HTMLElement.prototype.getBoundingClientRect;
    HTMLElement.prototype.getBoundingClientRect = () =>
      ({
        left: 288,
        top: 0,
        width: 992,
        height: 840,
        right: 1280,
        bottom: 840,
        x: 288,
        y: 0,
        toJSON: () => ({}),
      }) as DOMRect;

    try {
      const adapters = createTestAdapters(
        {
          version: 1,
          groups: [{ id: 'group-homelab', name: 'Homelab', collapsed: false, order: 0 }],
          services: [
            {
              id: 'svc-grafana',
              groupId: 'group-homelab',
              name: 'Grafana',
              url: 'https://grafana.lan/',
              pinned: false,
              openMode: 'embed',
              sleepPolicy: 'idle',
              createdAt: now,
              updatedAt: now,
            },
          ],
          activeServiceId: 'svc-grafana',
          updatedAt: now,
        },
        surfaceHost
      );

      render(WorkspaceApp, { props: { adapters } });

      await waitFor(() => {
        expect(surfaceHost.openSurface).toHaveBeenCalledWith(
          'svc-grafana',
          'https://grafana.lan/',
          {
            x: 288,
            y: 0,
            width: 992,
            height: 840,
          }
        );
      });

      // Opening Add Service hides the active child WebView
      await fireEvent.click(screen.getByRole('button', { name: 'Add Service' }));
      await waitFor(() => {
        expect(surfaceHost.hideSurface).toHaveBeenCalledWith('svc-grafana');
      });

      // Sleeping the service closes the child WebView
      await fireEvent.click(screen.getByRole('button', { name: 'Sleep Grafana' }));
      await waitFor(() => {
        expect(surfaceHost.closeSurface).toHaveBeenCalledWith('svc-grafana');
      });
    } finally {
      HTMLElement.prototype.getBoundingClientRect = originalGetRect;
    }
  });

  it('opens VaultPanel without overlapping child WebView, copies TOTP, and autofills active service', async () => {
    const now = '2026-12-07T15:00:00.000Z';
    const surfaceHost: SurfaceHostAdapter = {
      openSurface: vi.fn(async () => {}),
      focusSurface: vi.fn(async () => {}),
      hideSurface: vi.fn(async () => {}),
      closeSurface: vi.fn(async () => {}),
    };
    const vault: VaultAdapter = {
      getStatus: vi.fn(async () => ({ provider: 'bw', status: 'locked' }) as const),
      unlock: vi.fn(async () => ({ provider: 'bw', status: 'unlocked' }) as const),
      lock: vi.fn(async () => ({ provider: 'bw', status: 'locked' }) as const),
      search: vi.fn(async () => [
        {
          id: 'item-grafana',
          name: 'Grafana Login',
          username: 'admin',
          uris: ['https://grafana.lan/login'],
          hasTotp: true,
        },
      ]),
      copyTotp: vi.fn(async () => ({ copied: true, expiresInSeconds: 30 })),
      autofillService: vi.fn(async () => {}),
    };

    const originalGetRect = HTMLElement.prototype.getBoundingClientRect;
    HTMLElement.prototype.getBoundingClientRect = () =>
      ({
        left: 288,
        top: 0,
        width: 992,
        height: 840,
        right: 1280,
        bottom: 840,
        x: 288,
        y: 0,
        toJSON: () => ({}),
      }) as DOMRect;

    try {
      const adapters = createTestAdapters(
        {
          version: 1,
          groups: [{ id: 'group-homelab', name: 'Homelab', collapsed: false, order: 0 }],
          services: [
            {
              id: 'svc-grafana',
              groupId: 'group-homelab',
              name: 'Grafana',
              url: 'https://grafana.lan/',
              pinned: false,
              openMode: 'embed',
              sleepPolicy: 'idle',
              createdAt: now,
              updatedAt: now,
            },
          ],
          activeServiceId: 'svc-grafana',
          updatedAt: now,
        },
        surfaceHost,
        vault
      );

      render(WorkspaceApp, { props: { adapters } });

      await waitFor(() => {
        expect(surfaceHost.openSurface).toHaveBeenCalledWith(
          'svc-grafana',
          'https://grafana.lan/',
          expect.objectContaining({ width: 992, height: 840 })
        );
      });

      // Opening Vault hides the active child WebView
      await fireEvent.click(screen.getByTitle('Bitwarden / rbw Vault'));
      await waitFor(() => {
        expect(surfaceHost.hideSurface).toHaveBeenCalledWith('svc-grafana');
      });

      const masterInput = await screen.findByLabelText('Master Password');
      await fireEvent.input(masterInput, { target: { value: 'secret-pass' } });
      await fireEvent.click(screen.getByRole('button', { name: 'Unlock Vault' }));

      await screen.findByText('Grafana Login');
      expect(vault.unlock).toHaveBeenCalledWith('secret-pass');
      expect(vault.search).toHaveBeenCalledWith('grafana.lan', 'https://grafana.lan/');

      await fireEvent.click(screen.getByRole('button', { name: 'Copy TOTP' }));
      const totpMatches = await screen.findAllByText(
        'Copied TOTP code for Grafana Login (expires in 30s).'
      );
      expect(totpMatches.length).toBeGreaterThanOrEqual(1);
      expect(vault.copyTotp).toHaveBeenCalledWith('item-grafana');

      await fireEvent.click(screen.getByRole('button', { name: 'Autofill Grafana' }));
      await waitFor(() => {
        expect(vault.autofillService).toHaveBeenCalledWith('svc-grafana', 'item-grafana');
      });
      // Returns to surface stage after autofill
      await screen.findByText('Native WebView active for Grafana');
    } finally {
      HTMLElement.prototype.getBoundingClientRect = originalGetRect;
    }
  });

  it('coalesces redundant stageBounds updates and hides surface when modal opens', async () => {
    const now = '2026-12-07T15:00:00.000Z';
    const surfaceHost: SurfaceHostAdapter = {
      openSurface: vi.fn(async () => {}),
      focusSurface: vi.fn(async () => {}),
      hideSurface: vi.fn(async () => {}),
      closeSurface: vi.fn(async () => {}),
    };

    let rectWidth = 992;
    const originalGetRect = HTMLElement.prototype.getBoundingClientRect;
    HTMLElement.prototype.getBoundingClientRect = () =>
      ({
        left: 288,
        top: 0,
        width: rectWidth,
        height: 840,
        right: 288 + rectWidth,
        bottom: 840,
        x: 288,
        y: 0,
        toJSON: () => ({}),
      }) as DOMRect;

    try {
      const adapters = createTestAdapters(
        {
          version: 1,
          groups: [{ id: 'group-homelab', name: 'Homelab', collapsed: false, order: 0 }],
          services: [
            {
              id: 'svc-grafana',
              groupId: 'group-homelab',
              name: 'Grafana',
              url: 'https://grafana.lan/',
              pinned: false,
              openMode: 'embed',
              sleepPolicy: 'idle',
              createdAt: now,
              updatedAt: now,
            },
          ],
          activeServiceId: 'svc-grafana',
          updatedAt: now,
        },
        surfaceHost
      );

      render(WorkspaceApp, { props: { adapters } });

      await waitFor(() => {
        expect(surfaceHost.openSurface).toHaveBeenCalledTimes(1);
      });

      // Redundant resize with identical bounds does not trigger another openSurface IPC call
      window.dispatchEvent(new Event('resize'));
      await new Promise((resolve) => requestAnimationFrame(() => resolve(undefined)));
      expect(surfaceHost.openSurface).toHaveBeenCalledTimes(1);

      // Multiple same-frame resizes coalesce into one openSurface IPC call with the latest bounds
      rectWidth = 1040;
      window.dispatchEvent(new Event('resize'));
      rectWidth = 1120;
      window.dispatchEvent(new Event('resize'));

      await waitFor(() => {
        expect(surfaceHost.openSurface).toHaveBeenCalledTimes(2);
      });
      expect(surfaceHost.openSurface).toHaveBeenLastCalledWith(
        'svc-grafana',
        'https://grafana.lan/',
        {
          x: 288,
          y: 0,
          width: 1120,
          height: 840,
        }
      );

      // Opening GroupSettingsModal hides the surface; pressing Escape closes it and re-opens surface
      await fireEvent.click(screen.getByRole('button', { name: 'Category settings for Homelab' }));
      await screen.findByRole('dialog');
      await waitFor(() => {
        expect(surfaceHost.hideSurface).toHaveBeenCalledWith('svc-grafana');
      });

      await fireEvent.keyDown(window, { key: 'Escape' });
      await waitFor(() => {
        expect(screen.queryByRole('dialog')).toBeNull();
        expect(surfaceHost.openSurface).toHaveBeenCalledTimes(3);
      });
    } finally {
      HTMLElement.prototype.getBoundingClientRect = originalGetRect;
    }
  });
});
