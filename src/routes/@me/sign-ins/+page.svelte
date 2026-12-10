<script lang="ts">
 import { invalidateAll } from '$app/navigation';
 import { PUBLIC_FORWARD } from '$env/static/public';
 import PersonalEmptySprig from '$lib/components/design/PersonalEmptySprig.svelte';
 import PersonalRows from '$lib/components/design/PersonalRows.svelte';
 import type { LinkedApp } from '$lib/scripts/v3.js';
 import { tick } from 'svelte';
 import type { PageData } from './$types';

 const { data }: { data: PageData } = $props();
 const items = $derived(data.items);

 const kindLabel: Record<LinkedApp['kind'], string> = {
  Main: 'Ayako',
  Plugin: 'Plugin bot',
  Custom: 'Custom bot'
 };

 // Discord's scope names in plain words; an unknown scope is shown as Discord names it.
 const scopeLabel: Record<string, string> = {
  identify: 'Your profile',
  email: 'Your email address',
  guilds: 'Your servers',
  'guilds.join': 'Add you to servers',
  'applications.builds.read': 'Read your applications',
  'applications.commands': 'Commands in your servers',
  'applications.commands.permissions.update': 'Command permissions'
 };

 // Discord names the bot user of a deleted application "deleted_user_<hex>"; that is no name to show.
 const nameOf = (app: LinkedApp) =>
  app.name && !/^deleted_user_[0-9a-f]+$/.test(app.name) ? app.name : null;

 // Avatars that failed to load fall back to the drawn mark.
 let broken = $state<string[]>([]);

 let confirming = $state<string | null>(null);
 let busy = $state(false);
 let notice = $state('');

 // The reveal hands focus to Keep, never to the destructive button; leaving puts it back on Disconnect.
 const reveal = async (botId: string) => {
  confirming = botId;
  await tick();
  document.getElementById(`keep-${botId}`)?.focus();
 };
 const keep = async (botId: string) => {
  confirming = null;
  await tick();
  document.getElementById(`disconnect-${botId}`)?.focus();
 };
 const escape = (e: KeyboardEvent, botId: string) => {
  if (e.key !== 'Escape' || busy) return;
  e.preventDefault();
  keep(botId);
 };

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
   notice = body?.message || 'The sign-in could not be removed. Try again later.';
  }
  confirming = null;
  await invalidateAll();
  busy = false;
 };
</script>

<svelte:head>
 <title>Sign-ins · Ayako Dashboard</title>
</svelte:head>

<div class="px-5 sm:px-8 lg:pl-6 lg:pr-14 pt-8 pb-16">
 <div class="max-w-4xl space-y-8">
  <header>
   <p class="section-label">Personal · Sign-ins</p>
   <h1 class="mt-2 font-display text-[2.25rem] font-600 leading-tight tracking-[-0.015em] text-paper">Sign-ins</h1>
   <p class="font-display italic text-lg text-paper-dim mt-2 max-w-prose">
    The bots that hold a Discord sign-in of yours, and what each one may access.
   </p>
  </header>

  {#if notice}
   <p class="panel p-3 text-sm text-warning" role="alert">{notice}</p>
  {/if}

  {#snippet row(app: LinkedApp)}
   <div class="flex flex-wrap items-start gap-x-4 gap-y-3 p-4">
    {#if app.avatarUrl && !broken.includes(app.botId)}
     <img
      src={app.avatarUrl}
      alt=""
      width="40"
      height="40"
      class="h-10 w-10 shrink-0 rounded-full object-cover"
      onerror={() => (broken = [...broken, app.botId])}
     />
    {:else}
     <div class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-plate-3 text-paper-dim">
      <span class="i-tabler-robot text-lg" aria-hidden="true"></span>
     </div>
    {/if}

    <div class="min-w-0 flex-1 basis-40">
     <p class="flex flex-wrap items-baseline gap-x-2">
      <span class="font-display text-base font-600 text-paper">
       {nameOf(app) ?? (app.name ? 'Deleted app' : kindLabel[app.kind])}
      </span>
      {#if nameOf(app) && nameOf(app) !== kindLabel[app.kind]}
       <span class="text-xs text-paper-faint">{kindLabel[app.kind]}</span>
      {:else if !nameOf(app)}
       <span class="font-mono text-xs text-paper-faint">{app.botId}</span>
      {/if}
      {#if app.current}
       <span class="text-xs text-accent">This session</span>
      {/if}
     </p>
     <ul class="mt-2 flex flex-wrap gap-1.5" aria-label="Access">
      {#each app.scopes as scope (scope)}
       <li class="rounded-[0.35rem_1rem_0.35rem_1rem] border border-solid border-line px-2 py-0.5 text-xs text-paper-dim">
        {scopeLabel[scope] ?? scope}
       </li>
      {/each}
     </ul>
    </div>

    <div class="flex shrink-0 flex-col items-end gap-2">
     {#if confirming === app.botId}
      <!-- Keep sits where Disconnect was, so a second click lands on it. -->
      <div class="flex flex-wrap items-center justify-end gap-2">
       <button type="button" class="btn-danger-quiet px-2.5 py-1 text-xs" disabled={busy} onclick={() => disconnect(app)} onkeydown={(e) => escape(e, app.botId)}>
        Disconnect
       </button>
       <button id="keep-{app.botId}" type="button" class="keep btn-ghost px-2.5 py-1 text-xs" disabled={busy} onclick={() => keep(app.botId)} onkeydown={(e) => escape(e, app.botId)}>
        Keep
       </button>
      </div>
      {#if app.current || app.kind === 'Main'}
       <p class="text-xs text-warning">This signs you out here.</p>
      {:else}
       <!-- Only the main app's token is revoked at Discord; the others just leave Ayako's store. -->
       <p class="max-w-56 text-right text-xs text-paper-faint">Ayako forgets this sign-in. Discord keeps its access until it expires.</p>
      {/if}
     {:else}
      <button
       id="disconnect-{app.botId}"
       type="button"
       class="btn-danger-quiet px-2.5 py-1 text-xs"
       disabled={busy}
       onclick={() => reveal(app.botId)}
      >
       Disconnect
      </button>
     {/if}
    </div>
   </div>
  {/snippet}

  {#if items.length}
   <PersonalRows class="panel divide-y divide-line">
    {#each items as app (app.botId)}
     {@render row(app)}
    {/each}
   </PersonalRows>
  {:else}
   <p class="relative w-fit text-sm text-paper-faint">No bot holds a sign-in of yours.<PersonalEmptySprig /></p>
  {/if}
 </div>
</div>

<style>
 /* Below lg Keep stays first, as the touch layout was tested. */
 @media (max-width: 1023.98px) {
  .keep {
   order: -1;
  }
 }
</style>
