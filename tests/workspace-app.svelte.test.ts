import { render, screen, waitFor } from '@testing-library/svelte';
import { describe, expect, it } from 'vitest';
import type { WorkspaceAdapters } from '../src/core/ports';
import type { WorkspaceSnapshotV1 } from '../src/core/types';
import WorkspaceApp from '../src/ui/WorkspaceApp.svelte';

function createTestAdapters(initialSnapshot: WorkspaceSnapshotV1 | null = null): WorkspaceAdapters {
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
      async openExternalTab() {},
      async focusOrOpenWorkspace() {},
    },
  };
}

describe('WorkspaceApp placeholder', () => {
  it('loads TabDockStore and renders workspace summary', async () => {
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

    await screen.findByText('TabDock Workspace');
    await waitFor(() => {
      expect(screen.getByText('Ready')).toBeTruthy();
      expect(screen.getByText('Grafana')).toBeTruthy();
    });
  });
});
