<script lang="ts">
 /**
  * Server overview: the state in words, the bots on the server, the engraved index of running
  * features and the features not set up yet.
  * A server without Ayako shows only the invite slip.
  */
 import Bloom from '$lib/components/design/Bloom.svelte';
 import Flourish from '$lib/components/design/Flourish.svelte';
 import Leaf from '$lib/components/design/Leaf.svelte';
 import Sprig from '$lib/components/design/Sprig.svelte';
 import NotJoined from '$lib/components/guild/NotJoined.svelte';
 import type { GuildBot } from '$lib/scripts/v3.js';
 import { getMainBotInvite } from '$lib/utils/discord.js';
 import { pluginsOf, refreshPlugins } from '$lib/stores/livePlugins.svelte.js';
 import { hasRunner, isEnabled, parentOf } from '$lib/utils/settingsNav.js';
 import type { PageData } from './$types';

 const { data }: { data: PageData } = $props();
 const guild = $derived(data.guild);
 const baseURL = $derived(`/guilds/${guild.id}`);
 // The list read again by Try again or after a save counts as loaded too.
 const loaded = $derived(pluginsOf(data.guild.id, data.plugins));
 const plugins = $derived(loaded ?? []);
 let retrying = $state(false);
 const retry = async () => {
  if (retrying) return;
  retrying = true;
  await refreshPlugins(guild.id);
  retrying = false;
 };
 // Features and their extras, as the sidebar lists them. An extra has no entry count, and its state
 // only in newer API builds: without one it is left out, as the sidebar leaves its mark plain.
 const features = $derived(
  plugins
   .flatMap((p) => [
    { setting: p.setting, title: p.title, tag: '', on: isEnabled(p), runner: hasRunner(guild, p), rows: p.rows, entries: p.multiRow ? p.rows : 0 },
    ...p.extras.flatMap((e) =>
     'enabled' in e && !parentOf(e) ? [{ setting: e.setting, title: e.title, tag: p.title, on: e.enabled === true, runner: hasRunner(guild, p), rows: 1, entries: 0 }] : []
    )
   ])
   .sort((a, b) => a.title.localeCompare(b.title))
 );
 const running = $derived(features.filter((f) => f.on && f.runner));
 // One group for everything that is off: opening a feature stores its default settings, so a
 // stored row no longer tells a set-up feature from one that was only looked at.
 const idle = $derived([
  { id: 'l-nobot', label: 'Switched on, bot not found', items: features.filter((f) => f.on && !f.runner) },
  { id: 'l-off', label: 'Off', items: features.filter((f) => !f.on) }
 ]);
 // Only the feature bots known to be here: a false `present` is no proof of absence. Several
 // features can share one bot, so it goes by its own name; only newer API builds send that.
 const nameOf = (p: (typeof plugins)[number]) =>
  (p.bot as { name?: string } | null)?.name ?? `Ayako | ${p.name}`;
 const bots = $derived(
  [...new Map(plugins.filter((p) => p.bot?.present).map((p) => [p.bot!.key, nameOf(p)]))]
   .map(([key, name]) => ({ key, name }))
   .sort((a, b) => a.name.localeCompare(b.name))
 );
 // The custom bots whose tokens are stored for this server, with the entries each one runs.
 // Read after the page is up, so the overview never waits for it; no answer leaves the section out.
 let customBots = $state<GuildBot[]>([]);
 $effect(() => {
  const id = guild.id;
  customBots = [];
  if (!guild.hasBot) return;
  void fetch('/api', {
   method: 'POST',
   headers: { 'Content-Type': 'application/json' },
   body: JSON.stringify({ method: 'GET', path: `/guilds/${id}/bots` })
  })
   .then((r) => (r.ok ? r.json() : []))
   .then((found: unknown) => {
    if (guild.id === id && Array.isArray(found)) customBots = found as GuildBot[];
   })
   .catch(() => {});
 });
 const members = $derived(guild.approximate_member_count ?? data.details?.memberCount);
 // Only plugin bots were found. Older API builds do not send the field, and there the main bot is
 // on every server that opens.
 const withoutMain = $derived(guild.hasMainBot === false);

 const sentence = $derived(
  loaded === null
   ? 'The feature list could not be loaded'
   : `${members ? `${members.toLocaleString('en')} members, ` : ''}${running.length} of ${features.length} features running`
 );
</script>

<svelte:head>
 <title>{guild.name} · Ayako Dashboard</title>
</svelte:head>

{#if !guild.hasBot}
 <NotJoined {guild} />
{:else}
<div class="relative px-5 sm:px-8 lg:pl-6 lg:pr-14 pt-8 pb-16 max-w-3xl">
 <div class="engraving" aria-hidden="true">
  <Bloom size={330} color="var(--plate-4)" />
 </div>

 <p class="section-label relative">Server · Overview</p>
 <h1 class="relative mt-2 font-display text-[2.25rem] sm:text-[2.875rem] font-600 leading-none tracking-[-0.015em] text-paper">
  {guild.name}
 </h1>
 <p class="relative mt-2.5 font-display italic text-xl text-paper-dim">{sentence}.</p>
 {#if loaded === null}
  <!-- aria-disabled, so a keyboard user keeps focus on it while the list is read again. -->
  <button
   type="button"
   class="btn-secondary relative mt-4 px-4 py-2 text-sm"
   aria-disabled={retrying}
   aria-busy={retrying}
   onclick={retry}
  >
   Try again
  </button>
 {/if}

 {#if !withoutMain || bots.length}
 <p class="bots relative mt-4 flex flex-wrap gap-x-5 gap-y-1 font-mono text-xs text-paper-dim" aria-label="Bots on this server">
  {#if !withoutMain}
   <span class="inline-flex items-center gap-1.5">
    <Leaf state="grown" />Ayako
   </span>
  {/if}
  {#each bots as bot, i (bot.key)}
   <span class="inline-flex items-center gap-1.5" style="--i:{Math.min(i + 1, 6)}">
    <Leaf state="grown" />{bot.name}
   </span>
  {/each}
 </p>
 {/if}
 {#if withoutMain}
  <p class="relative mt-4 text-sm text-paper-dim">
   The main Ayako bot was not found on this server. Features without a bot of their own need it.
   <a class="link-quiet" href={getMainBotInvite(guild.id)} target="_blank" rel="noopener noreferrer">Add it to this server</a>
  </p>
 {/if}

 {#if running.length}
  <section class="relative mt-10" aria-labelledby="l-running">
   <h2 id="l-running" class="section-label mb-3">Running</h2>
   <div class="sprout" aria-hidden="true"><Sprig size={54} color="var(--plate-4)" /></div>
   <ol class="index">
    {#each running as p (p.setting)}
     <li class="row">
      <a href="{baseURL}/{p.setting}" class="font-display text-[1.0625rem] font-600 text-paper hover:text-accent-bright focus-ring"
       >{p.title}{#if p.tag}{' '}<span
         class="font-mono text-[0.625rem] font-400 uppercase tracking-[0.1em] text-paper-faint ml-1.5 whitespace-nowrap"
         aria-hidden="true">{p.tag}</span
        ><span class="sr-only"> (part of {p.tag})</span>{/if}</a
      >
      <span class="text-[0.95rem] text-paper-dim">{p.entries ? `${p.entries} ${p.entries === 1 ? 'entry' : 'entries'}` : 'On'}</span>
     </li>
    {/each}
   </ol>
  </section>
 {/if}

 {#if customBots.length}
  <section class="relative mt-10" aria-labelledby="l-bots">
   <h2 id="l-bots" class="section-label mb-3">Your bots · {customBots.length}</h2>
   <ul class="border-t border-solid border-plate-4">
    {#each customBots as bot (bot.id)}
     <li class="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-solid border-plate-4 py-2.5">
      <span class="inline-flex min-w-0 items-center gap-2.5 sm:w-52 lg:w-auto lg:max-w-full">
       {#if bot.avatarUrl}
        <img src={bot.avatarUrl} alt="" width="28" height="28" class="h-7 w-7 shrink-0 rounded-full object-cover" />
       {:else}
        <span class="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-solid border-line bg-plate-3 text-paper-dim">
         <span class="i-tabler-robot text-sm" aria-hidden="true"></span>
        </span>
       {/if}
       <span class="truncate font-display text-[1.0625rem] font-600 text-paper" title={bot.name ?? bot.id}>{bot.name ?? bot.id}</span>
      </span>
      <span class="flex flex-wrap gap-1.5">
       {#each bot.plugins as p (p.setting + '/' + p.rowId)}
        <a
         href="{baseURL}/{p.setting}?row={p.rowId}"
         class="inline-flex items-center rounded-[0.35rem_1rem_0.35rem_1rem] border border-solid border-line px-2.5 py-1 text-sm text-paper-dim transition-colors duration-200 hover:bg-plate-3 hover:text-paper focus-ring"
        >
         {p.title}
        </a>
       {/each}
      </span>
     </li>
    {/each}
   </ul>
  </section>
 {/if}

 {#each idle.filter((g) => g.items.length) as group (group.id)}
  <section class="relative mt-10" aria-labelledby={group.id}>
   <h2 id={group.id} class="section-label mb-3">{group.label} · {group.items.length}</h2>
   <ul class="cols">
    {#each group.items as p (p.setting)}
     <li>
      <a href="{baseURL}/{p.setting}" class="link-quiet"
       >{p.title}{#if p.tag}{' '}<span
         class="font-mono text-[0.625rem] uppercase tracking-[0.1em] text-paper-faint ml-1.5 whitespace-nowrap"
         aria-hidden="true">{p.tag}</span
        ><span class="sr-only"> (part of {p.tag})</span>{/if}</a
      >
     </li>
    {/each}
   </ul>
  </section>
 {/each}

 <Flourish class="mx-auto mt-10" />
</div>
{/if}

<style>
 .engraving {
  position: absolute;
  left: -70px;
  top: -90px;
  opacity: 0.45;
  pointer-events: none;
  transform-origin: 50% 100%;
  animation: sway 12s ease-in-out infinite;
 }
 /* Each bot's leaf unfurls once, one after the other. */
 .bots :global(.leaf) {
  animation: unfurl 300ms var(--ease-organic) backwards;
  animation-delay: calc(var(--i, 0) * 70ms);
 }
 @keyframes unfurl {
  from {
   opacity: 0;
   transform: rotate(-120deg) scale(0.4);
  }
 }
 /* A sprig grows from the right end of the index rule. Zero height, so nothing moves. */
 .sprout {
  position: relative;
  height: 0;
  pointer-events: none;
 }
 .sprout :global(svg) {
  position: absolute;
  right: 14px;
  bottom: -2px;
  transform-origin: 50% 100%;
  transform: rotate(16deg);
 }
 .sprout :global(path) {
  stroke-dasharray: 130 260;
  animation: ink 700ms var(--ease-organic) 350ms backwards;
 }
 @keyframes ink {
  from {
   stroke-dashoffset: 140;
  }
 }
 .index {
  position: relative;
  list-style: none;
  margin: 0;
  padding: 0;
  counter-reset: r;
  border-top: 1px solid transparent;
 }
 /* The top rule is drawn in from the left; the transparent border keeps its pixel. */
 .index::before {
  content: '';
  position: absolute;
  left: 0;
  right: 0;
  top: -1px;
  border-top: 1px solid var(--plate-4);
  transform-origin: 0 50%;
  animation: rule 500ms var(--ease-organic) backwards;
 }
 @keyframes rule {
  from {
   transform: scaleX(0);
  }
 }
 .row {
  display: grid;
  grid-template-columns: 28px 1fr auto;
  gap: 0 12px;
  align-items: baseline;
  padding: 9px 0;
  border-bottom: 1px solid var(--plate-4);
 }
 /* On touch the whole row opens its feature, and the 44 px links keep their text centred. */
 @media (pointer: coarse) {
  .row {
   position: relative;
  }
  .row a {
   display: inline-flex;
   align-items: center;
  }
  .row a::after {
   content: '';
   position: absolute;
   inset: 0;
  }
  .cols a {
   display: inline-flex;
   align-items: center;
  }
 }
 .row::before {
  counter-increment: r;
  content: counter(r, decimal-leading-zero);
  font: 400 11px var(--font-mono);
  color: var(--paper-faint);
  transition: color 200ms var(--ease-organic);
 }
 /* The numeral takes the accent with its link. */
 .row:has(a:hover)::before,
 .row:focus-within::before {
  color: var(--accent);
 }
 .cols {
  columns: 3 10rem;
  list-style: none;
  margin: 0;
  padding: 0;
 }
 .cols li {
  padding: 2px 0;
  break-inside: avoid;
 }
 /* The global rule shortens durations but keeps delays; these start late, so drop them whole. */
 @media (prefers-reduced-motion: reduce) {
  .bots :global(.leaf),
  .sprout :global(path),
  .index::before {
   animation: none;
  }
 }
</style>
