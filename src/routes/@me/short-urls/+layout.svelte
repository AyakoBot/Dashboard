<script lang="ts">
 import { page } from '$app/state';
 import Card from '$lib/components/generic/Card.svelte';
 import { type Snippet } from 'svelte';
 import type { LayoutServerData } from './$types';
 import ShortUrl from '$lib/components/layout/@me/short-urls/ShortURL.svelte';

 const { data, children }: { data: LayoutServerData; children: Snippet } = $props();
 const urls = $derived(data.shortURLs ?? []);
 const selectedId = $derived(page.params?.id ?? null);
 const totalUses = $derived(urls.reduce((acc, item) => acc + (item.uses ?? 0), 0));
 const avgUses = $derived(urls.length ? Math.round(totalUses / urls.length) : 0);
 const topUrl = $derived(urls.toSorted((a, b) => b.uses - a.uses)[0]);
</script>

<svelte:head>
 <title>Short URLs · Ayako Dashboard</title>
</svelte:head>

<div class="p-6 lg:p-10">
 <div class="mx-auto max-w-4xl space-y-10">
  <header>
   <p class="font-mono text-xs uppercase tracking-wide text-accent">PERSONAL · SHORT URLS</p>
   <h1 class="font-display text-2xl font-700 tracking-tight text-paper mt-1">Short URLs</h1>
   <p class="text-paper-dim mt-2 max-w-prose">
    Manage your personal short URLs, review their usage, and inspect visit history without leaving
    the dashboard.
   </p>
  </header>

  <section class="grid items-start gap-6 lg:grid-cols-[1.2fr_0.8fr]">
   <Card title="Your Short Links" description="Copy-ready links with quick access to analytics">
    <div class="space-y-5">
     <div class="flex flex-wrap gap-x-6 gap-y-2" aria-label="Short URL summary">
      <p class="flex items-baseline gap-2 text-sm">
       <span class="section-label">Active Links</span>
       <span class="font-mono text-paper">{urls.length}</span>
      </p>
      <p class="flex items-baseline gap-2 text-sm">
       <span class="section-label">Total Uses</span>
       <span class="font-mono text-paper">{totalUses}</span>
      </p>
      <p class="flex items-baseline gap-2 text-sm">
       <span class="section-label">Average Uses</span>
       <span class="font-mono text-paper">{avgUses}</span>
      </p>
     </div>

     {#if topUrl}
      <p class="flex flex-wrap items-baseline gap-2 text-sm">
       <span class="section-label">Top performer</span>
       <span class="font-mono text-paper-dim">wzxy.org/{topUrl.id} · {topUrl.uses} uses</span>
      </p>
     {/if}

     {#if urls.length}
      <div class="border-t border-line divide-y divide-line">
       {#each urls as url (url.id)}
        <ShortUrl {url} selected={selectedId === url.id} />
       {/each}
      </div>
     {:else}
      <p class="border-t border-line pt-4 text-sm text-paper-dim">
       No short links yet. Contact the Ayako team to enable URL shortening for your account.
      </p>
     {/if}
    </div>
   </Card>

   <Card
    title={selectedId ? 'Usage Analytics' : 'Select a Link'}
    description={selectedId
     ? 'Detailed usage timeline for the selected short URL'
     : 'Choose a short link from the list to inspect its usage history'}
   >
    {#if selectedId}
     {@render children()}
    {:else}
     <div class="space-y-3 text-sm text-paper-dim">
      <p>Select a short link to view recent visits, timestamps, and relative usage.</p>
      <p class="text-paper-faint">
       Pro tip: keep these analytics open while sharing your link to spot new hits in real time.
      </p>
     </div>
    {/if}
   </Card>
  </section>
 </div>
</div>
