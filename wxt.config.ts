import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'wxt';

export default defineConfig({
  modules: ['@wxt-dev/module-svelte'],
  svelte: {
    vite: {
      dynamicCompileOptions({ filename }) {
        return filename.includes('node_modules') ? undefined : { runes: true };
      },
    },
  },
  vite: () => ({
    plugins: [tailwindcss()],
  }),
  manifest: ({ browser }) => ({
    name: 'TabDock',
    short_name: 'TabDock',
    description:
      'Unified single-tab workspace hub for self-hosted services and web UIs with live pinning and hibernation.',
    permissions: ['storage', 'declarativeNetRequest', 'tabs'],
    host_permissions: ['<all_urls>'],
    action: {
      default_title: 'TabDock',
    },
    ...(browser === 'firefox'
      ? {
          browser_specific_settings: {
            gecko: {
              id: 'tabdock@tabdock.local',
              strict_min_version: '128.0',
              data_collection_permissions: {
                required: ['none'],
              },
            },
          },
        }
      : {}),
  }),
});
