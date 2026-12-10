<script lang="ts">
 import PersonalEmptySprig from '$lib/components/design/PersonalEmptySprig.svelte';
 import PersonalRows from '$lib/components/design/PersonalRows.svelte';
 import type { PageData } from './$types';

 const { data }: { data: PageData } = $props();

 const userById = $derived(new Map(data.stats.users.map((u) => [u.id, u])));
 const name = (id: string) => {
  const u = userById.get(id);
  return u ? (u.globalName ?? u.username) : id;
 };

 const sections = $derived([
  { title: 'You gave', rows: data.stats.given, empty: 'You have not used an RP command on anyone yet.' },
  { title: 'You received', rows: data.stats.received, empty: 'Nobody has used an RP command on you yet.' }
 ]);
</script>

<svelte:head>
 <title>RP stats · Ayako Dashboard</title>
</svelte:head>

<div class="px-5 sm:px-8 lg:pl-6 lg:pr-14 pt-8 pb-16">
 <div class="max-w-4xl 2xl:max-w-6xl space-y-10">
  <header>
   <p class="section-label">Personal · RP Stats</p>
   <h1 class="mt-2 font-display text-[2.25rem] font-600 leading-tight tracking-[-0.015em] text-paper">RP stats</h1>
   <p class="font-display italic text-lg text-paper-dim mt-2 max-w-prose">Your most frequent RP commands, in both directions.</p>
  </header>

  <!-- Side by side from xl, where one column would leave half the plate empty. -->
  <div class="grid gap-10 xl:grid-cols-2 xl:gap-8">
  {#each sections as section, i (section.title)}
   <section class="min-w-0 space-y-3">
    <h2 class="text-lg font-600 text-paper">{section.title}</h2>
    {#if section.rows.length}
     <PersonalRows class="panel divide-y divide-line">
      {#each section.rows as row (`${row.command}:${row.userId}`)}
       {@const u = userById.get(row.userId)}
       <div class="flex items-center justify-between gap-3 p-3">
        <div class="flex min-w-0 items-center gap-3">
         {#if u?.avatarUrl}
          <img src={u.avatarUrl} alt="" width="28" height="28" class="h-7 w-7 shrink-0 rounded-full object-cover" />
         {:else}
          <div class="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-plate-3 text-xs text-paper-dim">
           {name(row.userId).slice(0, 2).toUpperCase()}
          </div>
         {/if}
         <p class="min-w-0 truncate text-sm text-paper">
          <span class="font-600">{row.command}</span>
          <span class="text-paper-dim">· {name(row.userId)}</span>
         </p>
        </div>
        <p class="shrink-0 font-mono text-sm text-paper">{row.count.toLocaleString()}</p>
       </div>
      {/each}
     </PersonalRows>
    {:else}
     <p class="relative w-fit text-sm text-paper-faint">{section.empty}<PersonalEmptySprig flip={i === 1} /></p>
    {/if}
   </section>
  {/each}
  </div>
 </div>
</div>
