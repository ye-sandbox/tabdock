import { fireEvent, render, screen, waitFor } from '@testing-library/svelte';
import { describe, expect, it } from 'vitest';
import type { WorkspaceAdapters } from '../src/core/ports';
import type { WorkspaceSnapshotV1 } from '../src/core/types';
import WorkspaceApp from '../src/ui/WorkspaceApp.svelte';

function createTestAdapters(): WorkspaceAdapters {
  let snapshot: WorkspaceSnapshotV1 | null = null;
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
      async openExternalTab() {},
      async focusOrOpenWorkspace() {},
    },
  };
}

describe('WorkspaceApp', () => {
  it('adds a service through the non-overlapping form and mounts its iframe', async () => {
    render(WorkspaceApp, { props: { adapters: createTestAdapters() } });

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
});
