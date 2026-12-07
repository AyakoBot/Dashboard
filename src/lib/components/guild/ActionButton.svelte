<script lang="ts">
 /**
  * One runnable action of a settings row. The first press asks the API what would happen and
  * shows that as a card; the action runs when the card is confirmed.
  */
 import ChatText from '$lib/components/chat/ChatText.svelte';
 import Button from '$lib/components/generic/Button.svelte';
 import type { ActionCard, RowAction } from '$lib/scripts/v3.js';
 import { actionPath, callApi } from './pluginApi.js';

 const { guildId, action, onran }: { guildId: string; action: RowAction; onran: () => void } = $props();

 let card = $state<ActionCard | null>(null);
 let busy = $state(false);
 let error = $state('');
 let summary = $state('');

 const check = async () => {
  busy = true;
  error = '';
  summary = '';
  const res = await callApi<ActionCard>('POST', actionPath(guildId, action.name, 'check'), action.body);
  busy = false;
  if (res.ok) card = res.body;
  else error = res.message;
 };

 const run = async () => {
  busy = true;
  error = '';
  const res = await callApi<{ summary?: string }>('POST', actionPath(guildId, action.name, 'run'), action.body);
  busy = false;
  card = null;
  if (res.ok) summary = res.body?.summary ?? 'Done.';
  else error = res.message;
  // After a timeout or a server error the action may still have run, so the page is read again.
  // It is never sent a second time from here.
  if (res.ok || res.status >= 500) onran();
 };
</script>

<div class="mt-3">
 {#if card}
  <div class="panel max-w-lg p-4" role="group" aria-label={card.title}>
   <p class="font-display text-base font-600 text-paper">{card.title}</p>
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
     {#each card.consequences as line (line)}<li>{line}</li>{/each}
    </ul>
   {/if}
   <div class="mt-3 flex flex-wrap gap-2">
    <Button size="sm" loading={busy} disabled={busy} onclick={run}>{action.label}</Button>
    <Button variant="ghost" size="sm" disabled={busy} onclick={() => (card = null)}>Cancel</Button>
   </div>
  </div>
 {:else}
  <div class="flex flex-wrap items-center gap-x-3 gap-y-1">
   <Button variant="secondary" size="sm" loading={busy} disabled={busy} onclick={check}>{action.label}</Button>
   {#if action.description}<span class="text-sm text-paper-dim">{action.description}</span>{/if}
  </div>
 {/if}
 {#if summary}<p class="mt-2 text-sm text-paper-dim" aria-live="polite">{summary}</p>{/if}
 {#if error}<p class="mt-2 text-sm text-danger" role="alert">{error}</p>{/if}
</div>
