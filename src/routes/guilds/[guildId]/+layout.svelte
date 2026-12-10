<script lang="ts">
 /**
  * A server: the feature sidebar, the plate, and the chat sheet laid over its right edge.
  * On small screens one of the three is shown at a time, switched by the bottom tabs.
  * A server without Ayako has no features and no chat, so its page gets the whole plate.
  */
 import { afterNavigate, beforeNavigate, invalidateAll, pushState, replaceState } from '$app/navigation';
 import { page } from '$app/state';
 import ChatSheet from '$lib/components/chat/ChatSheet.svelte';
 import type { ChatItem } from '$lib/components/chat/types.js';
 import type { AssistantItems } from '$lib/scripts/index.js';
 import FeatureSidebar from '$lib/components/guild/FeatureSidebar.svelte';
 import { dropLivePlugins, pluginsOf } from '$lib/stores/livePlugins.svelte.js';
 import { getGuildIconUrl } from '$lib/utils/discord.js';
 import { trackServerVisit } from '$lib/utils/serverTracking.js';
 import { tick, type Snippet } from 'svelte';
 import type { LayoutData } from './$types';

 const { children, data }: { children: Snippet; data: LayoutData } = $props();

 // A list read again after a save stands in for the loaded one (see livePlugins) until this
 // layout loads its own anew. Plain variable on purpose: only the comparison matters.
 let loadedPlugins: unknown;
 $effect(() => {
  if (data.plugins !== loadedPlugins) dropLivePlugins();
  loadedPlugins = data.plugins;
 });
 const baseURL = $derived(`/guilds/${data.guild.id}`);

 type View = 'main' | 'chat' | 'features';
 // Chat and Features are shallow history entries over the page, so Back returns to it.
 // Kept apart from page.state, which invalidateAll() empties without a navigation.
 let view = $state<View>('main');
 const syncView = () => (view = page.state.view ?? 'main');
 const tabs: { id: View; label: string }[] = [
  { id: 'main', label: 'Server' },
  { id: 'chat', label: 'Chat' },
  { id: 'features', label: 'Features' }
 ];

 const panes: Partial<Record<View, HTMLElement>> = {};
 let focusPane = false;

 const show = (id: View) => {
  if (id === view) return;
  const from = view;
  focusPane = true;
  view = id;
  if (id === 'main') history.back();
  else if (from === 'main') pushState('', { view: id });
  else replaceState('', { view: id });
 };

 // Widening past lg shows all three panes, so an open Chat or Features entry is dropped:
 // otherwise the first Back would only close a view that is no longer apart.
 $effect(() => {
  const wide = matchMedia('(min-width: 1024px)');
  const drop = () => {
   if (wide.matches && view !== 'main') history.back();
  };
  wide.addEventListener('change', drop);
  return () => wide.removeEventListener('change', drop);
 });

 // A tab moves focus into the view it opened.
 $effect(() => {
  const pane = panes[view];
  if (!focusPane || !pane) return;
  focusPane = false;
  void tick().then(() => pane.focus({ preventScroll: true }));
 });

 // Where the Server pane stood on each page, for Back and Forward and, from lg up, a reload.
 // In sessionStorage, as a reload ends this page too (beforeNavigate runs for it as 'leave').
 const offsetKey = (href: string) => `pane-offset:${href}`;
 const storedOffset = (href: string) => {
  try {
   return Number(sessionStorage.getItem(offsetKey(href))) || 0;
  } catch {
   return 0;
  }
 };
 beforeNavigate(({ from }) => {
  if (!from || !panes.main) return;
  try {
   sessionStorage.setItem(offsetKey(from.url.href), String(panes.main.scrollTop));
  } catch {
   // Storage refused (private mode, quota): Back simply opens at the top.
  }
 });

 // A new page opens at its top; Back and Forward keep where the reader was.
 afterNavigate(({ type, from, to }) => {
  // After a reload the entry still carries a view SvelteKit does not apply; drop it so Back from a new tab
  // lands on Server. Deferred: the router only counts as started once the enter callbacks have run.
  if (type === 'enter' && history.state?.['sveltekit:states']?.view) setTimeout(() => replaceState('', {}));
  syncView();
  const reloaded = (performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined)?.type === 'reload';
  if (type === 'enter' && to && reloaded && matchMedia('(min-width: 1024px)').matches) {
   const top = storedOffset(to.url.href);
   void tick().then(() => panes.main?.scrollTo(0, top));
  }
  if (type !== 'enter' && to && from?.url.pathname !== to.url.pathname) {
   const top = type === 'popstate' ? storedOffset(to.url.href) : 0;
   // After the tick: a hidden pane (Features was open) cannot be scrolled.
   void tick().then(() => panes.main?.scrollTo(0, top));
  }
 });

 $effect(() => {
  trackServerVisit(data.guild.id, data.guild.name, getGuildIconUrl(data.guild.id, data.guild.icon));
 });

 // The setup chat. Every reply carries the whole chat, which replaces `items`.
 let items = $derived<ChatItem[]>(data.assistant?.items ?? []);
 const connected = $derived(data.assistant?.configured === true);
 // The server with a request in flight; busy is per server, so another one is never blocked.
 let busyGuild = $state<string | null>(null);
 const busy = $derived(busyGuild === data.guild.id);
 // Cleared whenever the layout data, and with it `items`, is reloaded.
 let chatError = $derived.by(() => {
  void data.assistant;
  return '';
 });
 let localIds = 0;

 /**
  * POSTs through the proxy. True when `items` was replaced by the reply, false when the
  * request failed for the server shown, null when the user has moved to another server.
  */
 const post = async (path: string, body: unknown): Promise<boolean | null> => {
  const guildId = data.guild.id;
  busyGuild = guildId;
  chatError = '';
  const res = await fetch('/api', {
   method: 'POST',
   headers: { 'Content-Type': 'application/json' },
   body: JSON.stringify({ method: 'POST', path: `/guilds/${guildId}/assistant${path}`, body })
  }).catch(() => null);
  const reply = (await res?.json().catch(() => null)) as (AssistantItems & { message?: string }) | null;
  if (busyGuild === guildId) busyGuild = null;
  // The user switched servers meanwhile; the reply is dropped and the next load shows it.
  if (guildId !== data.guild.id) return null;
  if (res?.ok && Array.isArray(reply?.items)) {
   items = reply.items;
   return true;
  }
  chatError = reply?.message ?? 'Could not reach Ayako. Try again.';
  return false;
 };

 const send = async (text: string) => {
  if (busy) return false;
  const id = `local-${++localIds}`;
  items = [...items, { kind: 'user', id, text }];
  const ok = await post('', { text, timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone });
  if (ok === false) items = items.filter((i) => i.id !== id);
  // Only a failure for this server gives the text back; after a switch it may have been sent.
  return ok !== false;
 };

 const decide = async (id: string, decision: 'confirm' | 'dismiss') => {
  if (busy) return;
  const ok = await post(`/actions/${id}`, { decision });
  // A saved change reloads the page data, so the feature page and sidebar show it.
  const card = items.find((i) => i.id === id);
  // An unclear outcome may have written too, so the page shows what is stored.
  if (ok && decision === 'confirm' && card?.kind === 'confirm' && (card.state === 'done' || card.state === 'unsure')) {
   void invalidateAll();
  }
 };
</script>

<!-- Deferred: SvelteKit sets page.state for a shallow Back in its own, later listener. -->
<svelte:window onpopstate={() => setTimeout(syncView)} />

{#if !data.guild.hasBot}
 <section class="h-full min-h-0 overflow-y-auto" aria-label="Server">
  {@render children()}
 </section>
{:else}
<div class="guild h-full min-h-0 flex flex-col">
 <!-- The root skip link lands before the feature list; this one passes it. From lg up only, where both show. -->
 <a
  href="#page-content"
  class="skip-link skip-page"
  onclick={(e) => {
   e.preventDefault();
   panes.main?.focus();
  }}>Skip to page content</a
 >
 <div class="flex-1 min-h-0 flex" data-view={view}>
  <div class="pane features lg:w-56 xl:w-64 shrink-0 min-h-0" tabindex="-1" bind:this={panes.features}>
   <FeatureSidebar guild={data.guild} plugins={pluginsOf(data.guild.id, data.plugins)} {baseURL} />
  </div>
  <section
   id="page-content"
   class="pane main flex-1 min-w-0 min-h-0 overflow-y-auto relative"
   aria-label="Server"
   tabindex="-1"
   bind:this={panes.main}
  >
   {@render children()}
  </section>
  <div
   class="pane chat lg:w-[20rem] xl:w-[28rem] 2xl:w-[34rem] shrink-0 min-w-0 min-h-0 relative z-2"
   tabindex="-1"
   bind:this={panes.chat}
  >
   <!-- A fresh sheet per server, so a draft never carries over to another server. -->
   {#key data.guild.id}
    <ChatSheet
     title={data.guild.name}
     plugins={pluginsOf(data.guild.id, data.plugins)}
     {baseURL}
     {items}
     {connected}
     {busy}
     error={chatError}
     onsend={send}
     onconfirm={(id) => decide(id, 'confirm')}
     ondismiss={(id) => decide(id, 'dismiss')}
    />
   {/key}
  </div>
 </div>

 <nav aria-label="Views" class="lg:hidden grid grid-cols-3 shrink-0 bg-plate-1 border-t border-line">
  {#each tabs as tab (tab.id)}
   <button
    type="button"
    class="viewtab min-h-12 font-mono text-[0.6875rem] uppercase tracking-[0.14em] text-paper-faint aria-[current=true]:text-paper focus-ring"
    aria-current={view === tab.id}
    onclick={() => show(tab.id)}
   >
    {tab.label}
   </button>
  {/each}
 </nav>
</div>
{/if}

<style>
 /* The current line is drawn apart from box-shadow, which carries the focus ring. */
 .viewtab {
  position: relative;
  overflow-wrap: normal;
 }
 .viewtab[aria-current='true']::before {
  content: '';
  position: absolute;
  inset: 0 0 auto;
  height: 2px;
  background: var(--accent);
 }
 .pane:focus {
  outline: none;
 }
 /* 1023.98: at a fractional width such as 1023.2 (125 % zoom) neither lg nor 1023px would apply. */
 @media (max-width: 1023.98px) {
  .skip-page {
   display: none;
  }
  .pane {
   display: none;
   flex: 1;
   width: auto;
  }
  [data-view='main'] .main,
  [data-view='chat'] .chat,
  [data-view='features'] .features {
   display: block;
  }
  .features {
   overflow-y: auto;
  }
  /* The keyboard is up: the transcript or form gets the height of the tabs. */
  .guild:has(:global(:is(input:not([type='checkbox'], [type='radio'], [type='range'], [type='button'], [type='submit']), textarea, [contenteditable='true']):focus)) nav {
   display: none;
  }
 }
 @media (max-width: 359px) {
  .viewtab {
   letter-spacing: 0.04em;
  }
 }
 @media (max-width: 1023.98px) and (max-height: 480px) {
  .viewtab {
   min-height: 2.5rem;
  }
 }
</style>
