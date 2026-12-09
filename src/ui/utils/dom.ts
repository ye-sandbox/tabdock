/**
 * Svelte 5 `{@attach}` callback that focuses an element when mounted.
 */
export function focusOnMount(el: HTMLElement): void {
  el.focus();
}
