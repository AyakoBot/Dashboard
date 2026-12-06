<script lang="ts">
 import { page } from '$app/state';
 import clsx from 'clsx';

 const { text, href, active = false }: { text: string; href: string; active?: boolean } = $props();

 const isActive = $derived(page.url?.pathname.startsWith(href) || active);
</script>

<a
 {href}
 data-sveltekit-preload-data
 data-sveltekit-keepfocus
 data-sveltekit-replacestate
 aria-current={isActive ? 'page' : undefined}
 class={clsx(
  'relative flex w-full items-center rounded-sm px-3 py-1.5 text-sm transition-colors duration-120 focus-ring',
  isActive ? 'bg-plate-3 text-paper' : 'text-paper-dim hover:bg-plate-3 hover:text-paper'
 )}
>
 {#if isActive}
  <span
   class="absolute left-1 top-1/2 h-4 w-1 -translate-y-1/2 rounded-full bg-accent"
   aria-hidden="true"
  ></span>
 {/if}
 {text}
</a>
