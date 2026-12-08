<script lang="ts">
 /**
  * A server: the feature sidebar, the plate, and the chat sheet laid over its right edge.
  * On small screens one of the three is shown at a time, switched by the bottom tabs.
  * A server without Ayako has no features and no chat, so its page gets the whole plate.
  */
 import { afterNavigate, invalidateAll } from '$app/navigation';
 import ChatSheet from '$lib/components/chat/ChatSheet.svelte';
 import type { ChatItem } from '$lib/components/chat/types.js';
 import type { AssistantItems } from '$lib/scripts/index.js';
 import FeatureSidebar from '$lib/components/guild/FeatureSidebar.svelte';
 import { dropLivePlugins, pluginsOf } from '$lib/stores/livePlugins.svelte.js';
 import { getGuildIconUrl } from '$lib/utils/discord.js';
 import { trackServerVisit } from '$lib/utils/serverTracking.js';
 import type { Snippet } from 'svelte';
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
 let view = $state<View>('main');
 const tabs: { id: View; label: string }[] = [
  { id: 'main', label: 'Server' },
  { id: 'chat', label: 'Chat' },
  { id: 'features', label: 'Features' }
 ];

 // Following a link from the feature list shows the page it opened.
 afterNavigate(() => (view = 'main'));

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

{#if !data.guild.hasBot}
 <section class="h-full min-h-0 overflow-y-auto" aria-label="Server">
  {@render children()}
 </section>
{:else}
<div class="guild h-full min-h-0 flex flex-col">
 <div class="flex-1 min-h-0 flex" data-view={view}>
  <div class="pane features lg:w-56 shrink-0 min-h-0">
   <FeatureSidebar guild={data.guild} plugins={pluginsOf(data.guild.id, data.plugins)} {baseURL} />
  </div>
  <section class="pane main flex-1 min-w-0 min-h-0 overflow-y-auto relative" aria-label="Server">
   {@render children()}
  </section>
  <div class="pane chat lg:w-[26rem] xl:w-[28rem] shrink-0 min-h-0 relative z-2">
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
    onclick={() => (view = tab.id)}
   >
    {tab.label}
   </button>
  {/each}
 </nav>
</div>
{/if}

<style>
 .viewtab[aria-current='true'] {
  box-shadow: inset 0 2px 0 var(--accent);
 }
 @media (max-width: 1023px) {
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
 }
</style>
