<script lang="ts">
  import { untrack } from 'svelte';
  import { subscribeTabDockLocale } from '../core/i18n';
  import type { CapturedTabInfo, WorkspaceAdapters } from '../core/ports';
  import { setTabDockStore } from '../core/workspace.svelte';
  import PopupView from './components/popup/PopupView.svelte';
  import {
    buildSaveTabDraft,
    collectClosableTabIds,
    resolveSelectedGroupId,
    type PopupFeedback,
  } from './components/popup/popupModel';

  type Props = {
    adapters: WorkspaceAdapters;
  };

  let { adapters }: Props = $props();
  const store = setTabDockStore(untrack(() => adapters));

  let loading = $state(true);
  let busy = $state(false);
  let activeTab = $state<CapturedTabInfo | null>(null);
  let windowTabs = $state<CapturedTabInfo[]>([]);
  let selectedGroupIdOverride = $state('');
  const selectedGroupId = $derived(resolveSelectedGroupId(store.groups, selectedGroupIdOverride));
  let closeAfterCapture = $state(false);
  let feedback = $state<PopupFeedback | null>(null);

  async function hydrateTabs() {
    if (!adapters.tabCapture) {
      activeTab = null;
      windowTabs = [];
      return;
    }
    const [tab, tabs] = await Promise.all([
      adapters.tabCapture.getActiveTab(),
      adapters.tabCapture.listWindowTabs(),
    ]);
    activeTab = tab;
    windowTabs = tabs;
  }

  $effect(() => {
    const unsubLocale = subscribeTabDockLocale((next) => {
      store.locale = next;
    });
    let active = true;
    untrack(() => {
      loading = true;
      void Promise.all([store.load(), hydrateTabs()])
        .catch((err) => {
          if (!active) return;
          feedback = {
            tone: 'error',
            message: err instanceof Error ? err.message : store.t.popup.inspectError,
          };
        })
        .finally(() => {
          if (active) loading = false;
        });
    });
    return () => {
      active = false;
      unsubLocale();
    };
  });

  async function handleOpenWorkspace() {
    feedback = null;
    try {
      await adapters.externalNavigation.focusOrOpenWorkspace();
    } catch (err) {
      feedback = {
        tone: 'error',
        message: err instanceof Error ? err.message : store.t.popup.openWorkspaceError,
      };
    }
  }

  async function handleSaveTab() {
    if (!activeTab || !selectedGroupId || busy || loading) return;
    busy = true;
    feedback = null;
    try {
      const draft = buildSaveTabDraft(activeTab, selectedGroupId, store.defaultOpenMode);
      await store.addService(draft);
      feedback = { tone: 'success', message: store.t.popup.savedFeedback(draft.name) };
    } catch (err) {
      feedback = {
        tone: 'error',
        message: err instanceof Error ? err.message : store.t.popup.saveError,
      };
    } finally {
      busy = false;
    }
  }

  async function handleCaptureAll() {
    const tabCapture = adapters.tabCapture;
    if (!tabCapture || windowTabs.length === 0 || !selectedGroupId || busy || loading) return;
    busy = true;
    feedback = null;
    try {
      const result = await store.captureTabsToGroup({
        groupId: selectedGroupId,
        tabs: windowTabs,
      });
      let closedCount = 0;
      if (closeAfterCapture && result.added.length > 0) {
        const closableIds = collectClosableTabIds(windowTabs);
        if (closableIds.length > 0) {
          await tabCapture.closeTabs(closableIds);
          closedCount = closableIds.length;
        }
        await hydrateTabs();
      }
      feedback = {
        tone: 'success',
        message: store.t.popup.capturedFeedback(
          result.added.length,
          result.group.name,
          closedCount
        ),
      };
    } catch (err) {
      feedback = {
        tone: 'error',
        message: err instanceof Error ? err.message : store.t.popup.captureError,
      };
    } finally {
      busy = false;
    }
  }
</script>

<PopupView
  locale={store.locale}
  servicesCount={store.services.length}
  openTabsCount={windowTabs.length}
  {loading}
  {busy}
  {activeTab}
  groups={store.groups}
  {selectedGroupId}
  {closeAfterCapture}
  {feedback}
  onOpenWorkspace={handleOpenWorkspace}
  onSelectGroup={(groupId) => (selectedGroupIdOverride = groupId)}
  onToggleCloseAfterCapture={() => (closeAfterCapture = !closeAfterCapture)}
  onSaveTab={handleSaveTab}
  onCaptureAll={handleCaptureAll}
/>
