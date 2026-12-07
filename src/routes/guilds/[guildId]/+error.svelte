<script lang="ts">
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

 const fallbackMessages: Record<number, string> = {
  401: 'Please log in to continue',
  403: 'You do not have permission to manage this server',
  404: 'The server you are looking for could not be found'
 };

 const icon = $derived(icons[status] ?? 'i-tabler-alert-triangle');
 const title = $derived(titles[status] ?? 'Something Went Wrong');
 const message = $derived(
  error?.message || fallbackMessages[status] || 'An unexpected error occurred'
 );
 const action = $derived(
  status === 401
   ? { text: 'Log In', href: '/login' }
   : { text: 'Back to Dashboard', href: '/@me' }
 );
</script>

<svelte:head>
 <title>{status} {title} · Ayako Dashboard</title>
</svelte:head>

<div class="min-h-screen flex items-center justify-center p-6 bg-plate-0 texture-weave">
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
   <a href={action.href} class="btn-primary h-9 px-4 text-sm">
    <span
     class={[status === 401 ? 'i-tabler-login' : 'i-tabler-arrow-left', 'text-base']}
     aria-hidden="true"
    ></span>
    {action.text}
   </a>
   {#if status === 403}
    <button onclick={() => history.back()} class="btn-secondary h-9 px-4 text-sm">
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
