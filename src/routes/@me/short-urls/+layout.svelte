<script lang="ts">
 import { invalidateAll } from '$app/navigation';
 import { page } from '$app/state';
 import { PUBLIC_FORWARD } from '$env/static/public';
 import PersonalRows from '$lib/components/design/PersonalRows.svelte';
 import Card from '$lib/components/generic/Card.svelte';
 import { type Snippet } from 'svelte';
 import type { LayoutData } from './$types';
 import ShortUrl from '$lib/components/layout/@me/short-urls/ShortURL.svelte';

 const { data, children }: { data: LayoutData; children: Snippet } = $props();
 const urls = $derived(data.shortURLs ?? []);
 const selectedId = $derived(page.params?.id ?? null);
 const totalUses = $derived(urls.reduce((acc, item) => acc + (item.uses ?? 0), 0));
 const avgUses = $derived(urls.length ? Math.round(totalUses / urls.length) : 0);
 const topUrl = $derived(urls.toSorted((a, b) => b.uses - a.uses)[0]);

 let forward = $state('');
 let creating = $state(false);
 let notice = $state('');
 const create = async (event: SubmitEvent) => {
  event.preventDefault();
  creating = true;
  notice = '';
  const res = await fetch(PUBLIC_FORWARD, {
   method: 'POST',
   headers: { 'Content-Type': 'application/json' },
   body: JSON.stringify({ method: 'POST', path: '/@me/short-urls', body: { forward: forward.trim() } })
  }).catch(() => null);
  const body = (await res?.json().catch(() => null)) as { id?: string; message?: string } | null;

  if (res?.ok && body?.id) {
   forward = '';
   await invalidateAll();
  } else notice = body?.message || 'The short link could not be created. Try again later.';
  creating = false;
 };
</script>

<svelte:head>
 <title>Short URLs · Ayako Dashboard</title>
</svelte:head>

<div class="px-5 sm:px-8 lg:pl-6 lg:pr-14 pt-8 pb-16">
 <div class="max-w-4xl space-y-10">
  <header>
   <p class="section-label">PERSONAL · SHORT URLS</p>
   <h1 class="mt-2 font-display text-[2.25rem] font-600 leading-tight tracking-[-0.015em] text-paper">Short URLs</h1>
   <p class="font-display italic text-lg text-paper-dim mt-2 max-w-prose">
    Your short links and their visits.
   </p>
  </header>

  <section class="grid items-start gap-6 lg:grid-cols-[1.2fr_0.8fr]">
   <Card title="Your Short Links">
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

     {#if data.shortUrlAccess}
      <form class="flex flex-wrap gap-2" onsubmit={create}>
       <label class="sr-only" for="forward">Address to shorten</label>
       <input
        id="forward"
        type="url"
        required
        maxlength="2000"
        placeholder="https://example.com/a/long/address"
        class="input-base min-w-0 flex-1 basis-56"
        bind:value={forward}
       />
       <button type="submit" class="btn-primary shrink-0 px-4 py-2 text-sm" disabled={creating}>Shorten</button>
      </form>
      {#if notice}
       <p class="text-sm text-warning" role="alert">{notice}</p>
      {/if}
     {/if}

     {#if topUrl}
      <p class="flex flex-wrap items-baseline gap-2 text-sm">
       <span class="section-label">Top performer</span>
       <span class="font-mono text-paper-dim">wzxy.org/{topUrl.id} · {topUrl.uses} uses</span>
      </p>
     {/if}

     {#if urls.length}
      <PersonalRows class="border-t border-line divide-y divide-line">
       {#each urls as url (url.id)}
        <ShortUrl {url} selected={selectedId === url.id} />
       {/each}
      </PersonalRows>
     {:else}
      <p class="border-t border-line pt-4 text-sm text-paper-dim">
       No short links yet.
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
      <p>Select a short link to see its visits.</p>
     </div>
    {/if}
   </Card>
  </section>
 </div>
</div>
