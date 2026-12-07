import { fireEvent, render, screen, waitFor } from '@testing-library/svelte';
import { describe, expect, it, vi } from 'vitest';
import type { CapturedTabInfo, WorkspaceAdapters } from '../src/core/ports';
import type { WorkspaceSnapshotV1 } from '../src/core/types';
import PopupApp from '../src/ui/PopupApp.svelte';

function createPopupTestAdapters(openTabs: CapturedTabInfo[]) {
  let snapshot: WorkspaceSnapshotV1 | null = null;
  const callOrder: string[] = [];
  const closeTabs = vi.fn(async (tabIds: number[]) => {
    callOrder.push(`close:${tabIds.join(',')}`);
  });
  const focusOrOpenWorkspace = vi.fn(async () => {
    callOrder.push('focusOrOpenWorkspace');
  });

  const adapters: WorkspaceAdapters = {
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
        return openTabs[0] ?? null;
      },
      async listWindowTabs() {
        return openTabs;
      },
      closeTabs,
      async openExternalTab() {},
      focusOrOpenWorkspace,
    },
  };

  return {
    adapters,
    closeTabs,
    focusOrOpenWorkspace,
    getSnapshot: () => snapshot,
    getCallOrder: () => callOrder,
  };
}

describe('PopupApp', () => {
  it('captures all open window tabs into a new TabDock group and closes them after focusing workspace', async () => {
    const { adapters, closeTabs, focusOrOpenWorkspace, getSnapshot, getCallOrder } =
      createPopupTestAdapters([
        { id: 101, title: 'Grafana', url: 'https://grafana.lan/' },
        { id: 102, title: 'Portainer', url: 'http://192.168.1.10:9000/' },
      ]);

    render(PopupApp, { props: { adapters } });

    await screen.findByText('2 open');

    const groupSelect = screen.getByLabelText('Capture target group') as HTMLSelectElement;
    await fireEvent.change(groupSelect, { target: { value: '__new__' } });

    await fireEvent.click(screen.getByRole('button', { name: 'Send All Open Tabs to Group' }));
    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain('Enter a name for the new group.');

    await fireEvent.input(screen.getByLabelText('New group name'), {
      target: { value: 'Homelab Session' },
    });
    await fireEvent.click(screen.getByRole('button', { name: 'Send All Open Tabs to Group' }));

    await waitFor(() => {
      expect(screen.getByRole('status').textContent).toBe('Sent 2 tabs to Homelab Session.');
    });

    expect(focusOrOpenWorkspace).toHaveBeenCalledTimes(1);
    expect(closeTabs).toHaveBeenCalledWith([101, 102]);
    expect(getCallOrder()).toEqual(['focusOrOpenWorkspace', 'close:101,102']);

    const saved = getSnapshot();
    expect(saved?.groups.some((g) => g.name === 'Homelab Session')).toBe(true);
    expect(saved?.services).toHaveLength(2);
  });
});
