<script lang="ts">
 import PersonalEmptySprig from '$lib/components/design/PersonalEmptySprig.svelte';
 import PersonalRows from '$lib/components/design/PersonalRows.svelte';
 import Timestamp from '$lib/components/generic/Timestamp.svelte';
 import { getGuildIconUrl } from '$lib/utils/discord.js';
 import type { PageData } from './$types';

 const { data }: { data: PageData } = $props();

 const guild = (id: string) => data.guilds.find((g) => g.id === id);
 const rows = $derived(data.items.toSorted((a, b) => b.since - a.since));
</script>

<svelte:head>
 <title>AFK status · Ayako Dashboard</title>
</svelte:head>

<div class="px-5 sm:px-8 lg:pl-6 lg:pr-14 pt-8 pb-16">
 <div class="max-w-4xl space-y-8">
  <header>
   <p class="section-label">Personal · AFK</p>
   <h1 class="mt-2 font-display text-[2.25rem] font-600 leading-tight tracking-[-0.015em] text-paper">AFK status</h1>
   <p class="font-display italic text-lg text-paper-dim mt-2 max-w-prose">The servers where you are marked as away.</p>
  </header>

  {#if rows.length}
   <PersonalRows class="panel divide-y divide-line">
    {#each rows as row (row.guildId)}
     {@const g = guild(row.guildId)}
     {@const icon = g ? getGuildIconUrl(g.id, g.icon) : null}
     <div class="flex flex-wrap items-center justify-between gap-3 p-4">
      <div class="flex min-w-0 items-center gap-3">
       {#if icon}
        <img src={icon} alt="" width="32" height="32" class="h-8 w-8 shrink-0 rounded-lg object-cover" />
       {:else}
        <div class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-plate-3 text-xs text-paper-dim">
         {(g?.name ?? '?').slice(0, 2).toUpperCase()}
        </div>
       {/if}
       <div class="min-w-0">
        <p class="break-words lg:truncate text-sm font-500 text-paper">{g?.name ?? row.guildId}</p>
        <p class="break-words text-xs text-paper-faint">{row.reason ?? 'No reason given'}</p>
       </div>
      </div>
      <p class="shrink-0 text-xs text-paper-faint">since <Timestamp time={row.since} type="R" /></p>
     </div>
    {/each}
   </PersonalRows>
  {:else}
   <p class="relative w-fit text-sm text-paper-faint">You are not AFK in any server.<PersonalEmptySprig /></p>
  {/if}
 </div>
</div>
