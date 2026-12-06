<script lang="ts">
 import LoadingSpinner from '$lib/components/generic/LoadingSpinner.svelte';
</script>

<svelte:head>
 <title>Signing in · Ayako Dashboard</title>
</svelte:head>

<div class="min-h-screen flex flex-col items-center justify-center gap-4 bg-plate-0 p-6">
 <p class="font-mono text-xs uppercase tracking-wide text-accent">Signing in</p>
 <LoadingSpinner size="lg" label="Signing in" />
 <p class="text-paper-dim">Talking to Discord…</p>
</div>
