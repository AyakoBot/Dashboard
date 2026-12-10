<script lang="ts">
 /**
  * A pending change: old and new values, the consequences in sentences, one primary button.
  * Confirming turns it into a receipt with a pressed stamp; a failed write shows its reason
  * in the footer. The confirm button is never focused automatically, so Enter in the
  * composer can never confirm a write.
  */
 import { tick } from 'svelte';
 import type { ChatItem } from './types.js';

 type Confirm = Extract<ChatItem, { kind: 'confirm' }>;
 const {
  item,
  busy = false,
  onconfirm,
  ondismiss,
  onrevert
 }: {
  item: Confirm;
  /** A chat request is running: the buttons wait, so a second tap is never swallowed unseen. */
  busy?: boolean;
  onconfirm?: () => void;
  ondismiss?: () => void;
  onrevert?: () => void;
 } = $props();

 // The stamp is pressed when the change is confirmed on this sheet. A receipt that was
 // already stamped when the conversation loaded lies still.
 // svelte-ignore state_referenced_locally
 const arrivedStamped = item.state === 'done';

 // The buttons stay focusable while busy (aria-disabled), so focus never drops to the page.
 // Once the decision lands the footer changes; focus moves to "Change it back" or the title.
 let heading = $state<HTMLElement>();
 let revert = $state<HTMLButtonElement>();
 let deciding = false;
 const decide = (fn?: () => void) => () => {
  if (busy || !fn) return;
  deciding = true;
  fn();
 };
 $effect(() => {
  if (item.state === 'pending' || !deciding) return;
  deciding = false;
  // From lg up the focused title scrolls into view; on a phone the sheet stays where the finger left it.
  void tick().then(() => (revert ?? heading)?.focus({ preventScroll: !matchMedia('(min-width: 1024px)').matches }));
 });

 const footer = $derived(
  item.state === 'pending' || ((item.state === 'failed' || item.state === 'unsure') && !!item.stamp) || (item.state === 'done' && !!onrevert)
 );
</script>

<section class="card-sheet card relative" class:opacity-60={item.state === 'dismissed'} aria-label={item.title}>
 <header class="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 px-5 pt-3.5 pb-2.5 border-b border-quill/15">
  <h3 bind:this={heading} tabindex="-1" class="font-display text-lg font-600 leading-tight">{item.title}</h3>
  {#if item.state === 'done'}
   <span class="stamp" class:press={!arrivedStamped}>{item.stamp ?? 'Saved'}</span>
  {:else if item.state === 'dismissed'}
   <span class="label-sheet">{item.stamp ?? 'Dismissed'}</span>
  {:else if item.state === 'failed'}
   <span class="label-sheet">Failed</span>
  {:else if item.state === 'unsure'}
   <span class="label-sheet">Unclear</span>
  {:else if item.state === 'pending' && item.rows.some((r) => r.from)}
   <span class="label-sheet">Will change</span>
  {/if}
 </header>

 <div class="px-5 py-3.5">
  {#if item.rows.length}
   <dl class="rows">
    {#each item.rows as row (row.label)}
     <dt class="label-sheet leading-8">{row.label}</dt>
     <dd>
      {#if row.from}
       <span class="line-through text-quill-soft">{row.from}</span>
       <span class="font-mono text-[0.6875rem] text-quill-soft mx-1.5" aria-hidden="true">to</span>
       <span class="sr-only">changes to</span>
      {/if}
      <span>{row.to}</span>
     </dd>
    {/each}
   </dl>
  {/if}
  {#if item.consequences.length}
   <ul class="mt-3 pl-5 text-[0.95rem] leading-normal text-quill-soft list-disc marker:text-leaf">
    {#each item.consequences as c (c)}<li>{c}</li>{/each}
   </ul>
  {/if}
 </div>

 {#if footer}
  <footer class="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 pt-3 pb-3.5 border-t border-quill/15">
   {#if item.state === 'pending'}
    <button type="button" class="tap btn-petal min-h-9.5 px-5 text-[0.95rem]" aria-disabled={busy} onclick={decide(onconfirm)}>
     {item.confirmLabel}
    </button>
    <button type="button" class="link-quill text-sm" aria-disabled={busy} onclick={decide(ondismiss)}>Not now</button>
   {:else if (item.state === 'failed' || item.state === 'unsure') && item.stamp}
    <p class="text-[0.95rem] leading-normal text-petal-ink">{item.stamp}</p>
   {:else if item.state === 'done' && onrevert}
    <button bind:this={revert} type="button" class="tap btn-quill min-h-8.5 px-3.5 text-sm" aria-disabled={busy} onclick={() => !busy && onrevert?.()}>
     Change it back
    </button>
   {/if}
  </footer>
 {/if}
</section>

<style>
 /* A dismissed card fades back instead of jumping. */
 .card {
  transition: opacity 300ms var(--ease-organic);
 }
 .rows {
  display: grid;
  grid-template-columns: max-content minmax(0, 1fr);
  gap: 0 18px;
  margin: 0;
  font-size: 15.5px;
 }
 .rows dt,
 .rows dd {
  margin: 0;
  padding: 8px 0;
  border-bottom: 1px solid rgba(44, 38, 24, 0.13);
 }
 /* Values arrive whole (up to 4000 characters, newlines kept): wrap anywhere, scroll when tall. */
 .rows dd {
  min-width: 0;
  max-height: 16rem;
  overflow-y: auto;
  overflow-wrap: anywhere;
  white-space: pre-line;
 }
 .stamp {
  display: inline-block;
  font: 500 11px/1.4 var(--font-mono);
  text-transform: uppercase;
  letter-spacing: 0.14em;
  color: var(--moss);
  border: 2px solid var(--moss);
  border-radius: 999px;
  padding: 3px 12px;
  box-shadow:
   inset 0 0 0 1px var(--sheet-warm),
   0 0 0 1px var(--moss);
  opacity: 0.95;
  transform: rotate(-6deg);
 }
 /* Busy, not disabled: the button keeps focus and only looks unavailable. */
 footer [aria-disabled='true'] {
  opacity: 0.5;
  cursor: not-allowed;
  transform: none;
 }
 .press {
  animation: stamp-press 0.45s var(--ease-organic) backwards;
 }
 /* Touch targets: 44px on coarse pointers, desktop keeps its density. */
 @media (pointer: coarse) {
  .tap {
   min-height: 44px;
  }
 }
 @media (max-width: 520px) {
  .rows {
   grid-template-columns: 1fr;
  }
  .rows dt {
   border: 0;
   padding-bottom: 0;
  }
  .rows dd {
   padding-top: 0;
  }
 }
</style>
