<script lang="ts">
 import { page } from '$app/state';
 import ShellWilt from '$lib/components/design/ShellWilt.svelte';
 import { getErrorDefinition } from '$lib/scripts/errorDefinitions.js';

 const { status = 500, error, url } = $derived(page);
 const details = $derived(getErrorDefinition(status));

 let copied = $state(false);

 const copyErrorDetails = async () => {
  const errorInfo = [
   `Error ${status}: ${details.title}`,
   `URL: ${url?.pathname || 'Unknown'}`,
   `Time: ${new Date().toISOString()}`,
   `Message: ${error?.message || details.description}`
  ].join('\n');

  await navigator.clipboard.writeText(errorInfo);
  copied = true;
  setTimeout(() => (copied = false), 2000);
 };
</script>

<svelte:head>
 <title>{status} {details.title} · Ayako Dashboard</title>
</svelte:head>

<div class="min-h-screen flex items-center justify-center p-6 bg-plate-0 texture-weave">
 <div class="plate-block max-w-xl w-full">
  <div class="wilt" aria-hidden="true"><ShellWilt /></div>
  <p class="font-mono text-accent text-sm mb-3" aria-hidden="true">
   ERR·{status}
  </p>
  <h1 class="flex items-center gap-3 text-2xl font-600 text-paper">
   <span class={[details.icon, 'text-2xl text-paper-dim']} aria-hidden="true"></span>
   {details.title}
  </h1>
  <p class="mt-3 text-paper-dim max-w-prose">
   {error?.message || details.description}
  </p>

  {#if details.suggestions.length > 0}
   <div class="mt-7 border-t border-line pt-5">
    <h2 class="section-label mb-3">What you can try</h2>
    <ul class="space-y-2">
     {#each details.suggestions as suggestion, i (suggestion)}
      <li class="flex items-baseline gap-2.5 text-sm text-paper-dim">
       <span class="font-mono text-xs text-paper-faint">{String(i + 1).padStart(2, '0')}</span>
       {suggestion}
      </li>
     {/each}
    </ul>
   </div>
  {/if}

  <div class="mt-8 flex flex-wrap items-center gap-3">
   <a href="/" class="btn-primary h-9 px-4 text-sm">
    <span class="i-tabler-home text-base" aria-hidden="true"></span>
    Go home
   </a>
   <button onclick={() => history.back()} class="btn-secondary h-9 px-4 text-sm">
    <span class="i-tabler-arrow-left text-base" aria-hidden="true"></span>
    Go back
   </button>
   <button onclick={copyErrorDetails} class="btn-ghost h-9 px-4 text-sm" aria-live="polite">
    <span
     class={[copied ? 'i-tabler-check' : 'i-tabler-clipboard', 'text-base', copied && 'text-success']}
     aria-hidden="true"
    ></span>
    {copied ? 'Copied' : 'Copy details'}
   </button>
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
