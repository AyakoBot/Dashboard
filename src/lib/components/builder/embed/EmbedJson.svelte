<script lang="ts">
 /** The embed as JSON: copied out, or pasted in to replace what the form holds. */
 import Button from '$lib/components/generic/Button.svelte';
 import clsx from 'clsx';
 import { tick } from 'svelte';
 import { exportJson, parseEmbedJson, type EmbedDraft } from './embed.js';

 let { draft = $bindable() }: { draft: EmbedDraft } = $props();

 const uid = $props.id();
 let open = $state(false);
 let text = $state('');
 let note = $state<{ ok: boolean; text: string } | null>(null);

 // Closing the box hands the focus back to Paste JSON, so it never drops to the page.
 let opener = $state<HTMLElement | null>(null);
 const close = async () => {
  open = false;
  await tick();
  opener?.querySelector<HTMLElement>('button:last-of-type')?.focus();
 };

 const show = async () => {
  open = true;
  await tick();
  document.getElementById(`${uid}-json`)?.focus();
 };

 const copy = async () => {
  const json = exportJson(draft);
  try {
   await navigator.clipboard.writeText(json);
   note = { ok: true, text: 'Copied.' };
  } catch {
   text = json;
   note = { ok: false, text: 'The browser blocked copying. The JSON is in the box.' };
   void show();
  }
 };

 const usePasted = () => {
  const res = parseEmbedJson(text);
  if (!res.ok) {
   note = { ok: false, text: res.message };
   return;
  }
  draft = res.draft;
  text = '';
  void close();
  note = { ok: true, text: 'The embed now shows the pasted JSON.' };
 };
</script>

<div>
 <div class="flex flex-wrap items-center gap-2" bind:this={opener}>
  <Button variant="ghost" size="sm" onclick={copy}>Copy JSON</Button>
  <Button
   variant="ghost"
   size="sm"
   ariaExpanded={open}
   onclick={() => {
    note = null;
    if (open) open = false;
    else void show();
   }}
  >
   Paste JSON
  </Button>
 </div>
 <div aria-live="polite">
  {#if note}<p class={clsx('mt-1.5 text-sm', note.ok ? 'text-paper-dim' : 'text-danger')}>
    {note.text}
   </p>{/if}
 </div>
 {#if open}
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div
   class="panel p-4 mt-2"
   onkeydown={(e) => {
    if (e.key !== 'Escape') return;
    e.preventDefault();
    void close();
   }}
  >
   <label for="{uid}-json" class="font-500 text-paper">Embed JSON</label>
   <p class="mt-0.5 text-sm text-paper-dim">
    One embed, a list of embeds or a whole message. The first embed is used.
   </p>
   <textarea
    id="{uid}-json"
    class="input-base mt-1.5 min-h-40 font-mono text-sm"
    spellcheck="false"
    bind:value={text}
   ></textarea>
   <div class="mt-2 flex flex-wrap gap-2">
    <Button variant="secondary" size="sm" disabled={!text.trim()} onclick={usePasted}>
     Replace the embed with this JSON
    </Button>
    <Button variant="ghost" size="sm" onclick={close}>Close</Button>
   </div>
  </div>
 {/if}
</div>
