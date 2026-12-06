<script lang="ts">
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

<div class="p-6 lg:p-10">
 <div class="mx-auto max-w-4xl space-y-10">
  <header>
   <p class="font-mono text-xs uppercase tracking-wide text-accent">Personal · RP Stats</p>
   <h1 class="mt-2 font-display text-2xl font-700 tracking-tight text-paper">RP stats</h1>
   <p class="text-paper-dim mt-2 max-w-prose">Your most frequent RP commands, in both directions.</p>
  </header>

  {#each sections as section (section.title)}
   <section class="space-y-3">
    <h2 class="text-lg font-600 text-paper">{section.title}</h2>
    {#if section.rows.length}
     <div class="panel divide-y divide-line">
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
     </div>
    {:else}
     <p class="text-sm text-paper-faint">{section.empty}</p>
    {/if}
   </section>
  {/each}
 </div>
</div>
