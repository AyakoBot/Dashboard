<script lang="ts">
 /**
  * The v3 features of one server, grouped by their Service category on one stem per group.
  * The leaf shows the state: running, or switched off (which includes not set up). A plain point
  * marks a feature that is switched on while no bot for it was found.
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
 import { loadRecents, noteViewed, recents } from '$lib/stores/recentFeatures.svelte.js';
 import { isFavoriteServer, toggleFavoriteServer } from '$lib/utils/serverFavorites.js';
 import { groupPlugins, hasRunner, isEnabled, markOf, parentOf } from '$lib/utils/settingsNav.js';

 const {
  guild,
  plugins,
  baseURL
 }: { guild: { id: string; name: string; hasMainBot?: boolean }; plugins: GETGuildPlugins | null; baseURL: string } =
  $props();

 let query = $state('');
 let input = $state<HTMLInputElement>();
 let aside = $state<HTMLElement>();
 let results = $state<HTMLElement>();
 let retrying = $state(false);
 const retry = async () => {
  // aria-disabled keeps the focused button in place, so a second press lands here.
  if (retrying) return;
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
      ? [{ href: `${baseURL}/${p.setting}`, label: p.title, state: markOf(isEnabled(p), hasRunner(guild, p)) }]
      : []),
     ...p.extras
      .filter((e) => !parentOf(e) && hit(`${e.title} ${p.title}`))
      .map((e) => ({
       href: `${baseURL}/${e.setting}`,
       label: e.title,
       tag: p.title,
       // An extra has its own switch only in newer API builds; without it the mark stays plain.
       state: 'enabled' in e ? markOf(!!e.enabled, hasRunner(guild, p)) : undefined
      }))
    ])
   }))
   .filter((g) => g.items.length);
 });

 // Enter opens the best match: a title starting with the query, then a title holding it, then the rest.
 const target = $derived.by(() => {
  const q = query.trim().toLowerCase();
  if (!q) return undefined;
  const rank = (label: string) => {
   const at = label.toLowerCase().indexOf(q);
   return at === 0 ? 0 : at > 0 ? 1 : 2;
  };
  let best: { href: string; label: string } | undefined;
  for (const item of groups.flatMap((g) => g.items)) {
   if (!best || rank(item.label) < rank(best.label)) best = item;
  }
  return best?.href;
 });

 // Opening a result ends the search, so Recents and the full list return.
 const open = (href: string) => {
  query = '';
  input?.blur();
  void goto(href);
 };

 // Up and Down walk from the filter through the results and back.
 const walk = (e: KeyboardEvent) => {
  if ((e.key !== 'ArrowDown' && e.key !== 'ArrowUp') || e.altKey || e.ctrlKey || e.metaKey || !results) return;
  const links = Array.from(results.querySelectorAll<HTMLElement>('a'));
  const at = links.indexOf(e.target as HTMLElement);
  if (e.target !== input && at < 0) return;
  e.preventDefault();
  const next = e.key === 'ArrowDown' ? (at < 0 ? links[0] : links[at + 1]) : at <= 0 ? input : links[at - 1];
  next?.focus();
 };

 // Ctrl K belongs to the server picker; "/" is the help list's "Focus search".
 // Opening a feature records it. Untracked, because recording writes the list it reads.
 $effect(() => {
  const guildId = guild.id;
  // From the path, so the builders' own routes count too; they have no `setting` parameter.
  const setting = page.url.pathname.slice(baseURL.length + 1).split('/')[0];
  if (setting) untrack(() => noteViewed(guildId, setting));
 });
 // The Overview records nothing, so the stored lists are read here as soon as a server opens.
 $effect(() => untrack(loadRecents));

 // Stored names are resolved against the current feature list; unknown ones are left out.
 const titles = $derived(
  new Map(
   (plugins ?? []).flatMap((p) => [
    [p.setting, p.title] as const,
    ...p.extras.filter((e) => !parentOf(e)).map((e) => [e.setting, e.title] as const)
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

 // The open feature's link is scrolled into the list's view, without moving the page around it.
 $effect(() => {
  void page.url.pathname;
  void plugins;
  // Recents above the list shift it once they are read and updated.
  void viewed.length;
  void edited.length;
  const link = results?.querySelector<HTMLElement>('a[aria-current="page"]');
  // A hidden list (another view below lg) has no box to scroll.
  if (!aside || !link?.offsetParent) return;
  const box = aside.getBoundingClientRect();
  const r = link.getBoundingClientRect();
  const pad = parseFloat(getComputedStyle(aside).scrollPaddingBlockStart) || 0;
  if (r.top < box.top + pad) aside.scrollTop -= box.top + pad - r.top;
  else if (r.bottom > box.bottom - pad) aside.scrollTop += r.bottom - box.bottom + pad;
 });

 const onKey = (e: KeyboardEvent) => {
  const t = e.target as HTMLElement | null;
  const typing = t?.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(t?.tagName ?? '');
  walk(e);
  // An open dialog keeps the key: the filter sits behind it.
  if (document.querySelector('[aria-modal="true"]')) return;
  // A hidden filter (another view below lg) leaves the key alone.
  if (e.key === '/' && !typing && !e.ctrlKey && !e.metaKey && !e.altKey && input?.offsetParent) {
   e.preventDefault();
   input?.focus();
  }
 };
</script>

<svelte:window onkeydown={onKey} />

<aside bind:this={aside} aria-label="Features" class="list block h-full overflow-y-auto pl-4 pr-3 pt-6 pb-4">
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
     // The search field clears itself on the first Escape; the second one leaves it.
     if (e.key === 'Escape' && !query) input?.blur();
     if (e.key !== 'Enter' || !target) return;
     e.preventDefault();
     open(target);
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
  <!-- From lg up the Overview beside it says this with its own Try again. -->
  <div class:beside-overview={page.url.pathname === baseURL}>
   <p class="mt-4 px-2 text-sm italic text-paper-faint">The feature list could not be loaded.</p>
   <button
    type="button"
    class="btn-secondary mt-2 ml-2 px-3 py-1.5 text-sm"
    aria-disabled={retrying}
    aria-busy={retrying}
    onclick={retry}
   >
    Try again
   </button>
  </div>
 {:else if groups.length}
  <!-- A click on a result ends the search, as Enter does. SvelteKit's own handler navigates. -->
  <div
   bind:this={results}
   role="presentation"
   onclick={(e) => {
    if (query && (e.target as HTMLElement).closest('a')) query = '';
   }}
  >
   <StemNav {groups} current={page.url.pathname} {target} />
  </div>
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
  .list {
   scrollbar-width: none;
  }
  .list::-webkit-scrollbar {
   display: none;
  }
 }
 /* A mouse gets the thin scrollbar as a sign the list goes on; focus rings keep clear of its edges. */
 @media (pointer: fine) {
  .list {
   scroll-padding-block: 0.75rem;
  }
  /* Typed text leaves the "/" hint's room to the field's own clear button. */
  .filter-field:not(:placeholder-shown) {
   padding-right: 0.75rem;
  }
 }
 @media (min-width: 1024px) {
  .beside-overview button {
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
