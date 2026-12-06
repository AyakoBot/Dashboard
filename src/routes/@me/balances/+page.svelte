<script lang="ts">
 import { getGuildIconUrl } from '$lib/utils/discord.js';
 import type { PageData } from './$types';

 const { data }: { data: PageData } = $props();

 const guild = (id: string) => data.guilds.find((g) => g.id === id);
 const rows = $derived(data.items.toSorted((a, b) => b.balance - a.balance));
</script>

<svelte:head>
 <title>Balances · Ayako Dashboard</title>
</svelte:head>

<div class="p-6 lg:p-10">
 <div class="mx-auto max-w-4xl space-y-8">
  <header>
   <p class="font-mono text-xs uppercase tracking-wide text-accent">Personal · Economy</p>
   <h1 class="mt-2 font-display text-2xl font-700 tracking-tight text-paper">Balances</h1>
   <p class="text-paper-dim mt-2 max-w-prose">Your balance in every server with an economy.</p>
  </header>

  {#if rows.length}
   <div class="panel divide-y divide-line">
    {#each rows as row (row.guildId)}
     {@const g = guild(row.guildId)}
     {@const icon = g ? getGuildIconUrl(g.id, g.icon) : null}
     <div class="flex items-center justify-between gap-3 p-4">
      <div class="flex min-w-0 items-center gap-3">
       {#if icon}
        <img src={icon} alt="" width="32" height="32" class="h-8 w-8 shrink-0 rounded-lg object-cover" />
       {:else}
        <div class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-plate-3 text-xs text-paper-dim">
         {(g?.name ?? '?').slice(0, 2).toUpperCase()}
        </div>
       {/if}
       <p class="truncate text-sm font-500 text-paper">{g?.name ?? row.guildId}</p>
      </div>
      <p class="shrink-0 font-mono text-sm text-paper">{row.balance.toLocaleString()}</p>
     </div>
    {/each}
   </div>
  {:else}
   <p class="text-sm text-paper-faint">You have no balance in any server yet.</p>
  {/if}
 </div>
</div>
