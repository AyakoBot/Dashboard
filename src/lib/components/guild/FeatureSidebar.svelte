<script lang="ts">
 /**
  * The v3 features of one server, grouped by their Service category on one stem per group.
  * The leaf shows the state: enabled, enabled but its own bot is missing, or switched off
  * (which includes not set up).
  * "/" focuses the filter. The star beside the name keeps the server as a favorite and turns
  * into place when it is set by hand.
  * Recents lists the features last viewed and, under a hairline, last edited in this browser.
  */
 import { goto } from '$app/navigation';
 import { page } from '$app/state';
 import { untrack } from 'svelte';
 import type { GETGuildPlugins } from '$lib/scripts/index.js';
 import StemNav, { type StemGroup } from '$lib/components/layout/StemNav.svelte';
 import { refreshPlugins } from '$lib/stores/livePlugins.svelte.js';
 import { noteViewed, recents } from '$lib/stores/recentFeatures.svelte.js';
 import { isFavoriteServer, toggleFavoriteServer } from '$lib/utils/serverFavorites.js';
 import { groupPlugins, pluginState } from '$lib/utils/settingsNav.js';

 const {
  guild,
  plugins,
  baseURL
 }: { guild: { id: string; name: string }; plugins: GETGuildPlugins | null; baseURL: string } =
  $props();

 let query = $state('');
 let input = $state<HTMLInputElement>();
 let retrying = $state(false);
 const retry = async () => {
  retrying = true;
  await refreshPlugins(guild.id);
  retrying = false;
 };

 // Favorites live in localStorage, so the star is read in the browser, per server.
 let favorite = $state(false);
 // Only a click settles the star; a star read from storage is simply there.
 let settle = $state(false);
 $effect(() => {
  favorite = isFavoriteServer(guild.id);
 });

 const groups: StemGroup[] = $derived.by(() => {
  const q = query.trim().toLowerCase();
  const hit = (text: string) => !q || text.toLowerCase().includes(q);
  return groupPlugins(plugins ?? [])
   .map(([label, items]) => ({
    label,
    items: items.flatMap((p) => [
     ...(hit(`${p.title} ${p.name} ${p.description ?? ''}`)
      ? [{ href: `${baseURL}/${p.setting}`, label: p.title, state: pluginState(p) }]
      : []),
     ...p.extras
      .filter((e) => hit(`${e.title} ${p.title}`))
      .map((e) => ({
       href: `${baseURL}/${e.setting}`,
       label: e.title,
       tag: p.title,
       // An extra has its own switch only in newer API builds; without it the mark stays plain.
       state: 'enabled' in e ? (e.enabled ? ('grown' as const) : ('out' as const)) : undefined
      }))
    ])
   }))
   .filter((g) => g.items.length);
 });

 // Ctrl K belongs to the server picker; "/" is the help list's "Focus search".
 // Opening a feature records it. Untracked, because recording writes the list it reads.
 $effect(() => {
  const guildId = guild.id;
  // From the path, so the builders' own routes count too; they have no `setting` parameter.
  const setting = page.url.pathname.slice(baseURL.length + 1).split('/')[0];
  if (setting) untrack(() => noteViewed(guildId, setting));
 });

 // Stored names are resolved against the current feature list; unknown ones are left out.
 const titles = $derived(
  new Map(
   (plugins ?? []).flatMap((p) => [
    [p.setting, p.title] as const,
    ...p.extras.map((e) => [e.setting, e.title] as const)
   ])
  )
 );
 const pick = (list: string[] | undefined, count: number, skip: (href: string) => boolean = () => false) =>
  (list ?? [])
   .filter((s) => titles.has(s))
   .map((s) => ({ href: `${baseURL}/${s}`, label: titles.get(s)! }))
   .filter((item) => !skip(item.href))
   .slice(0, count);
 const edited = $derived(pick(recents.byGuild[guild.id]?.edited, 2));
 // Viewed leaves out the open page and what Edited already lists.
 const viewed = $derived(
  pick(
   recents.byGuild[guild.id]?.viewed,
   3,
   (href) => href === page.url.pathname || edited.some((e) => e.href === href)
  )
 );

 const onKey = (e: KeyboardEvent) => {
  const t = e.target as HTMLElement | null;
  const typing = t?.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(t?.tagName ?? '');
  // A hidden filter (another view below lg) leaves the key alone.
  if (e.key === '/' && !typing && !e.ctrlKey && !e.metaKey && !e.altKey && input?.offsetParent) {
   e.preventDefault();
   input?.focus();
  }
 };
</script>

<svelte:window onkeydown={onKey} />

<aside aria-label="Features" class="block h-full overflow-y-auto pl-4 pr-3 pt-6 pb-4 hide-scrollbar">
 <div class="flex items-start gap-1">
  <p class="min-w-0 flex-1 font-display text-xl font-600 leading-tight text-paper truncate">{guild.name}</p>
  <button
   type="button"
   class="-mt-1 -mr-1 w-8 h-8 shrink-0 inline-flex items-center justify-center rounded-sm text-paper-faint hover:text-paper hover:bg-plate-3 transition-colors duration-200 focus-ring"
   aria-label="Favorite"
   aria-pressed={favorite}
   title={favorite ? 'Remove from favorites' : 'Add to favorites'}
   onclick={() => {
    favorite = toggleFavoriteServer(guild.id);
    settle = favorite;
   }}
  >
   {#if favorite}
    <span
     class="i-tabler-star-filled text-warning"
     class:settle
     aria-hidden="true"
     onanimationend={() => (settle = false)}
    ></span>
   {:else}
    <span class="i-tabler-star" aria-hidden="true"></span>
   {/if}
  </button>
 </div>
 <p class="font-mono text-[0.6875rem] text-paper-faint">{guild.id}</p>

 <label class="mt-4 mb-2 block">
  <span class="sr-only">Filter features</span>
  <span class="relative block">
   <input
    bind:this={input}
    bind:value={query}
    type="search"
    placeholder="Search features"
    enterkeyhint="go"
    class="filter-field input-base pr-14 text-[0.95rem]"
    onkeydown={(e) => {
     const first = groups[0]?.items[0];
     if (e.key !== 'Enter' || !query.trim() || !first) return;
     e.preventDefault();
     input?.blur();
     void goto(first.href);
    }}
   />
   {#if !query}
    <span
     class="slash absolute right-3 top-1/2 -translate-y-1/2 font-mono text-[0.6875rem] text-paper-faint pointer-events-none"
     aria-hidden="true">/</span
    >
   {/if}
  </span>
 </label>

 <a
  href={baseURL}
  aria-current={page.url.pathname === baseURL ? 'page' : undefined}
  class="flex items-center py-1.5 px-2 rounded-[0.3rem_0.8rem_0.3rem_0.8rem] text-paper-dim transition-colors duration-200 hover:bg-plate-3 hover:text-paper aria-[current=page]:bg-plate-3 aria-[current=page]:text-paper focus-ring"
 >
  Overview
 </a>

 {#snippet recentList(label: string, items: { href: string; label: string }[], edit: boolean)}
  <ul aria-label={label}>
   {#each items as item (item.href)}
    <li>
     <a
      href={item.href}
      aria-current={page.url.pathname === item.href ? 'page' : undefined}
      class="flex items-center gap-2 py-1 px-2 text-[0.95rem] leading-snug text-paper-dim rounded-[0.3rem_0.8rem_0.3rem_0.8rem] transition-colors duration-200 hover:bg-plate-3 hover:text-paper aria-[current=page]:bg-plate-3 aria-[current=page]:text-paper focus-ring"
     >
      {#if edit}
       <span class="i-tabler-pencil shrink-0 text-sm text-paper-faint" aria-hidden="true"></span>
      {:else}
       <span class="i-tabler-eye shrink-0 text-sm text-paper-faint" aria-hidden="true"></span>
      {/if}
      <span class="min-w-0 truncate">{item.label}</span>
     </a>
    </li>
   {/each}
  </ul>
 {/snippet}

 {#if !query && (viewed.length || edited.length)}
  <section class="mt-4" aria-labelledby="l-recents">
   <h2 id="l-recents" class="section-label ml-2 mb-1">Recents</h2>
   {#if viewed.length}{@render recentList('Recently viewed', viewed, false)}{/if}
   {#if viewed.length && edited.length}<hr class="mx-2 my-1.5 border-0 border-t border-line" />{/if}
   {#if edited.length}{@render recentList('Recently edited', edited, true)}{/if}
  </section>
 {/if}

 {#if plugins === null}
  <p class="mt-4 px-2 text-sm italic text-paper-faint">The feature list could not be loaded.</p>
  <button type="button" class="btn-secondary mt-2 ml-2 px-3 py-1.5 text-sm" disabled={retrying} onclick={retry}>
   Try again
  </button>
 {:else if groups.length}
  <StemNav {groups} current={page.url.pathname} />
 {:else}
  <p class="mt-4 px-2 text-sm italic text-paper-faint">No feature matches "{query}".</p>
 {/if}
</aside>

<style>
 /* 16 px keeps iOS from zooming into the field; no keyboard on touch, so no "/" hint. */
 @media (pointer: coarse) {
  .filter-field {
   font-size: 16px;
  }
  .slash {
   display: none;
  }
 }
 .settle {
  animation: star-settle 300ms var(--ease-organic);
 }
 @keyframes star-settle {
  from {
   opacity: 0;
   transform: rotate(-40deg);
  }
 }
</style>
