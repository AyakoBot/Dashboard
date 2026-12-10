<!--
 A server the account cannot open: guilds/[guildId]/+layout.ts throws here, above the server's layout,
 so every 404 on this level is an unknown server. Errors inside a server render guilds/[guildId]/+error.svelte.
-->
<script lang="ts">
 import { invalidateAll } from '$app/navigation';
 import { page } from '$app/state';
 import ShellWilt from '$lib/components/design/ShellWilt.svelte';

 const { status = 500, error } = $derived(page);

 const icons: Record<number, string> = {
  401: 'i-tabler-user-x',
  403: 'i-tabler-lock',
  404: 'i-tabler-search-off'
 };

 const titles: Record<number, string> = {
  401: 'Not Authenticated',
  403: 'Missing Permissions',
  404: 'Server Not Found'
 };

 // The load's own messages repeat these titles, so the known statuses use their sentence.
 const messages: Record<number, string> = {
  401: 'Please log in to continue',
  403: 'You do not have permission to manage this server',
  404: 'None of your servers has this ID'
 };

 const icon = $derived(icons[status] ?? 'i-tabler-alert-triangle');
 const title = $derived(titles[status] ?? 'Something Went Wrong');
 const message = $derived(messages[status] ?? error?.message ?? 'An unexpected error occurred');
 // A server or rate-limit failure may pass; loading the page again is the first remedy.
 const retryable = $derived(status >= 500 || status === 429);
 let retrying = $state(false);
 // aria-disabled keeps the button, and with it the focus, while the page loads again.
 const retry = async () => {
  if (retrying) return;
  retrying = true;
  await invalidateAll().finally(() => (retrying = false));
 };
</script>

<svelte:head>
 <title>{status} {title} · Ayako Dashboard</title>
</svelte:head>

<div class="min-h-full flex items-center justify-center p-6 bg-plate-0 texture-weave">
 <div class="plate-block max-w-xl w-full">
  <div class="wilt" aria-hidden="true"><ShellWilt /></div>
  <p class="font-mono text-accent text-sm mb-3" aria-hidden="true">
   ERR·{status}
  </p>
  <h1 class="flex items-center gap-3 text-2xl font-600 text-paper">
   <span class="{icon} text-2xl text-paper-dim" aria-hidden="true"></span>
   {title}
  </h1>
  <p class="mt-3 text-paper-dim max-w-prose">
   {message}
  </p>

  {#if status === 403}
   <div class="mt-7 border-t border-line pt-5">
    <h2 class="section-label mb-3">Required permission</h2>
    <p class="text-sm text-paper-dim max-w-prose">
     Managing this server requires the Discord <span class="font-500 text-paper"
      >Manage Server</span
     > permission.
    </p>
    <p class="mt-2 text-xs text-paper-faint max-w-prose">
     A server administrator can grant it.
    </p>
   </div>
  {/if}

  <div class="mt-8 flex flex-wrap items-center gap-3">
   {#if retryable}
    <button
     type="button"
     onclick={retry}
     aria-disabled={retrying}
     aria-busy={retrying}
     class="btn-primary h-9 px-4 text-sm"
    >
     <span class="i-tabler-refresh text-base" aria-hidden="true"></span>
     Try again
    </button>
    <a href="/@me" class="btn-secondary h-9 px-4 text-sm">Back to Dashboard</a>
   {:else if status === 401}
    <a href="/login" class="btn-primary h-9 px-4 text-sm">
     <span class="i-tabler-login text-base" aria-hidden="true"></span>
     Log In
    </a>
   {:else}
    <a href="/@me" class="btn-primary h-9 px-4 text-sm">
     <span class="i-tabler-arrow-left text-base" aria-hidden="true"></span>
     Back to Dashboard
    </a>
   {/if}
   {#if status === 403}
    <button type="button" onclick={() => history.back()} class="btn-secondary h-9 px-4 text-sm">
     Go Back
    </button>
   {/if}
  </div>
 </div>
</div>

<style>
 /* The wilted engraving sits behind the title; the block isolates it from the page ground. */
 .plate-block {
  position: relative;
  isolation: isolate;
 }
 .wilt {
  position: absolute;
  right: 0;
  top: -1.5rem;
  z-index: -1;
  opacity: 0.75;
  pointer-events: none;
 }
</style>
