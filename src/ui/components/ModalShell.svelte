<script lang="ts">
  import { untrack, type Snippet } from 'svelte';
  import { getTabDockStore } from '../../core/workspace.svelte';

  type Props = {
    open: boolean;
    labelledBy: string;
    maxWidthClass?: string;
    onClose: () => void;
    children: Snippet;
  };

  let { open, labelledBy, maxWidthClass = 'max-w-md', onClose, children }: Props = $props();
  const store = getTabDockStore();

  $effect(() => {
    if (!open) return;
    untrack(() => store.pushModal());
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      event.stopPropagation();
      onClose();
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => {
      untrack(() => store.popModal());
      window.removeEventListener('keydown', onKeyDown, true);
    };
  });
</script>

{#if open}
  <div
    role="presentation"
    class="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
    onmousedown={(e) => {
      if (e.target === e.currentTarget) onClose();
    }}
  >
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={labelledBy}
      class={`w-full ${maxWidthClass} rounded-card bg-surface border border-border shadow-card p-6 flex flex-col gap-5`}
    >
      {@render children()}
    </div>
  </div>
{/if}
