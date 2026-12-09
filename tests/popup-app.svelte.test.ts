import { fireEvent, render, screen, waitFor } from '@testing-library/svelte';
import { describe, expect, it, vi } from 'vitest';
import type { CapturedTabInfo, WorkspaceAdapters } from '../src/core/ports';
import type { WorkspaceSnapshotV1 } from '../src/core/types';
import PopupApp from '../src/ui/PopupApp.svelte';

function createPopupTestAdapters(openTabs: CapturedTabInfo[]) {
  let snapshot: WorkspaceSnapshotV1 | null = null;
  const focusOrOpenWorkspace = vi.fn(async () => {});

  const adapters: WorkspaceAdapters = {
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
      focusOrOpenWorkspace,
    },
    framePolicy: {
      async syncOrigins() {},
    },
    tabCapture: {
      async getActiveTab() {
        return openTabs[0] ?? null;
      },
      async listWindowTabs() {
        return openTabs;
      },
      async closeTabs() {},
    },
  };

  return { adapters, focusOrOpenWorkspace, getSnapshot: () => snapshot };
}

describe('PopupApp', () => {
  it('displays open tab summary, saves active tab, and focuses workspace on click', async () => {
    const { adapters, focusOrOpenWorkspace, getSnapshot } = createPopupTestAdapters([
      { id: 101, title: 'Grafana', url: 'https://grafana.lan/' },
      { id: 102, title: 'Portainer', url: 'http://192.168.1.10:9000/' },
    ]);

    render(PopupApp, { props: { adapters } });

    await screen.findByText('TabDock');
    await waitFor(() => {
      expect(screen.getByText('Grafana')).toBeTruthy();
      expect(screen.getByText('0 services · 2 open tabs')).toBeTruthy();
    });

    await fireEvent.click(screen.getByRole('button', { name: 'Save Tab' }));
    await waitFor(() => {
      expect(getSnapshot()?.services.length).toBe(1);
      expect(getSnapshot()?.services[0]?.url).toBe('https://grafana.lan/');
    });

    await fireEvent.click(screen.getByRole('button', { name: 'Open Workspace' }));
    expect(focusOrOpenWorkspace).toHaveBeenCalledTimes(1);
  });
});
