<script lang="ts" module>
 import type { EmbedDraft } from './embed.js';

 /** What the page keeps of an entry while another one is open, so a draft survives the switch. */
 export type Stashed = {
  draft: EmbedDraft;
  /** The stored design as this builder writes it; null when it could not be loaded. */
  stored: string | null;
 };
</script>

<script lang="ts">
 /**
  * The builder for one saved embed: preview, placeholders, form, JSON in and out, and saving.
  * The page mounts one editor per entry (keyed by its id). Nothing is sent while typing; the
  * design is written only by the Save button. A design that could not be loaded cannot be
  * saved, so an empty draft never overwrites what is stored.
  */
 import Button from '$lib/components/generic/Button.svelte';
 import clsx from 'clsx';
 import { onDestroy, onMount, untrack } from 'svelte';
 import PlaceholderPanel from '../shared/PlaceholderPanel.svelte';
 import { insertAtCaret, type PlaceholderGroup } from '../shared/placeholders.js';
 import { loadDesign, saveDesign } from './api.js';
 import {
  canonical,
  emptyDraft,
  fromEmbed,
  limitProblems,
  limits,
  toEmbed,
  totalLength
 } from './embed.js';
 import EmbedForm from './EmbedForm.svelte';
 import EmbedJson from './EmbedJson.svelte';
 import EmbedPreview from './EmbedPreview.svelte';

 let {
  guildId,
  rowId,
  groups = null,
  selected = $bindable(null),
  stash,
  ondirty,
  onsaved
 }: {
  /** null for a person's own embed, which has no feature and no placeholders. */
  guildId: string | null;
  rowId: string;
  groups?: PlaceholderGroup[] | null;
  /** The setting of the feature this message is for. */
  selected?: string | null;
  stash: Map<string, Stashed>;
  ondirty: (rowId: string, dirty: boolean) => void;
  onsaved?: () => void;
 } = $props();

 // Read once: the page creates a new editor for every entry.
 const kept = untrack(() => stash.get(rowId));

 let draft = $state<EmbedDraft>(kept?.draft ?? emptyDraft());
 let stored = $state<string | null>(kept?.stored ?? null);
 let loading = $state(!kept || kept.stored === null);
 let loadMessage = $state<string | null>(null);

 const group = $derived(groups?.find((g) => g.setting === selected) ?? null);
 const current = $derived(JSON.stringify(toEmbed(draft)));
 const dirty = $derived(stored === null ? current !== '{}' : current !== stored);
 const problems = $derived(limitProblems(draft));
 const total = $derived(totalLength(draft));

 $effect(() => {
  const now = dirty;
  untrack(() => ondirty(rowId, now));
 });

 let alive = true;
 onDestroy(() => {
  alive = false;
  stash.set(rowId, { draft: $state.snapshot(draft), stored });
 });

 const load = async () => {
  loading = true;
  const res = await loadDesign(guildId, rowId);
  if (!alive) return;
  loading = false;
  if (res.state !== 'ok') {
   loadMessage = res.message;
   return;
  }
  // A draft built while the design was out of reach stays; it now counts as unsaved.
  if (current === '{}' || current === stored) draft = fromEmbed(res.design.json);
  stored = canonical(res.design.json);
 };
 onMount(() => {
  if (loading) void load();
 });

 // ---- saving
 type Note = { ok: boolean; text: string };
 let saving = $state(false);
 let saveNote = $state<Note | null>(null);

 const save = async () => {
  if (saving || stored === null || problems.length) return;
  saving = true;
  saveNote = null;
  const sent = current;
  const res = await saveDesign(guildId, rowId, toEmbed(draft));
  if (!alive) {
   // Another entry was opened meanwhile; the kept copy learns what is stored now.
   const left = stash.get(rowId);
   if (res.state === 'ok' && left) stash.set(rowId, { ...left, stored: sent });
   return;
  }

  if (res.state === 'ok') {
   stored = sent;
   saveNote = { ok: true, text: 'Saved.' };
   onsaved?.();
  } else if (res.state === 'refused') {
   saveNote = { ok: false, text: res.message };
  } else if (res.state === 'unavailable') {
   saveNote = {
    ok: false,
    text:
     res.message ??
     'Saving from the dashboard is not available yet. Copy the JSON to keep this embed.'
   };
  } else {
   // The write may have landed after the timeout: look at what is stored, keep the draft.
   const check = await loadDesign(guildId, rowId);
   if (!alive) return;
   if (check.state === 'ok') {
    stored = canonical(check.design.json);
    saveNote =
     stored === sent
      ? { ok: true, text: 'Saved.' }
      : {
         ok: false,
         text: 'No answer in time, and the embed was not saved. Your changes are still here.'
        };
    if (stored === sent) onsaved?.();
   } else {
    saveNote = {
     ok: false,
     text:
      'No answer in time. It is unclear whether the embed was saved. Your changes are still here.'
    };
   }
  }
  saving = false;
 };

 // ---- the sticky bar: a focused control scrolls to just above it
 let bar = $state<HTMLElement | null>(null);
 let barHeight = $state(0);
 // On a desktop too narrow for two columns the preview sticks to the top instead (see the style block).
 let preview = $state<HTMLElement | null>(null);
 let previewHeight = $state(0);
 // Chrome scrolls a focused textarea to its caret and ignores scroll-margin, so this catches it.
 const clearBar = (e: FocusEvent) => {
  const el = e.target;
  if (!(el instanceof HTMLElement) || !bar) return;
  const box = el.getBoundingClientRect();
  const under =
   preview && getComputedStyle(preview).position === 'sticky'
    ? box.top < preview.getBoundingClientRect().bottom
    : false;
  if (box.bottom > bar.getBoundingClientRect().top || under) el.scrollIntoView({ block: 'nearest' });
 };

 // Tab follows the picture: beside the form the preview column comes second in the source, and
 // stacked above the form it comes first. The grid places both either way (see the style block).
 let split = $state<HTMLElement | null>(null);
 let side = $state<HTMLElement | null>(null);
 let width = $state(0);
 $effect(() => {
  void width;
  if (!split || !side) return;
  const beside = getComputedStyle(side).position === 'sticky';
  if (beside !== (split.lastElementChild === side)) split[beside ? 'append' : 'prepend'](side);
 });

 // Ctrl+S (Cmd+S) saves the open design instead of saving the web page.
 const saveKey = (e: KeyboardEvent) => {
  if (!(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey || e.key.toLowerCase() !== 's') return;
  e.preventDefault();
  if (!loading && dirty) void save();
 };

 // ---- placeholders go to the caret of the text field that last had focus
 let lastField: HTMLInputElement | HTMLTextAreaElement | null = null;
 let insertNote = $state('');

 const remember = (e: FocusEvent) => {
  const el = e.target;
  if (
   (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) &&
   el.dataset.ph !== undefined
  ) {
   lastField = el;
   insertNote = '';
  }
 };
 const insert = (token: string) => {
  if (!lastField?.isConnected) {
   insertNote = 'Click into a text field of the embed first, then choose the placeholder.';
   return;
  }
  insertAtCaret(lastField, token);
 };
</script>

<svelte:window onkeydown={saveKey} />

<div class="eb-editor mt-10" bind:clientWidth={width}>
 {#if loading}
  <p class="text-paper-dim" role="status">Loading the embed.</p>
 {:else}
  {#if stored === null}
   <div class="panel p-4 mb-6">
    <p class="text-paper">This embed could not be loaded. {loadMessage ?? ''}</p>
    <p class="mt-1 text-sm text-paper-dim max-w-prose">
     {#if guildId}
      Saving is off until it loads. An embed built here can still be copied as JSON and imported in Discord with
      <span class="chip">/embed-builder create</span>.
     {:else}
      Saving is off until it loads. An embed built here can still be copied as JSON.
     {/if}
    </p>
    <div class="mt-3">
     <Button variant="secondary" size="sm" onclick={load}>Try again</Button>
    </div>
   </div>
  {/if}

  <!-- Focused controls stop above the sticky bar instead of under it. -->
  <div
   class="eb-split"
   style:--eb-bar-space="{barHeight + 24}px"
   style:--eb-top-space="{previewHeight + 16}px"
   onfocusin={clearBar}
   bind:this={split}
  >
   <div class="eb-side" bind:this={side}>
    <div class="eb-preview" bind:this={preview} bind:offsetHeight={previewHeight}>
     <EmbedPreview {draft} plain={!guildId} />
    </div>
    <EmbedJson bind:draft />
    {#if guildId}<PlaceholderPanel {groups} bind:selected oninsert={insert} />{/if}
    {#if insertNote}<p class="text-sm text-warning" role="status">{insertNote}</p>{/if}
   </div>
   <div class="eb-main min-w-0" onfocusin={remember}>
    <EmbedForm bind:draft {group} plain={!guildId} />
   </div>
  </div>

  <!-- Stays in view while the form scrolls, so the outcome of Save is always visible. -->
  <div class="eb-bar panel mt-8 px-4 py-3" bind:offsetHeight={barHeight} bind:this={bar}>
   <div class="eb-msgs" aria-live="polite">
    {#if problems.length}
     <p class="mb-1.5 text-sm text-danger">
      {problems[0]}
      {#if problems.length > 1}{problems.length - 1} more over the limit.{/if}
     </p>
    {/if}
    {#if saveNote && !saveNote.ok}<p class="mb-1.5 text-sm text-danger">{saveNote.text}</p>{/if}
   </div>
   <div class="eb-row flex flex-wrap items-center gap-x-3 gap-y-2">
    <p class="mr-auto text-sm text-paper-dim" role="status">
     <!-- With a problem line, the line itself says what to shorten. -->
     {#if problems.length}{:else if stored === null}
      Not loaded, so it cannot be saved.
     {:else if dirty}
      Changes are not saved.
     {:else if saveNote?.ok}
      {saveNote.text}
     {/if}
    </p>
    <span
     class={clsx(
      'font-mono text-[0.6875rem]',
      total > limits.total ? 'text-danger' : 'text-paper-faint'
     )}
     class:eb-count-spare={problems.length > 0}
     title="Characters Discord counts across the whole embed"
    >
     {total} / {limits.total}
    </span>
    <Button
     size="sm"
     loading={saving}
     disabled={saving || !dirty || stored === null || problems.length > 0}
     onclick={save}
    >
     Save
    </Button>
   </div>
  </div>
 {/if}
</div>

<style>
 .eb-editor {
  container: eb-editor / inline-size;
 }
 .eb-split {
  display: grid;
  gap: 2rem;
 }
 .eb-side {
  display: grid;
  gap: 1rem;
  /* Room for the tape that sticks out above the preview. */
  padding-top: 0.75rem;
  min-width: 0;
 }
 /* Wide enough for two columns: the form on the left, the preview stays in view on the right. */
 @container (min-width: 50rem) {
  .eb-split {
   grid-template-columns: minmax(0, 1fr) minmax(0, 24rem);
   align-items: start;
  }
  .eb-side {
   order: 2;
   position: sticky;
   top: 1rem;
   max-height: calc(100vh - 9rem);
   overflow-y: auto;
  }
 }
 .eb-split :global(:is(input, textarea, select, button)) {
  scroll-margin-bottom: var(--eb-bar-space);
 }
 /*
  * A desktop pane too narrow for two columns (the sidebar and the chat take the rest): the preview
  * sticks to the top while the form scrolls under it. Phones and tablets keep the plain stack.
  */
 @media (min-width: 1024px) {
  @container eb-editor (max-width: 49.99rem) {
   .eb-split {
    gap: 1rem;
   }
   .eb-side {
    display: contents;
   }
   .eb-preview {
    position: sticky;
    top: 0;
    z-index: 3;
    max-height: 40vh;
    overflow-y: auto;
    padding: 0.75rem 0 0.5rem;
    background: var(--plate-0);
   }
   .eb-main {
    margin-top: 1rem;
   }
   .eb-split :global(:is(input, textarea, select, button)) {
    scroll-margin-top: var(--eb-top-space);
   }
  }
 }
 .eb-bar {
  position: sticky;
  bottom: 0.75rem;
  z-index: 2;
 }
 /* Below the desktop layout the bar is one row, so it stays short on small screens. */
 @media (max-width: 1023.98px) {
  .eb-bar {
   display: flex;
   align-items: center;
   gap: 0.75rem;
  }
  .eb-msgs {
   flex: 0 1 auto;
   min-width: 0;
  }
  .eb-msgs:empty {
   display: none;
  }
  .eb-msgs p {
   margin: 0;
  }
  .eb-row {
   display: contents;
  }
  /* The problem line already names the limit. */
  .eb-count-spare {
   display: none;
  }
 }
</style>
