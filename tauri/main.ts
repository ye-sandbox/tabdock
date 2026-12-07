import { mount } from 'svelte';
import { createTauriAdapters } from '../src/adapters/tauri';
import '../src/ui/app.css';
import WorkspaceApp from '../src/ui/WorkspaceApp.svelte';

const target = document.getElementById('app');
if (target) {
  mount(WorkspaceApp, {
    target,
    props: {
      adapters: createTauriAdapters(),
    },
  });
}
