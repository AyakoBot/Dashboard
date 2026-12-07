<script lang="ts">
 import { invalidateAll } from '$app/navigation';
 import { PUBLIC_FORWARD } from '$env/static/public';
 import PersonalEmptySprig from '$lib/components/design/PersonalEmptySprig.svelte';
 import PersonalRows from '$lib/components/design/PersonalRows.svelte';
 import Timestamp from '$lib/components/generic/Timestamp.svelte';
 import type { LinkedApp } from '$lib/scripts/v3.js';
 import type { PageData } from './$types';

 const { data }: { data: PageData } = $props();

 const kindLabel: Record<LinkedApp['kind'], string> = {
  Main: 'Ayako',
  Plugin: 'Plugin bot',
  Custom: 'Custom bot'
 };

 let confirming = $state<string | null>(null);
 let busy = $state(false);
 let notice = $state('');

 const disconnect = async (app: LinkedApp) => {
  busy = true;
  notice = '';
  const res = await fetch(PUBLIC_FORWARD, {
   method: 'POST',
   headers: { 'Content-Type': 'application/json' },
   body: JSON.stringify({ method: 'DELETE', path: `/@me/apps/${app.botId}` })
  }).catch(() => null);

  // The dashboard session is the main app's token, which the API deletes and revokes; clear the local cookies too.
  if (res?.ok && (app.current || app.kind === 'Main')) return location.assign('/@me/logout?logout=true');
  if (!res?.ok) {
   const body = (await res?.json().catch(() => null)) as { message?: string } | null;
   notice = body?.message || 'The app could not be disconnected. Try again later.';
  }
  confirming = null;
  await invalidateAll();
  busy = false;
 };
</script>

<svelte:head>
 <title>Linked apps · Ayako Dashboard</title>
</svelte:head>

<div class="px-5 sm:px-8 lg:pl-6 lg:pr-14 pt-8 pb-16">
 <div class="max-w-4xl space-y-8">
  <header>
   <p class="section-label">Personal · Linked apps</p>
   <h1 class="mt-2 font-display text-[2.25rem] font-600 leading-tight tracking-[-0.015em] text-paper">Linked apps</h1>
   <p class="font-display italic text-lg text-paper-dim mt-2 max-w-prose">
    The bots you have signed in to with Discord, and what each one may access.
   </p>
  </header>

  {#if notice}
   <p class="panel p-3 text-sm text-warning" role="alert">{notice}</p>
  {/if}

  {#if data.items.length}
   <PersonalRows class="panel divide-y divide-line">
    {#each data.items as app (app.botId)}
     <div class="p-4">
      <div class="flex flex-wrap items-center justify-between gap-3">
       <div class="flex min-w-0 items-center gap-3">
        {#if app.avatarUrl}
         <img src={app.avatarUrl} alt="" width="32" height="32" class="h-8 w-8 shrink-0 rounded-full object-cover" />
        {:else}
         <div class="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-plate-3 text-xs text-paper-dim">
          {(app.name ?? '?').slice(0, 2).toUpperCase()}
         </div>
        {/if}
        <div class="min-w-0">
         <p class="truncate text-sm font-500 text-paper">
          {app.name ?? app.botId}
          <span class="ml-1 text-xs font-400 text-paper-faint">{kindLabel[app.kind]}</span>
          {#if app.current}
           <span class="ml-1 text-xs font-400 text-accent">This session</span>
          {/if}
         </p>
         <p class="truncate font-mono text-xs text-paper-faint">{app.scopes.join(' ')}</p>
         {#if app.expires}
          <p class="text-xs text-paper-faint">Expires <Timestamp time={app.expires} type="R" /></p>
         {/if}
        </div>
       </div>

       {#if confirming === app.botId}
        <div class="flex shrink-0 flex-wrap items-center gap-2">
         {#if app.current || app.kind === 'Main'}
          <span class="text-xs text-warning">This signs you out here.</span>
         {:else}
          <!-- Only the main app's token is revoked at Discord; the others just leave Ayako's store. -->
          <span class="text-xs text-paper-faint">Ayako forgets this app. Discord keeps its access until it expires.</span>
         {/if}
         <button type="button" class="btn-ghost px-2.5 py-1 text-xs" disabled={busy} onclick={() => (confirming = null)}>
          Keep
         </button>
         <button type="button" class="btn-danger-quiet px-2.5 py-1 text-xs" disabled={busy} onclick={() => disconnect(app)}>
          Disconnect
         </button>
        </div>
       {:else}
        <button
         type="button"
         class="btn-danger-quiet shrink-0 px-2.5 py-1 text-xs"
         disabled={busy}
         onclick={() => (confirming = app.botId)}
        >
         Disconnect
        </button>
       {/if}
      </div>
     </div>
    {/each}
   </PersonalRows>
  {:else}
   <p class="relative w-fit text-sm text-paper-faint">You have not linked any app.<PersonalEmptySprig /></p>
  {/if}
 </div>
</div>
