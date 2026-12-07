import { fireEvent, render, screen, waitFor } from '@testing-library/svelte';
import { describe, expect, it, vi } from 'vitest';
import type { WorkspaceAdapters } from '../src/core/ports';
import type { WorkspaceSnapshotV1 } from '../src/core/types';
import WorkspaceApp from '../src/ui/WorkspaceApp.svelte';

function createTestAdapters(initialSnapshot: WorkspaceSnapshotV1 | null = null) {
  let snapshot: WorkspaceSnapshotV1 | null = initialSnapshot;
  const openExternalTab = vi.fn(async () => {});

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
        return null;
      },
      openExternalTab,
      async focusOrOpenWorkspace() {},
    },
  };

  return { adapters, openExternalTab };
}

describe('WorkspaceApp', () => {
  it('adds a service through the non-overlapping form and mounts its iframe', async () => {
    const { adapters } = createTestAdapters();
    render(WorkspaceApp, { props: { adapters } });

    await screen.findByText('No active surface selected');
    await fireEvent.click(screen.getByRole('button', { name: 'Add First Service' }));

    await fireEvent.input(screen.getByLabelText('Display Name'), {
      target: { value: 'Home Assistant' },
    });
    await fireEvent.input(screen.getByLabelText('Service URL'), {
      target: { value: 'http://192.168.1.20:8123' },
    });

    await fireEvent.click(screen.getByRole('button', { name: /Save & Open/i }));

    await waitFor(() => {
      const iframe = screen.getByTitle('Home Assistant');
      expect(iframe.getAttribute('src')).toBe('http://192.168.1.20:8123/');
    });
  });

  it('shows an inline banner for openMode tab services and opens native tab on click', async () => {
    const now = '2026-12-07T15:00:00.000Z';
    const { adapters, openExternalTab } = createTestAdapters({
      version: 1,
      groups: [{ id: 'group-tools', name: 'Web & Tools', collapsed: false, order: 0 }],
      services: [
        {
          id: 'svc-auth',
          groupId: 'group-tools',
          name: 'Authelia',
          url: 'https://auth.example.com/',
          pinned: false,
          openMode: 'tab',
          sleepPolicy: 'idle',
          createdAt: now,
          updatedAt: now,
        },
      ],
      activeServiceId: 'svc-auth',
      updatedAt: now,
    });

    render(WorkspaceApp, { props: { adapters } });

    await screen.findByText('Opens in external browser tab');
    expect(screen.queryByTitle('Authelia')).toBeNull();

    await fireEvent.click(screen.getByRole('button', { name: 'Open in Browser Tab' }));
    expect(openExternalTab).toHaveBeenCalledWith('https://auth.example.com/');
  });

  it('shows a non-overlapping inline alert banner when an iframe fails to embed and allows switching to tab mode', async () => {
    const now = '2026-12-07T15:00:00.000Z';
    const { adapters } = createTestAdapters({
      version: 1,
      groups: [{ id: 'group-homelab', name: 'Homelab', collapsed: false, order: 0 }],
      services: [
        {
          id: 'svc-proxmox',
          groupId: 'group-homelab',
          name: 'Proxmox',
          url: 'https://192.168.1.10:8006/',
          pinned: false,
          openMode: 'embed',
          sleepPolicy: 'idle',
          createdAt: now,
          updatedAt: now,
        },
      ],
      activeServiceId: 'svc-proxmox',
      updatedAt: now,
    });

    render(WorkspaceApp, { props: { adapters } });

    const iframe = await screen.findByTitle('Proxmox');
    await fireEvent.error(iframe);

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain('Failed to load inside an embedded frame');

    await fireEvent.click(screen.getByRole('button', { name: 'Use Tab Mode' }));

    await screen.findByText('Opens in external browser tab');
    expect(screen.queryByTitle('Proxmox')).toBeNull();
  });

  it('edits an existing service in-stage without overlapping the surface', async () => {
    const now = '2026-12-07T15:00:00.000Z';
    const { adapters } = createTestAdapters({
      version: 1,
      groups: [
        { id: 'group-homelab', name: 'Homelab', collapsed: false, order: 0 },
        { id: 'group-tools', name: 'Web & Tools', collapsed: false, order: 1 },
      ],
      services: [
        {
          id: 'svc-grafana',
          groupId: 'group-homelab',
          name: 'Grafana',
          url: 'http://192.168.1.10:3000/',
          pinned: false,
          openMode: 'embed',
          sleepPolicy: 'idle',
          createdAt: now,
          updatedAt: now,
        },
      ],
      activeServiceId: 'svc-grafana',
      updatedAt: now,
    });

    render(WorkspaceApp, { props: { adapters } });

    await screen.findByTitle('Grafana');
    await fireEvent.click(screen.getByRole('button', { name: 'Edit Grafana' }));

    expect(screen.getByRole('heading', { name: 'Edit Service' })).toBeTruthy();
    expect(screen.queryByTitle('Grafana')).toBeNull();

    await fireEvent.input(screen.getByLabelText('Display Name'), {
      target: { value: 'Grafana Ops' },
    });
    await fireEvent.click(screen.getByRole('button', { name: 'Save Changes' }));

    await waitFor(() => {
      expect(screen.getByTitle('Grafana Ops')).toBeTruthy();
    });
  });

  it('reorders groups from the sidebar and configures idle auto-sleep in settings', async () => {
    const now = '2026-12-07T15:00:00.000Z';
    const { adapters } = createTestAdapters({
      version: 1,
      groups: [
        { id: 'group-homelab', name: 'Homelab', collapsed: false, order: 0 },
        { id: 'group-tools', name: 'Web & Tools', collapsed: false, order: 1 },
      ],
      services: [],
      activeServiceId: null,
      updatedAt: now,
    });

    render(WorkspaceApp, { props: { adapters } });

    await screen.findByRole('button', { name: 'Move Web & Tools up' });
    await fireEvent.click(screen.getByRole('button', { name: 'Move Web & Tools up' }));

    const groupHeaders = screen.getAllByRole('group');
    expect(groupHeaders[0]?.getAttribute('aria-label')).toBe('Web & Tools group');
    expect(groupHeaders[1]?.getAttribute('aria-label')).toBe('Homelab group');

    await fireEvent.click(screen.getByRole('button', { name: 'Workspace settings' }));
    const select = (await screen.findByLabelText('Idle Auto-Sleep timeout')) as HTMLSelectElement;
    await fireEvent.change(select, { target: { value: '30' } });

    await screen.findByText('Unpinned surfaces will sleep after 30 minutes of inactivity.');
  });
});
