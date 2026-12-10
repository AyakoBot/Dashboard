<script lang="ts">
 import { onMount } from 'svelte';
 import { fly } from 'svelte/transition';
 import Bloom from '$lib/components/design/Bloom.svelte';
 import { getGuildIconUrl } from '$lib/utils/discord.js';
 import { getFavoriteServers } from '$lib/utils/serverFavorites.js';
 import { getRecentServers, getTimeSinceVisit } from '$lib/utils/serverTracking.js';
 import type { PageData } from './$types';

 const { data }: { data: PageData } = $props();

 const hour = new Date().getHours();
 const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';

 // Icon names below are i-tabler-* entries already safelisted in uno.config.ts.
 const quickActions = $derived(
  [
  {
   label: 'Reminders',
   description: 'Create and manage personal reminders',
   icon: 'i-tabler-bell',
   href: '/@me/reminders'
  },
  {
   label: 'Short URLs',
   description: 'Create and track short links',
   icon: 'i-tabler-link',
   href: '/@me/short-urls'
  },
  {
   label: 'RP Commands',
   description: 'Role-play command settings',
   icon: 'i-tabler-terminal-2',
   href: '/@me/rp-commands'
  },
  {
   label: 'API access',
   description: 'Your personal API token',
   icon: 'i-tabler-key',
   href: '/@me/bot'
  }
 ].filter((action) => action.href !== '/@me/short-urls' || data.shortUrlAccess)
 );

 // The lists live in localStorage, which the server cannot read: they are read after mount, so the
 // server's HTML never holds the empty sentence that hydration would then swap for the list.
 let favoriteIds = $state(new Set<string>());
 let recentVisits = $state<ReturnType<typeof getRecentServers>>([]);
 let storageRead = $state(false);
 onMount(() => {
  favoriteIds = getFavoriteServers();
  recentVisits = getRecentServers();
  storageRead = true;
 });

 const guilds = $derived(data.guilds ?? []);

 interface ServerRow {
  id: string;
  name: string;
  icon: string | null;
  meta: string;
 }

 const serverRows = $derived.by((): ServerRow[] => {
  const favorites: ServerRow[] = guilds
   .filter((g) => favoriteIds.has(g.id))
   .map((g) => ({
    id: g.id,
    name: g.name,
    icon: getGuildIconUrl(g.id, g.icon),
    meta: 'favorite'
   }));

  const shown = new Set(favorites.map((f) => f.id));
  const recents: ServerRow[] = recentVisits
   .filter((r) => !shown.has(r.id) && guilds.some((g) => g.id === r.id))
   .map((r) => ({
    id: r.id,
    name: r.name,
    icon: r.icon,
    meta: getTimeSinceVisit(r.lastVisited)
   }));

  return [...favorites, ...recents];
 });
</script>

<svelte:head>
 <title>Overview · Ayako Dashboard</title>
</svelte:head>

<div class="relative px-5 sm:px-8 lg:pl-6 lg:pr-14 pt-8 pb-16">
 <div class="engraving" aria-hidden="true"><Bloom size={300} color="var(--plate-4)" /></div>
 <div class="relative max-w-4xl space-y-10" in:fly={{ y: 4, duration: 180 }}>
  <header>
   <p class="section-label">Personal · Overview</p>
   <h1 class="mt-2 font-display text-[2.25rem] font-600 leading-tight tracking-[-0.015em] text-paper break-words">
    {data.user ? `${greeting}, ${data.user.username}` : greeting}
   </h1>
   <p class="font-display italic text-lg text-paper-dim mt-2 max-w-prose">
    Your reminders, short links, role-play commands and API access.
   </p>
  </header>

  <section>
   <h2 class="text-lg font-600 text-paper">Quick actions</h2>
   <nav class="panel mt-4 divide-y divide-line" aria-label="Quick actions">
    {#each quickActions as action (action.href)}
     <a
      href={action.href}
      class="flex items-center gap-3 px-4 py-3.5 hover:bg-plate-3 transition-colors duration-120 focus-ring first:rounded-t-lg last:rounded-b-lg"
     >
      <span class="{action.icon} text-lg text-paper-dim shrink-0" aria-hidden="true"></span>
      <span class="flex-1 min-w-0">
       <span class="block text-sm font-500 text-paper">{action.label}</span>
       <span class="block text-xs text-paper-dim truncate">{action.description}</span>
      </span>
      <span class="i-tabler-chevron-right text-paper-faint shrink-0" aria-hidden="true"></span>
     </a>
    {/each}
   </nav>
  </section>

  <section>
   <h2 class="text-lg font-600 text-paper">Your servers</h2>
   {#if serverRows.length > 0}
    <div class="panel mt-4 divide-y divide-line">
     {#each serverRows as row (row.id)}
      <a
       href={`/guilds/${row.id}`}
       class="flex items-center gap-3 px-4 py-3 hover:bg-plate-3 transition-colors duration-120 focus-ring first:rounded-t-lg last:rounded-b-lg"
      >
       {#if row.icon}
        <img
         src={row.icon}
         alt=""
         width="32"
         height="32"
         class="w-8 h-8 rounded-md border border-line object-cover shrink-0"
         loading="lazy"
        />
       {:else}
        <span
         class="w-8 h-8 rounded-md border border-line bg-plate-3 flex items-center justify-center font-mono text-xs text-paper-dim shrink-0"
        >
         {row.name.slice(0, 2).toUpperCase()}
        </span>
       {/if}
       <span class="flex-1 min-w-0 text-sm text-paper truncate">{row.name}</span>
       <span class="font-mono text-xs text-paper-faint shrink-0">{row.meta}</span>
       <span class="i-tabler-chevron-right text-paper-faint shrink-0" aria-hidden="true"></span>
      </a>
     {/each}
    </div>
    <p class="fine-only mt-2 text-xs text-paper-faint">
     All servers: <kbd class="kbd-key">Ctrl K</kbd> opens the server picker.
    </p>
    <p class="coarse-only mt-2 text-xs text-paper-faint">All servers: the search seal opens the server picker.</p>
   {:else}
    <!-- Until storage is read the sentence only holds its place. -->
    <div class={[!storageRead && 'invisible']} aria-hidden={!storageRead}>
    <p class="fine-only mt-4 text-sm text-paper-dim">
     No favorite or recent servers yet. Press <kbd class="kbd-key">Ctrl K</kbd> to open the server
     picker.
    </p>
    <p class="coarse-only mt-4 text-sm text-paper-dim">
     No favorite or recent servers yet. The search seal opens the server picker.
    </p>
    </div>
   {/if}
  </section>

  <section class="border-t border-line pt-6">
   <div class="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-paper-dim">
    <span class="fine-only flex items-center gap-1.5">
     <kbd class="kbd-key">?</kbd>
     <span>shortcuts</span>
    </span>
    <span class="fine-only flex items-center gap-1.5">
     <kbd class="kbd-key">Ctrl K</kbd>
     <span>servers</span>
    </span>
    <span class="fine-only flex items-center gap-1.5">
     <kbd class="kbd-key">g d</kbd>
     <span>your area</span>
     <kbd class="kbd-key">g r</kbd>
     <span>reminders</span>
     <kbd class="kbd-key">g s</kbd>
     <span>API access</span>
    </span>
    <span class="flex items-center gap-4 sm:ml-auto">
     <a
      href="https://ayakobot.com"
      target="_blank"
      rel="noopener"
      class="underline underline-offset-2 hover:text-paper transition-colors duration-120 focus-ring rounded-sm"
     >
      Docs
     </a>
     <a
      href="https://support.ayakobot.com"
      target="_blank"
      rel="noopener"
      class="underline underline-offset-2 hover:text-paper transition-colors duration-120 focus-ring rounded-sm"
     >
      Support
     </a>
    </span>
   </div>
  </section>
 </div>
</div>

<style>
 /*
  * The engraving behind the title, as on a server's overview, without the sway. Its ink starts
  * at the page's left edge, which has no border to be cut by. It bleeds upwards only on large
  * screens, where the page begins at the top of the window and not under the navigation.
  */
 .engraving {
  position: absolute;
  left: -20px;
  top: -20px;
  opacity: 0.45;
  pointer-events: none;
 }
 /* Touch screens have no Ctrl K or shortcuts: point to the search seal instead. */
 .coarse-only {
  display: none;
 }
 @media (pointer: coarse) {
  .fine-only {
   display: none;
  }
  .coarse-only {
   display: block;
  }
 }
 @media (min-width: 1024px) {
  .engraving {
   top: -90px;
  }
 }
</style>
