<script lang="ts">
 import { getFavoriteServers, toggleFavoriteServer } from '$lib/utils/serverFavorites.js';
 import { canManage } from '$lib/utils/discord.js';
 import { trackServerVisit } from '$lib/utils/serverTracking.js';
 import { page } from '$app/state';
 import clsx from 'clsx';
 import { flip } from 'svelte/animate';
 import { SvelteSet } from 'svelte/reactivity';
 import { untrack } from 'svelte';
 import { fade, fly } from 'svelte/transition';

 interface Server {
  id: string;
  name: string;
  icon?: string;
  memberCount?: number;
  isOwner?: boolean;
  isFavorite?: boolean;
  category?: 'Managed' | 'General';
  hasNotifications?: boolean;
  permissions?: string;
 }

 interface Props {
  isOpen: boolean;
  servers: Server[];
  onClose: () => void;
  onSelect: (server: Server) => void;
 }

 let { isOpen, servers = [], onClose, onSelect }: Props = $props();

 let searchQuery = $state('');
 let selectedCategory = $state<string>('Managed');
 let hoveredServerId = $state<string | null>(null);
 let selectedIndex = $state(0);
 /* Bound via bind:this — a class selector would miss the UnoCSS
    svelte-scoped hashed class name at runtime. */
 let scrollContainerEl = $state<HTMLDivElement | null>(null);
 let dialogEl = $state<HTMLDivElement | null>(null);
 let searchEl = $state<HTMLInputElement | null>(null);
 const favoriteServerIds = new SvelteSet<string>();
 // Favorites as they were on open: the list sorts by these, so a star does not move its row.
 let pinnedIds = $state(new Set<string>());
 // The row highlight follows the arrow keys; on touch it waits for the first one.
 let keyed = $state(false);
 const media = (q: string) => typeof window !== 'undefined' && window.matchMedia(q).matches;
 const motion = media('(prefers-reduced-motion: reduce)') ? 0 : 180;

 const categorizedServers = $derived.by(() => {
  return servers.map((server) => ({
   ...server,
   category: canManage({ owner: server.isOwner, permissions: server.permissions })
    ? ('Managed' as const)
    : ('General' as const)
  }));
 });

 const categories = ['Managed', 'General'];

 const filteredServers = $derived.by(() => {
  let filtered = categorizedServers.map((s) => ({
   ...s,
   isFavorite: favoriteServerIds.has(s.id),
   pinned: pinnedIds.has(s.id)
  }));

  if (searchQuery) {
   const query = searchQuery.toLowerCase();
   filtered = filtered.filter((s) => s.name.toLowerCase().includes(query));
  }

  filtered = filtered.filter((s) => s.category === selectedCategory);

  filtered = [...filtered].sort((a, b) => {
   if (a.pinned && !b.pinned) return -1;
   if (!a.pinned && b.pinned) return 1;
   return a.name.localeCompare(b.name);
  });

  return filtered;
 });

 const serverGroups = $derived.by(() => {
  const groups: Record<string, typeof filteredServers> = {};

  filteredServers.forEach((server) => {
   const first = [...server.name][0] ?? '';
   const key = server.pinned ? 'Favorites' : /\p{L}/u.test(first) ? first.toUpperCase() : '#';

   if (!groups[key]) groups[key] = [];
   groups[key].push(server);
  });

  return groups;
 });

 // Names held by more than one server: those rows also show the ID.
 const sharedNames = $derived.by(() => {
  const seen = new Set<string>();
  const shared = new Set<string>();
  for (const s of servers) (seen.has(s.name) ? shared : seen).add(s.name);
  return shared;
 });

 const stats = $derived.by(() => ({
  total: servers.length,
  filtered: filteredServers.length,
  favorites: favoriteServerIds.size,
  owned: servers.filter((s) => s.isOwner).length,
  managed: categorizedServers.filter((s) => s.category === 'Managed').length
 }));

 const scrollToSelectedServer = () => {
  setTimeout(() => {
   const serverList = filteredServers;
   const selectedServer = serverList[selectedIndex];

   if (!selectedServer) return;

   const element = document.querySelector(`[data-server-id="${selectedServer.id}"]`) as HTMLElement;

   if (!element) return;

   const scrollContainer = scrollContainerEl;

   if (!scrollContainer) {
    element.scrollIntoView({ behavior: 'smooth', block: 'center' });
    return;
   }

   const containerRect = scrollContainer.getBoundingClientRect();
   const elementRect = element.getBoundingClientRect();

   const elementTopRelative = elementRect.top - containerRect.top;
   const elementBottomRelative = elementRect.bottom - containerRect.top;

   const padding = 20;
   const visibleTop = padding;
   const visibleBottom = containerRect.height - padding;

   let needsScroll = false;
   let targetScrollTop = scrollContainer.scrollTop;

   if (elementTopRelative < visibleTop) {
    // Element is above the visible area - scroll up
    needsScroll = true;
    // Calculate how much to scroll up
    const scrollDistance = elementTopRelative - visibleTop;
    targetScrollTop = scrollContainer.scrollTop + scrollDistance;
   } else if (elementBottomRelative > visibleBottom) {
    // Element is below the visible area - scroll down
    needsScroll = true;
    // Calculate how much to scroll down
    const scrollDistance = elementBottomRelative - visibleBottom;
    targetScrollTop = scrollContainer.scrollTop + scrollDistance;
   }

   if (needsScroll) {
    // Ensure target is within bounds
    targetScrollTop = Math.max(
     0,
     Math.min(targetScrollTop, scrollContainer.scrollHeight - scrollContainer.clientHeight)
    );

    // Perform the scroll
    scrollContainer.scrollTo({
     top: targetScrollTop,
     behavior: 'smooth'
    });
   }
  }, 0);
 };

 const handleKeyDown = (e: KeyboardEvent) => {
  if (!isOpen) return;

  const serverList = filteredServers;
  // Enter opens the highlighted row only from the search or the dialog itself; on a button it
  // presses that button.
  const fromField = e.target === searchEl || e.target === dialogEl || e.target === document.body;

  switch (e.key) {
   case 'ArrowDown':
    e.preventDefault();
    e.stopPropagation();
    // Focus stays in the search. On touch the highlight starts hidden: the first arrow shows it.
    if (keyed) selectedIndex = Math.min(selectedIndex + 1, serverList.length - 1);
    keyed = true;
    scrollToSelectedServer();
    break;
   case 'ArrowUp':
    e.preventDefault();
    e.stopPropagation();
    if (keyed) selectedIndex = Math.max(selectedIndex - 1, 0);
    keyed = true;
    scrollToSelectedServer();
    break;
   case 'Enter':
    e.stopPropagation();
    if (fromField && serverList[selectedIndex]) {
     e.preventDefault();
     handleServerSelect(serverList[selectedIndex]);
    }
    break;
   case 'Escape':
    e.preventDefault();
    e.stopPropagation();
    onClose();
    break;
   case 'Tab': {
    // Keep focus inside the dialog.
    const focusables = Array.from(
     dialogEl?.querySelectorAll<HTMLElement>('button, input, [href], [tabindex="0"]') ?? []
    ).filter((el) => el.checkVisibility());
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    if (!first || !last) break;
    if (e.shiftKey && (document.activeElement === first || document.activeElement === dialogEl)) {
     e.preventDefault();
     last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
     e.preventDefault();
     first.focus();
    }
    break;
   }
  }
 };

 const handleServerSelect = (server: Server) => {
  // Don't allow selecting servers from General category (no manage permissions)
  if (server.category === 'General') {
   return;
  }
  trackServerVisit(server.id, server.name, server.icon || null);
  onSelect(server);
  searchQuery = '';
  selectedIndex = 0;
 };

 const toggleFavorite = (e: Event, server: Server) => {
  e.stopPropagation();
  const newState = toggleFavoriteServer(server.id);
  if (newState) {
   favoriteServerIds.add(server.id);
  } else {
   favoriteServerIds.delete(server.id);
  }
 };

 const resetFilters = () => {
  searchQuery = '';
  selectedCategory = 'Managed';
  selectedIndex = 0;
 };

 $effect(() => {
  if (!isOpen) return;
  const opener = document.activeElement as HTMLElement | null;
  const coarse = media('(pointer: coarse)');

  untrack(() => {
   // Reload favorites from localStorage on every open
   const stored = getFavoriteServers();
   favoriteServerIds.clear();
   stored.forEach((id) => favoriteServerIds.add(id));
   pinnedIds = new Set(stored);

   // Reset selection, filters and scroll position when the modal opens
   selectedIndex = 0;
   keyed = !coarse;
   searchQuery = '';
   selectedCategory = 'Managed';
  });

  // On touch, focusing the search would raise the keyboard over the list.
  const timer = setTimeout(() => {
   (coarse ? dialogEl : searchEl)?.focus();
   if (scrollContainerEl) scrollContainerEl.scrollTop = 0;
  }, 100);

  // On close, focus goes back to whatever opened the picker.
  return () => {
   clearTimeout(timer);
   if (opener?.isConnected) opener.focus();
  };
 });

 // Reset selected index when filters change to prevent out-of-bounds selection
 $effect(() => {
  const serverList = filteredServers;
  // Keep selected index within bounds
  if (selectedIndex >= serverList.length) {
   selectedIndex = Math.max(0, serverList.length - 1);
  }
 });
</script>

{#snippet serverIdentity(server: Server)}
 <span class="relative flex-shrink-0">
  {#if server.icon}
   <img src={server.icon} alt="" class="w-9 h-9 rounded-full object-cover bg-plate-3" />
  {:else}
   <span
    class="w-9 h-9 rounded-full bg-plate-3 inline-flex items-center justify-center text-xs font-600 text-paper-dim"
    aria-hidden="true"
   >
    {[...server.name].slice(0, 2).join('').toUpperCase()}
   </span>
  {/if}
  {#if server.hasNotifications}
   <span
    class="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-danger border border-plate-1"
    aria-hidden="true"
   ></span>
  {/if}
 </span>
 <span class="flex-1 min-w-0">
  <span class="flex items-center gap-1.5">
   <span class="text-sm font-500 text-paper truncate">{server.name}</span>
   {#if server.isOwner}
    <span class="i-tabler-crown text-sm text-warning flex-shrink-0" aria-hidden="true"></span>
   {/if}
   {#if server.category === 'Managed'}
    <span class="i-tabler-shield-check text-sm text-info flex-shrink-0" aria-hidden="true"></span>
   {/if}
   {#if server.id === page.params.guildId}
    <span class="font-mono text-xs text-paper-faint flex-shrink-0">current</span>
   {/if}
  </span>
  {#if sharedNames.has(server.name)}
   <span class="block font-mono text-xs text-paper-faint truncate">{server.id}</span>
  {/if}
  {#if server.memberCount}
   <span class="flex items-center gap-1 text-xs text-paper-faint">
    <span class="i-tabler-users text-xs" aria-hidden="true"></span>
    {server.memberCount.toLocaleString()} members
   </span>
  {/if}
 </span>
{/snippet}

<svelte:window onkeydown={handleKeyDown} />

{#if isOpen}
 <button
  class="fixed inset-0 bg-black/60 z-50"
  onclick={onClose}
  transition:fade={{ duration: motion }}
  aria-label="Close modal"
 ></button>
 <div class="picker-wrap fixed inset-0 z-50 flex items-center justify-center p-4 pointer-events-none">
  <div
   bind:this={dialogEl}
   class="picker bg-plate-1 border border-line rounded-lg shadow-overlay w-full max-w-2xl flex flex-col pointer-events-auto overflow-hidden"
   onclick={(e) => e.stopPropagation()}
   onkeydown={handleKeyDown}
   role="dialog"
   aria-modal="true"
   aria-labelledby="server-modal-title"
   tabindex="-1"
   transition:fly={{ y: 4, duration: motion }}
  >
   <div class="picker-head p-5 border-b border-line">
    <div class="picker-title-row flex items-start justify-between gap-4">
     <div class="picker-title">
      <h2 id="server-modal-title" class="text-lg font-600 text-paper">Select Server</h2>
      <p class="picker-touch-hide font-mono text-xs text-paper-faint mt-1">
       {stats.filtered} of {stats.total} servers •
       {stats.favorites} favorites •
       {stats.owned} owned •
       {stats.managed} managed
      </p>
     </div>
     <button onclick={onClose} class="picker-close btn-ghost p-2" aria-label="Close">
      <span class="i-tabler-x text-xl" aria-hidden="true"></span>
     </button>
    </div>
    <div class="picker-search relative mt-4">
     <span
      class="i-tabler-search absolute left-3 top-1/2 -translate-y-1/2 text-paper-faint"
      aria-hidden="true"
     ></span>
     <input
      id="server-search"
      type="text"
      bind:this={searchEl}
      bind:value={searchQuery}
      placeholder="Search servers..."
      role="combobox"
      aria-label="Search servers"
      aria-expanded="true"
      aria-controls="server-list"
      aria-autocomplete="list"
      aria-activedescendant={keyed && filteredServers[selectedIndex]?.category === 'Managed'
       ? `server-row-${filteredServers[selectedIndex].id}`
       : undefined}
      class="input-base pl-10 pr-10"
     />
     {#if searchQuery}
      <button
       onclick={() => {
        searchQuery = '';
        searchEl?.focus();
       }}
       class="btn-ghost absolute right-2 top-1/2 -translate-y-1/2 p-1"
       aria-label="Clear search"
      >
       <span class="i-tabler-x text-sm" aria-hidden="true"></span>
      </button>
     {/if}
    </div>
    <div class="picker-filters flex flex-wrap items-center gap-2 mt-3">
     <div class="inline-flex items-center gap-1 p-1 bg-plate-2 border border-line rounded-md">
      {#each categories as category (category)}
       <button
        onclick={() => (selectedCategory = category)}
        aria-pressed={selectedCategory === category}
        class={clsx(
         'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-sm text-sm font-500 transition-colors duration-120 focus-ring',
         selectedCategory === category ? 'bg-plate-3 text-paper' : 'text-paper-dim hover:text-paper'
        )}
       >
        {category}
        {#if category === 'Managed'}
         <span class="i-tabler-shield-check text-xs" aria-hidden="true"></span>
        {/if}
       </button>
      {/each}
     </div>
     {#if searchQuery || selectedCategory !== 'Managed'}
      <button onclick={resetFilters} class="btn-ghost px-3 py-1.5 text-sm">
       <span class="i-tabler-filter-x text-sm" aria-hidden="true"></span>
       <span class="picker-reset-label">Reset</span>
      </button>
     {/if}
    </div>
   </div>
   <div
    id="server-list"
    class="picker-list flex-1 overflow-y-auto p-4 space-y-5"
    bind:this={scrollContainerEl}
   >
    {#if filteredServers.length === 0}
     <div class="text-center py-12">
      <span
       class="i-tabler-search-off text-4xl text-paper-faint block mx-auto mb-3"
       aria-hidden="true"
      ></span>
      <p class="text-paper-dim">No servers found</p>
      <p class="text-sm text-paper-faint mt-1">Try adjusting your filters</p>
     </div>
    {:else}
     {#each Object.entries(serverGroups) as [groupName, groupServers] (groupName)}
      <div>
       <h3 class="section-label px-3 mb-1">{groupName}</h3>
       <div class="divide-y divide-line" role="list">
        {#each groupServers as server (server.id)}
         {@const flatIndex = filteredServers.findIndex((s) => s.id === server.id)}
         <div
          data-server-id={server.id}
          class={clsx(
           'relative flex items-center gap-2 h-12 px-3 transition-colors duration-120',
           keyed
            ? flatIndex === selectedIndex && 'bg-accent/10'
            : hoveredServerId === server.id && 'bg-plate-3'
          )}
          onmouseenter={() => (hoveredServerId = server.id)}
          onmousemove={(e) => {
           // Real pointer moves only: rows scrolling under a resting pointer keep the arrow-key row.
           if (e.movementX || e.movementY) selectedIndex = flatIndex;
          }}
          onmouseleave={() => (hoveredServerId = null)}
          role="listitem"
          animate:flip={{ duration: motion && 200 }}
         >
          {#if server.category === 'General'}
           <div
            class="flex items-center gap-3 flex-1 min-w-0 opacity-45 cursor-not-allowed"
            title="You don't have permission to manage this server"
           >
            {@render serverIdentity(server)}
           </div>
           <span
            class="i-tabler-lock text-lg text-paper-faint flex-shrink-0 mr-1"
            title="No manage permissions"
           ></span>
          {:else}
           <a
            id="server-row-{server.id}"
            href="/guilds/{server.id}"
            aria-current={server.id === page.params.guildId ? 'page' : undefined}
            onclick={(e) => {
             // Modified clicks open a new tab as links do.
             if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
             e.preventDefault();
             handleServerSelect(server);
            }}
            class="flex items-center gap-3 flex-1 min-w-0 h-full text-left focus-ring rounded-sm"
           >
            {@render serverIdentity(server)}
           </a>
           <button
            onclick={(e) => toggleFavorite(e, server)}
            class="group w-9 h-9 inline-flex items-center justify-center rounded-sm hover:bg-plate-4 transition-colors duration-120 focus-ring flex-shrink-0"
            aria-label={server.isFavorite
             ? `Remove ${server.name} from favorites`
             : `Add ${server.name} to favorites`}
           >
            {#if server.isFavorite}
             <span class="i-tabler-star-filled text-lg text-warning" aria-hidden="true"></span>
            {:else}
             <span
              class="i-tabler-star text-lg text-paper-faint block group-hover:hidden"
              aria-hidden="true"
             ></span>
             <span
              class="i-tabler-star-filled text-lg text-warning hidden group-hover:block"
              aria-hidden="true"
             ></span>
            {/if}
           </button>
           <span
            class={clsx(
             'chevron i-tabler-chevron-right text-base flex-shrink-0',
             keyed && flatIndex === selectedIndex ? 'chevron-on text-accent' : 'text-paper-faint'
            )}
            aria-hidden="true"
           ></span>
          {/if}
         </div>
        {/each}
       </div>
      </div>
     {/each}
    {/if}
   </div>
   <div class="picker-foot p-4 border-t border-line flex items-center justify-between gap-4">
    <div class="picker-touch-hide text-xs text-paper-faint">
     <kbd class="kbd-key">↑↓</kbd> Navigate
     <kbd class="kbd-key ml-2">Enter</kbd> Select
     <kbd class="kbd-key ml-2">Esc</kbd> Close
    </div>
    <button onclick={onClose} class="btn-secondary px-4 py-2 text-sm">Cancel</button>
   </div>
  </div>
 </div>
{/if}

<style>
 .picker {
  max-height: 85vh;
  max-height: 85dvh;
 }
 /* Desktop: anchored near the top, so the search does not move as the list shrinks. */
 @media (min-width: 1024px) {
  .picker-wrap {
   align-items: flex-start;
   padding-top: 10vh;
  }
 }
 /* Touch: no keyboard hints or counts. Short screens (landscape, keyboard up): the whole dialog
    scrolls, so the list keeps its rows instead of being squeezed to nothing. */
 @media (pointer: coarse), (max-height: 560px), (min-width: 1024px) and (max-height: 640px) {
  .picker-touch-hide {
   display: none;
  }
  .picker-foot {
   justify-content: flex-end;
  }
 }
 @media (max-height: 560px), (min-width: 1024px) and (max-height: 640px) {
  .picker-wrap {
   padding: 8px;
  }
  .picker {
   max-height: calc(100vh - 16px);
   max-height: calc(100dvh - 16px);
   overflow-y: auto;
  }
  /* The search shares its row with the close button, the title is kept for screen readers only,
     and Reset shrinks to its icon so it stays beside Managed and General. */
  .picker-head {
   display: grid;
   grid-template-columns: minmax(0, 1fr) auto;
   align-items: center;
   gap: 8px;
   padding: 12px;
  }
  .picker-title-row {
   display: contents;
  }
  .picker-title,
  .picker-reset-label {
   position: absolute;
   width: 1px;
   height: 1px;
   overflow: hidden;
   clip-path: inset(50%);
   white-space: nowrap;
  }
  .picker-head .picker-close {
   grid-column: 2;
   grid-row: 1;
  }
  .picker-head .picker-search {
   grid-column: 1;
   grid-row: 1;
   margin-top: 0;
  }
  .picker-head .picker-filters {
   grid-column: 1 / -1;
   flex-wrap: nowrap;
   margin-top: 0;
  }
  .picker-list {
   flex: none;
   overflow: visible;
   padding: 8px;
  }
  .picker-foot {
   display: none;
  }
 }
 /* The chosen row's chevron leans forward as the arrow keys move the selection. */
 .chevron {
  transition:
   transform 0.2s var(--ease-organic),
   color 0.2s var(--ease-organic);
 }
 .chevron-on {
  transform: translateX(3px);
 }
</style>
