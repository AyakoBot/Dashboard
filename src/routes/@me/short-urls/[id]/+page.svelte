<script lang="ts">
 import { afterNavigate } from '$app/navigation';
 import { page } from '$app/state';
 import Badge from '$lib/components/generic/Badge.svelte';
 import Timestamp from '$lib/components/generic/Timestamp.svelte';
 import makeRequest from '$lib/scripts/util/makeRequest';

 // The v3 route names the time usedAt; the route it replaces says timestamp.
 type GETUses = { usedAt?: number; timestamp?: number }[];
 const at = (use: GETUses[number]) => use.usedAt ?? use.timestamp ?? 0;

 let uses: Promise<GETUses> | null = $state(null);

 const fetchUsage = () => {
  const id = page.params?.id;
  if (!id) {
   uses = Promise.resolve([] as GETUses);
   return;
  }

  uses = makeRequest({ method: 'GET', path: '/@me/short-urls/:id/uses' }, { id }, fetch).then(
   (r) => {
    if (r) return r as GETUses;
    throw new Error('Unable to fetch usage data');
   }
  );
 };

 // afterNavigate also runs on mount, so this is the one fetch per opened link.
 afterNavigate(fetchUsage);

 const shortLink = $derived(page.params?.id ? `https://wzxy.org/${page.params.id}` : '');
</script>

<svelte:head>
 <title>Short URL Analytics · Ayako Dashboard</title>
</svelte:head>

<div class="space-y-4">
 <div class="flex flex-wrap items-center gap-2">
  <Badge text="Analytics" variant="info" icon="i-tabler-chart-line" />
  <Badge text={shortLink.replace('https://', '')} variant="neutral" />
 </div>

 {#await uses}
  <div class="flex items-center gap-2 text-sm text-paper-dim">
   <span class="i-tabler-loader-2 animate-spin" aria-hidden="true"></span>
   <span>Fetching usage…</span>
  </div>
 {:then history}
  {#if history?.length}
   <ol class="border-t border-line divide-y divide-line">
    {#each history.toSorted((a, b) => at(b) - at(a)) as use, index (index)}
     <li class="flex flex-wrap items-center justify-between gap-3 py-2.5">
      <span class="flex items-center gap-3">
       <span class="w-8 shrink-0 font-mono text-xs text-paper-faint">#{index + 1}</span>
       <Timestamp time={at(use)} />
      </span>
      <Timestamp time={at(use)} type="R" />
     </li>
    {/each}
   </ol>
  {:else}
   <p class="text-sm text-paper-dim">No visits recorded yet.</p>
  {/if}
 {:catch error}
  <p class="flex items-center gap-2 text-sm text-danger">
   <span class="i-tabler-alert-triangle" aria-hidden="true"></span>
   <span>{error.message}</span>
  </p>
 {/await}
</div>
