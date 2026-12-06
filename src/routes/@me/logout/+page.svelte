<script lang="ts">
 import { onMount } from 'svelte';
 import { page } from '$app/state';
 import LoadingSpinner from '$lib/components/generic/LoadingSpinner.svelte';

 onMount(() => {
  if (!page.url?.searchParams.has('logout')) return;

  setTimeout(() => {
   location.href = '/?reload=true';
  });
 });
</script>

<svelte:head>
 <title>Signing out · Ayako Dashboard</title>
</svelte:head>

<div class="min-h-screen flex flex-col items-center justify-center gap-4 bg-plate-0 p-6">
 <p class="font-mono text-xs uppercase tracking-wide text-accent">Signing out</p>
 <LoadingSpinner size="lg" label="Signing out" />
 <p class="text-paper-dim">Signing out…</p>
</div>
