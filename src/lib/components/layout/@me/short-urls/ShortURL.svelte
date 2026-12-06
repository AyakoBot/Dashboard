<script lang="ts">
 import clsx from 'clsx';
 import { onDestroy } from 'svelte';

 interface ShortUrlRecord {
  id: string;
  forward: string;
  uses: number;
 }

 const { url, selected = false }: { url: ShortUrlRecord; selected?: boolean } = $props();

 const shortLink = $derived(`https://wzxy.org/${url.id}`);

 let slugCopied = $state(false);
 let targetCopied = $state(false);
 let slugTimeout: ReturnType<typeof setTimeout> | null = null;
 let targetTimeout: ReturnType<typeof setTimeout> | null = null;

 const clearTimers = () => {
  if (slugTimeout) clearTimeout(slugTimeout);
  if (targetTimeout) clearTimeout(targetTimeout);
  slugTimeout = null;
  targetTimeout = null;
 };

 const copyToClipboard = (value: string, type: 'slug' | 'target') => {
  navigator.clipboard.writeText(value).catch(() => null);

  if (type === 'slug') {
   slugCopied = true;
   if (slugTimeout) clearTimeout(slugTimeout);
   slugTimeout = setTimeout(() => {
    slugCopied = false;
    slugTimeout = null;
   }, 1200);
  }
  if (type === 'target') {
   targetCopied = true;
   if (targetTimeout) clearTimeout(targetTimeout);
   targetTimeout = setTimeout(() => {
    targetCopied = false;
    targetTimeout = null;
   }, 1200);
  }
 };

 const openExternal = (url: string) => {
  if (typeof window === 'undefined') return;
  window.open(url, '_blank', 'noopener');
 };

 const truncatedForward = $derived(url.forward.replace(/^https?:\/\//, '').replace(/^www\./, ''));

 onDestroy(clearTimers);
</script>

<div
 class={clsx(
  'py-4 transition-colors duration-120',
  selected && 'bg-plate-2 rounded-sm px-3 -mx-3'
 )}
>
 <div class="flex flex-wrap items-start justify-between gap-3">
  <div class="min-w-0 space-y-1.5">
   <button
    type="button"
    onclick={() => copyToClipboard(shortLink, 'slug')}
    class="focus-ring flex items-center gap-2 rounded-sm font-mono text-sm font-500 text-paper transition-colors duration-120 hover:text-accent-bright"
   >
    <span>{shortLink.replace('https://', '')}</span>
    <span
     class={clsx(slugCopied ? 'i-tabler-check text-success' : 'i-tabler-copy text-paper-faint')}
     aria-hidden="true"
    ></span>
   </button>
   <p class="max-w-60 truncate font-mono text-xs text-paper-dim">{truncatedForward}</p>
  </div>
  <p class="font-mono text-sm text-paper">
   {url.uses} <span class="text-paper-faint">uses</span>
  </p>
 </div>

 <div class="mt-3 flex flex-wrap items-center gap-2">
  <a
   class="btn-secondary h-8 px-3 text-sm"
   href={`/@me/short-urls/${url.id}`}
   data-sveltekit-preload-data="hover"
  >
   View Analytics
  </a>
  <button
   type="button"
   onclick={() => copyToClipboard(url.forward, 'target')}
   class="btn-ghost h-8 px-3 text-sm"
  >
   {targetCopied ? 'Copied Destination' : 'Copy Destination'}
  </button>
  <button type="button" onclick={() => openExternal(url.forward)} class="btn-link text-sm">
   Open Link
  </button>
  <button
   type="button"
   class="btn-danger-quiet h-8 px-3 text-sm opacity-45 cursor-not-allowed"
   title="URL deletion coming soon"
   aria-disabled="true"
  >
   Delete
  </button>
 </div>
</div>
