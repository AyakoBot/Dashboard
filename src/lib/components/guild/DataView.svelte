<script lang="ts">
 /**
  * An extra a settings row carries besides its fields. It is drawn by its kind alone: a link, a
  * series of numbers, a leaderboard or an editable ordered list. The view's name is passed back
  * to the API and means nothing here.
  */
 import ChatText from '$lib/components/chat/ChatText.svelte';
 import type { RowView } from '$lib/scripts/v3.js';
 import type { RChannel, RRole } from '@ayako/utility';
 import OrderedList from './OrderedList.svelte';
 import { callApi, viewPath } from './pluginApi.js';

 const {
  guildId,
  view,
  roles,
  channels,
  stamp = ''
 }: {
  guildId: string;
  view: RowView;
  roles: RRole[];
  channels: RChannel[];
  /** Changes whenever the entry's settings do, so the view is read again after a save. */
  stamp?: string;
 } = $props();

 type Entry = { userId: string; name: string | null; avatarUrl: string | null; value: number; note?: string };
 type Loaded = {
  url?: string;
  title?: string;
  points?: number[];
  facts?: { label: string; value: string | number }[];
  unit?: string;
  top?: Entry[];
  own?: { rank: number; value: number } | null;
 };

 const path = $derived(viewPath(guildId, view.name, view.query));
 let loaded = $state<Loaded | null>(null);
 let error = $state('');
 // 409: the feature is switched off, an ordinary state and no failure.
 let off = $state(false);
 // Plain bookkeeping, nothing renders from these two.
 let shownPath = '';
 let turn = 0;
 $effect(() => {
  const asked = path;
  void stamp;
  const mine = ++turn;
  // Another view starts empty. The same view, read again after a save, keeps what it shows
  // until the new answer is in.
  if (asked !== shownPath) {
   shownPath = asked;
   loaded = null;
   error = '';
  }
  void callApi<Loaded>('GET', asked).then((res) => {
   if (mine !== turn) return;
   error = res.ok ? '' : res.message;
   off = !res.ok && res.status === 409;
   if (res.ok) loaded = res.body;
  });
 });

 // Reads the view again in place, for a list whose last change has an unknown outcome.
 const refresh = async () => {
  const asked = path;
  const res = await callApi<Loaded>('GET', asked);
  if (asked === path && res.ok) loaded = res.body;
 };

 let copied = $state(false);
 const copy = async (text: string) => {
  copied = await navigator.clipboard.writeText(text).then(
   () => true,
   () => false
  );
 };

 // A unit can be a custom emote in Discord's markup, <:name:id> or <a:name:id>.
 const emote = (unit: string) => {
  const parts = unit.startsWith('<') && unit.endsWith('>') ? unit.slice(1, -1).split(':') : [];
  if (parts.length !== 3 || !parts[2] || [...parts[2]].some((c) => c < '0' || c > '9')) return null;
  return { name: parts[1], url: `https://cdn.discordapp.com/emojis/${parts[2]}.${parts[0] === 'a' ? 'gif' : 'webp'}?size=32` };
 };
 const amount = (n: number) => n.toLocaleString('en');

 // The series as a line in a 240 by 64 box, 4 units of air above and below.
 const line = (points: number[]) => {
  const min = Math.min(...points);
  const span = Math.max(...points) - min || 1;
  const step = points.length > 1 ? 240 / (points.length - 1) : 0;
  return points.map((p, i) => `${(i * step).toFixed(1)},${(60 - ((p - min) / span) * 56).toFixed(1)}`).join(' ');
 };
</script>

{#snippet unitOf(unit: string)}
 {@const e = emote(unit)}
 {#if e}<img src={e.url} alt={e.name} width="16" height="16" class="inline-block h-4 w-4 align-text-bottom" />{:else}{unit}{/if}
{/snippet}

<div class="mt-5">
 <h3 class="section-label">{view.label}</h3>
 {#if error && off}
  <p class="mt-2 text-sm text-paper-dim">{error}</p>
 {:else if error}
  <p class="mt-2 text-sm text-danger" role="alert"><ChatText text={error} plain /></p>
 {:else if !loaded}
  <p class="mt-2 text-sm text-paper-faint">Loading</p>
 {:else if view.kind === 'link'}
  {#if loaded.url?.startsWith('https://')}
   <p class="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
    <a href={loaded.url} target="_blank" rel="noopener noreferrer" class="link-quiet min-w-0 break-all">{loaded.url}</a>
    <button type="button" class="btn-ghost px-2.5 py-1 text-xs" onclick={() => copy(loaded?.url ?? '')}>
     {copied ? 'Copied' : 'Copy'}
    </button>
   </p>
  {/if}
 {:else if view.kind === 'series'}
  {@const points = loaded.points ?? []}
  {#if loaded.title}<p class="mt-2 text-sm text-paper">{loaded.title}</p>{/if}
  {#if points.length > 1}
   <div class="mt-2 flex max-w-md items-stretch gap-2">
    <div class="flex flex-col justify-between font-mono text-[0.6875rem] text-paper-faint">
     <span>{amount(Math.max(...points))}</span>
     <span>{amount(Math.min(...points))}</span>
    </div>
    <svg viewBox="0 0 240 64" preserveAspectRatio="none" class="h-20 min-w-0 flex-1" role="img" aria-label={loaded.title ?? view.label}>
     <polyline
      points={line(points)}
      fill="none"
      stroke="var(--accent)"
      stroke-width="1.5"
      stroke-linejoin="round"
      stroke-linecap="round"
      vector-effect="non-scaling-stroke"
     />
    </svg>
   </div>
  {/if}
  {#if loaded.facts?.length}
   <dl class="mt-2 flex flex-wrap gap-x-6 gap-y-1 text-sm">
    {#each loaded.facts as fact (fact.label)}
     <div class="flex gap-2"><dt class="text-paper-dim">{fact.label}</dt><dd class="text-paper">{fact.value}</dd></div>
    {/each}
   </dl>
  {/if}
 {:else if view.kind === 'leaderboard'}
  {@const unit = loaded.unit ?? ''}
  {#if loaded.top?.length}
   <ol class="mt-2 max-w-lg border-t border-solid border-line">
    {#each loaded.top as entry, i (entry.userId)}
     <li class="flex items-center gap-3 border-b border-solid border-line py-1.5 text-sm">
      <span class="w-6 shrink-0 text-right font-mono text-xs text-paper-faint">{i + 1}</span>
      {#if entry.avatarUrl}
       <img src={entry.avatarUrl} alt="" width="20" height="20" class="h-5 w-5 shrink-0 rounded-full object-cover" />
      {:else}
       <!-- Keeps the names in one column. -->
       <span class="h-5 w-5 shrink-0" aria-hidden="true"></span>
      {/if}
      <span class="min-w-0 flex-1 truncate text-paper">
       {entry.name ?? entry.userId}
       {#if entry.note}<span class="ml-2 text-xs text-paper-faint">{entry.note}</span>{/if}
      </span>
      <span class="shrink-0 font-mono text-paper">{amount(entry.value)} {@render unitOf(unit)}</span>
     </li>
    {/each}
   </ol>
  {:else}
   <p class="mt-2 text-sm text-paper-dim">Nobody yet.</p>
  {/if}
  {#if loaded.own}
   <p class="mt-2 text-sm text-paper-dim">
    You: place {loaded.own.rank}, {amount(loaded.own.value)} {@render unitOf(unit)}
   </p>
  {/if}
 {:else if view.kind === 'ordered-list'}
  <OrderedList {guildId} list={loaded as never} {roles} {channels} onstale={refresh} />
 {/if}
</div>
