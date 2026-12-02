import { mount } from 'svelte';
import { createExtensionAdapters } from '../../src/adapters/extension';
import '../../src/ui/app.css';
import WorkspaceApp from '../../src/ui/WorkspaceApp.svelte';

const target = document.getElementById('app');
if (target) {
  mount(WorkspaceApp, {
    target,
    props: {
      adapters: createExtensionAdapters(),
    },
  });
}
