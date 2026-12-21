<script lang="ts">
 /** Renders one chat item by kind. Text is text nodes plus named mentions, never HTML. */
 import ChatText from './ChatText.svelte';
 import ConfirmCard from './ConfirmCard.svelte';
 import DiscordPreview from './DiscordPreview.svelte';
 import FormCard from './FormCard.svelte';
 import type { ChatItem } from './types.js';

 const {
  item,
  busy = false,
  onconfirm,
  ondismiss,
  onrevert,
  onreview
 }: {
  item: ChatItem;
  /** A chat request is running; a card's decision buttons wait for it. */
  busy?: boolean;
  onconfirm?: (id: string) => void;
  ondismiss?: (id: string) => void;
  onrevert?: (id: string) => void;
  onreview?: (id: string, values: Record<string, string>) => void;
 } = $props();

 let stepsOpen = $state(false);
</script>

{#if item.kind === 'user'}
 <p
  class="self-end max-w-[88%] bg-sheet-deep px-4 py-2.5 rounded-[1.1rem_0.35rem_1.1rem_0.35rem] text-base leading-normal whitespace-pre-line"
 >
  <ChatText text={item.text} />
 </p>
{:else if item.kind === 'assistant'}
 <div class="text-[1.0625rem] leading-relaxed">
  <span class="label-sheet block mb-0.5">Ayako{item.at ? ` · ${item.at}` : ''}</span>
  <p class="whitespace-pre-line"><ChatText text={item.text} /></p>
 </div>
{:else if item.kind === 'steps'}
 <div>
  <button
   type="button"
   class="font-mono text-xs text-quill-soft hover:text-petal-ink"
   aria-expanded={stepsOpen}
   onclick={() => (stepsOpen = !stepsOpen)}
  >
   {stepsOpen ? '-' : '+'}
   {item.steps.length} {item.steps.length === 1 ? 'step' : 'steps'} · {item.seconds.toFixed(1)} s
  </button>
  {#if stepsOpen}
   <ol class="list-none mt-1.5 pl-3.5 border-l-[1.5px] border-leaf-soft font-mono text-xs leading-loose text-quill-soft">
    {#each item.steps as step, i (i)}
     <li><time class="mr-2.5">{step.at}</time>{step.label}</li>
    {/each}
   </ol>
  {/if}
 </div>
{:else if item.kind === 'form'}
 <FormCard {item} onreview={onreview ? (v) => onreview(item.id, v) : undefined} />
{:else if item.kind === 'confirm'}
 <ConfirmCard
  {item}
  {busy}
  onconfirm={() => onconfirm?.(item.id)}
  ondismiss={() => ondismiss?.(item.id)}
  onrevert={onrevert ? () => onrevert(item.id) : undefined}
 />
{:else if item.kind === 'preview'}
 <DiscordPreview {item} />
{/if}
