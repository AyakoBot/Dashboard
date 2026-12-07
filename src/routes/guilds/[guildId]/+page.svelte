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
 import { pluginState } from '$lib/utils/settingsNav.js';
 import type { PageData } from './$types';

 const { data }: { data: PageData } = $props();
 const guild = $derived(data.guild);
 const baseURL = $derived(`/guilds/${guild.id}`);
 const plugins = $derived(data.plugins ?? []);
 const running = $derived(plugins.filter((p) => pluginState(p) === 'grown'));
 const switchedOff = $derived(plugins.filter((p) => pluginState(p) === 'out' && p.rows > 0));
 const notSetUp = $derived(plugins.filter((p) => pluginState(p) === 'out' && p.rows === 0));
 // Only the feature bots known to be here: a false `present` is no proof of absence.
 const bots = $derived(
  [...new Map(plugins.filter((p) => p.bot?.present).map((p) => [p.bot!.key, p])).values()].sort((a, b) =>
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

 <p class="bots relative mt-4 flex flex-wrap gap-x-5 gap-y-1 font-mono text-xs text-paper-dim" aria-label="Bots on this server">
  <span class="inline-flex items-center gap-1.5">
   <Leaf state="grown" />Ayako
  </span>
  {#each bots as p, i (p.bot!.key)}
   <span class="inline-flex items-center gap-1.5" style="--i:{Math.min(i + 1, 6)}">
    <Leaf state="grown" />Ayako | {p.name}
   </span>
  {/each}
 </p>

 {#if running.length}
  <section class="relative mt-10" aria-labelledby="l-running">
   <h2 id="l-running" class="section-label mb-3">Running</h2>
   <div class="sprout" aria-hidden="true"><Sprig size={54} color="var(--plate-4)" /></div>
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
