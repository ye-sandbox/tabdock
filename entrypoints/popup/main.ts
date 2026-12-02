import { mount } from 'svelte';
import { createExtensionAdapters } from '../../src/adapters/extension';
import '../../src/ui/app.css';
import PopupApp from '../../src/ui/PopupApp.svelte';

const target = document.getElementById('app');
if (target) {
  mount(PopupApp, {
    target,
    props: {
      adapters: createExtensionAdapters(),
    },
  });
}
