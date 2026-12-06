<script lang="ts">
 /**
  * Server overview: the state in words, the bots on the server, unfinished work pinned on as
  * paper slips, the engraved index of running features and the features not set up yet.
  * A server without Ayako shows only the invite slip.
  */
 import Bloom from '$lib/components/design/Bloom.svelte';
 import Flourish from '$lib/components/design/Flourish.svelte';
 import Leaf from '$lib/components/design/Leaf.svelte';
 import NotJoined from '$lib/components/guild/NotJoined.svelte';
 import Tape from '$lib/components/design/Tape.svelte';
 import { pluginState } from '$lib/utils/settingsNav.js';
 import type { PageData } from './$types';

 const { data }: { data: PageData } = $props();
 const guild = $derived(data.guild);
 const baseURL = $derived(`/guilds/${guild.id}`);
 const plugins = $derived(data.plugins ?? []);
 const running = $derived(plugins.filter((p) => pluginState(p) === 'grown'));
 const missingBot = $derived(plugins.filter((p) => pluginState(p) === 'bud'));
 const switchedOff = $derived(plugins.filter((p) => pluginState(p) === 'out' && p.rows > 0));
 const notSetUp = $derived(plugins.filter((p) => pluginState(p) === 'out' && p.rows === 0));
 const bots = $derived(
  [...new Map(plugins.filter((p) => p.bot).map((p) => [p.bot!.key, p])).values()].sort((a, b) =>
   a.name.localeCompare(b.name)
  )
 );
 const members = $derived(data.details?.memberCount);

 const sentence = $derived(
  data.plugins === null
   ? 'The feature list could not be loaded'
   : `${members ? `${members.toLocaleString('en')} members, ` : ''}${running.length} of ${plugins.length} features running`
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

 <p class="relative mt-4 flex flex-wrap gap-x-5 gap-y-1 font-mono text-xs text-paper-dim" aria-label="Bots on this server">
  <span class="inline-flex items-center gap-1.5">
   <Leaf state="grown" />Ayako
  </span>
  {#each bots as p (p.bot!.key)}
   <span class="inline-flex items-center gap-1.5" class:text-paper-faint={!p.bot!.present}>
    <Leaf state={p.bot!.present ? 'grown' : 'out'} />Ayako | {p.name}{p.bot!.present ? '' : ', not on this server'}
   </span>
  {/each}
 </p>

 {#if missingBot.length}
  <section class="relative mt-9" aria-labelledby="l-unfinished">
   <h2 id="l-unfinished" class="section-label mb-3">Unfinished</h2>
   <div class="slips">
    {#each missingBot as p, i (p.setting)}
     <div class="pinned slip on-sheet">
      {#if i === 0}<Tape class="-top-2.5 left-9" angle={-4} />{/if}
      <a href="{baseURL}/{p.setting}" class="font-display text-lg font-600 hover:text-petal-ink">{p.title}</a>
      <span class="det">Set up, but it runs on Ayako | {p.name}, which is not on this server.</span>
      <a href="https://ayakobot.com/bots" target="_blank" rel="noopener noreferrer" class="btn-quill min-h-8.5 px-3.5 text-sm">Add the bot</a>
     </div>
    {/each}
   </div>
  </section>
 {/if}

 {#if running.length}
  <section class="relative mt-10" aria-labelledby="l-running">
   <h2 id="l-running" class="section-label mb-3">Running</h2>
   <ol class="index">
    {#each running as p (p.setting)}
     <li class="row">
      <a href="{baseURL}/{p.setting}" class="font-display text-[1.0625rem] font-600 text-paper hover:text-accent-bright focus-ring">{p.title}</a>
      <span class="text-[0.95rem] text-paper-dim">{p.multiRow && p.rows ? `${p.rows} ${p.rows === 1 ? 'entry' : 'entries'}` : 'On'}</span>
     </li>
    {/each}
   </ol>
  </section>
 {/if}

 {#if switchedOff.length}
  <section class="relative mt-10" aria-labelledby="l-off">
   <h2 id="l-off" class="section-label mb-3">Switched off · {switchedOff.length}</h2>
   <ul class="cols">
    {#each switchedOff as p (p.setting)}
     <li><a href="{baseURL}/{p.setting}" class="link-quiet">{p.title}</a></li>
    {/each}
   </ul>
  </section>
 {/if}

 {#if notSetUp.length}
  <section class="relative mt-10" aria-labelledby="l-notsetup">
   <h2 id="l-notsetup" class="section-label mb-3">Not set up · {notSetUp.length}</h2>
   <ul class="cols">
    {#each notSetUp as p (p.setting)}
     <li><a href="{baseURL}/{p.setting}" class="link-quiet">{p.title}</a></li>
    {/each}
   </ul>
  </section>
 {/if}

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
 .slips {
  display: flex;
  flex-direction: column;
  padding: 2px 8px 4px 2px;
 }
 .pinned {
  position: relative;
  display: grid;
  grid-template-columns: 7rem 1fr auto;
  gap: 4px 16px;
  align-items: center;
  padding: 13px 16px;
  background: var(--sheet-warm);
  color: var(--quill);
  border: 1px solid rgba(44, 38, 24, 0.15);
  border-radius: 0.4rem 1.2rem 0.5rem 1.4rem;
  box-shadow:
   0 2px 4px rgba(0, 0, 0, 0.22),
   0 10px 22px rgba(0, 0, 0, 0.26);
  transition:
   transform 0.45s var(--ease-organic),
   box-shadow 0.45s var(--ease-organic);
 }
 .pinned + .pinned {
  margin-top: -7px;
 }
 .pinned:nth-child(odd) {
  transform: rotate(-0.55deg);
  background: var(--sheet);
 }
 .pinned:nth-child(even) {
  transform: rotate(0.5deg) translateX(8px);
 }
 .pinned:hover,
 .pinned:focus-within {
  transform: translateY(-3px);
  z-index: 2;
 }
 .det {
  font-size: 0.95rem;
  line-height: 1.4;
  color: var(--quill-soft);
 }
 .index {
  list-style: none;
  margin: 0;
  padding: 0;
  counter-reset: r;
  border-top: 1px solid var(--plate-4);
 }
 .row {
  display: grid;
  grid-template-columns: 28px 1fr auto;
  gap: 0 12px;
  align-items: baseline;
  padding: 9px 0;
  border-bottom: 1px solid var(--plate-4);
 }
 .row::before {
  counter-increment: r;
  content: counter(r, decimal-leading-zero);
  font: 400 11px var(--font-mono);
  color: var(--paper-faint);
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
 @media (max-width: 640px) {
  .pinned {
   grid-template-columns: 1fr auto;
  }
  .det {
   grid-column: 1 / -1;
   grid-row: 2;
  }
 }
</style>
