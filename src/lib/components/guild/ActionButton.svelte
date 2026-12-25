<script lang="ts">
 /**
  * One runnable action of a settings row. The first press asks the API what would happen and
  * shows that as a card; the action runs when the card is confirmed.
  */
 import { tick } from 'svelte';
 import ChatText from '$lib/components/chat/ChatText.svelte';
 import Button from '$lib/components/generic/Button.svelte';
 import type { ActionCard, RowAction } from '$lib/scripts/v3.js';
 import { actionPath, callApi } from './pluginApi.js';

 const { guildId, action, onran }: { guildId: string; action: RowAction; onran: () => void } = $props();

 let card = $state<ActionCard | null>(null);
 let busy = $state(false);
 let error = $state('');
 let summary = $state('');
 let bar = $state<HTMLElement>();
 let cardEl = $state<HTMLElement>();
 let heading = $state<HTMLElement>();

 const wide = () => matchMedia('(min-width: 1024px)').matches;
 // The card takes the button's place, so the focus follows it there and back. Below lg the
 // page stays where the finger left it.
 const back = async () => {
  card = null;
  await tick();
  bar?.querySelector('button')?.focus({ preventScroll: !wide() });
 };
 const keys = (e: KeyboardEvent) => {
  if (e.key === 'Escape' && card && !busy && cardEl?.contains(document.activeElement)) void back();
 };

 const check = async () => {
  busy = true;
  error = '';
  summary = '';
  const res = await callApi<ActionCard>('POST', actionPath(guildId, action.name, 'check'), action.body);
  busy = false;
  if (!res.ok) {
   error = res.message;
   return;
  }
  card = res.body;
  await tick();
  // The heading, never the run button: running is a choice made on the card.
  heading?.focus({ preventScroll: true });
  if (wide()) cardEl?.scrollIntoView({ block: 'nearest' });
 };

 const run = async () => {
  busy = true;
  error = '';
  const res = await callApi<{ summary?: string }>('POST', actionPath(guildId, action.name, 'run'), action.body);
  busy = false;
  void back();
  if (res.ok) summary = res.body?.summary ?? 'Done.';
  else error = res.message;
  // After a timeout or a server error the action may still have run, so the page is read again.
  // It is never sent a second time from here.
  if (res.ok || res.status >= 500) onran();
 };
</script>

<svelte:window onkeydown={keys} />

<div class="mt-3">
 {#if card}
  <!-- tabindex -1: a click on the card's text keeps focus in the card, so Escape still closes it. -->
  <div bind:this={cardEl} tabindex="-1" class="panel max-w-lg p-4 outline-none" role="group" aria-label={card.title}>
   <p bind:this={heading} tabindex="-1" class="font-display text-base font-600 text-paper">{card.title}</p>
   {#if card.rows?.length || card.channels?.length}
    <dl class="mt-2 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
     {#each card.rows ?? [] as r (r.label)}
      <dt class="text-paper-dim">{r.label}</dt>
      <dd class="min-w-0 break-words text-paper"><ChatText text={r.value} plain /></dd>
     {/each}
     {#if card.channels?.length}
      <dt class="text-paper-dim">{card.channels.length === 1 ? 'Channel' : 'Channels'}</dt>
      <dd class="min-w-0 break-words text-paper">
       <ChatText text={card.channels.map((id) => `<#${id}>`).join(', ')} plain />
      </dd>
     {/if}
    </dl>
   {/if}
   {#if card.consequences?.length}
    <ul class="mt-2 list-disc pl-4.5 text-sm text-paper-dim">
     {#each card.consequences as line (line)}<li><ChatText text={line} plain /></li>{/each}
    </ul>
   {/if}
   <div class="mt-3 flex flex-wrap gap-2">
    <Button size="sm" loading={busy} onclick={run}>{action.label}</Button>
    <Button variant="ghost" size="sm" disabled={busy} onclick={back}>Cancel</Button>
   </div>
  </div>
 {:else}
  <div bind:this={bar} class="flex flex-wrap items-center gap-x-3 gap-y-1">
   <Button variant="secondary" size="sm" loading={busy} onclick={check}>{action.label}</Button>
   {#if action.description}<span class="text-sm text-paper-dim">{action.description}</span>{/if}
  </div>
 {/if}
 {#if summary}<p class="mt-2 text-sm text-paper-dim" aria-live="polite"><ChatText text={summary} plain /></p>{/if}
 {#if error}<p class="mt-2 text-sm text-danger" role="alert"><ChatText text={error} plain /></p>{/if}
</div>
