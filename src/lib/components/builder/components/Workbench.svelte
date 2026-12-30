<script lang="ts">
 /**
  * What the two modes of the page share: the preview, the tree editor and the JSON of the
  * message. A saved design (DesignEditor) and a message to send (SendEditor) each wrap it and put
  * their own parts into the snippets. Nothing in here talks to the API.
  */
 import Button from '$lib/components/generic/Button.svelte';
 import clsx from 'clsx';
 import { tick, type Snippet } from 'svelte';
 import { insertAtCaret, type PlaceholderGroup } from '../shared/placeholders.js';
 import ComponentsPreview from './ComponentsPreview.svelte';
 import TreeEditor from './TreeEditor.svelte';
 import {
  exportJson,
  getNode,
  importJson,
  importWindow,
  type Binding,
  type Issue,
  type Tree
 } from './tree.js';

 let {
  tree = $bindable(),
  open = $bindable(null),
  problems,
  group = null,
  bindings,
  files = null,
  keepFiles = false,
  author = null,
  linksOnly = false,
  side,
  under,
  notes,
  status,
  actions
 }: {
  tree: Tree;
  /** The path of the component open in the tree editor. */
  open?: string | null;
  /** What `issues` of tree.ts found. The wrapper decides which checks apply. */
  problems: Issue[];
  /** The feature this message is for, whose placeholders are known. */
  group?: PlaceholderGroup | null;
  /** The actions a button can call; null while the API does not list them. */
  bindings: Binding[] | null;
  /** The files that go out with the message. null where nothing can be attached. */
  files?: File[] | null;
  /** Pasted JSON keeps File components and images that refer to an uploaded file. */
  keepFiles?: boolean;
  /** The webhook profile the message is sent under. */
  author?: { name: string; avatarUrl: string } | null;
  /** A person's own design: link buttons only, no selects, no placeholders. */
  linksOnly?: boolean;
  /** Under the preview. Gets the function that puts a placeholder at the caret. */
  side?: Snippet<[(token: string) => void]>;
  /** Between the editor and the bar. */
  under?: Snippet;
  /** Lines above the buttons of the bar, such as why an action is held back. */
  notes?: Snippet;
  /** The text on the left of the bar. */
  status?: Snippet;
  /** Buttons after Copy JSON and Paste JSON. */
  actions?: Snippet;
 } = $props();

 const uid = $props.id();

 // Any file can sit in a File component; an image shows a picture or a video. Two files of one
 // name are one choice.
 const names = (list: File[]) => [...new Set(list.map((file) => file.name))];
 const attach = $derived(
  files && {
   all: names(files),
   media: names(files.filter((file) => /^(image|video)\//.test(file.type)))
  }
 );
 // The preview shows attached pictures through links that only this tab can read. An effect
 // and no derived, because each link has to be released when the files change.
 let shown = $state.raw<Record<string, { size: number; picture: string | null }>>({});
 $effect(() => {
  // One entry per name, so no link is made that the cleanup below would miss.
  const unique = [...new Map((files ?? []).map((file) => [file.name, file])).values()];
  const made = Object.fromEntries(
   unique.map((file) => [
    file.name,
    { size: file.size, picture: file.type.startsWith('image/') ? URL.createObjectURL(file) : null }
   ])
  );
  shown = made;
  return () =>
   Object.values(made).forEach((entry) => entry.picture && URL.revokeObjectURL(entry.picture));
 });

 // ---- JSON in and out
 let jsonOpen = $state(false);
 let jsonText = $state('');
 let jsonNote = $state<{ ok: boolean; text: string } | null>(null);

 const copy = async () => {
  const text = exportJson(tree);
  const long =
   text.length > importWindow
    ? ` It is ${text.length} characters long, and the import window of the builder in Discord takes ${importWindow}.`
    : '';
  try {
   await navigator.clipboard.writeText(text);
   jsonNote = { ok: !long, text: `Copied.${long}` };
  } catch {
   jsonText = text;
   jsonNote = { ok: false, text: `The browser blocked copying. The JSON is in the box.${long}` };
   void openJson();
  }
 };

 // The box opens below the editor; focusing it brings it into view.
 const openJson = async () => {
  jsonOpen = true;
  await tick();
  document.getElementById(`${uid}-json`)?.focus();
 };

 const usePasted = () => {
  const res = importJson(jsonText, bindings, keepFiles);
  if (!res.ok) {
   jsonNote = { ok: false, text: res.message };
   return;
  }
  tree = res.tree;
  open = null;
  jsonText = '';
  jsonOpen = false;
  jsonNote = res.dropped
   ? {
      ok: false,
      text: `The pasted JSON is now in the editor. ${res.dropped} uploaded files or images were left out, because a saved message can only use links.`
     }
   : { ok: true, text: 'The pasted JSON is now in the editor.' };
 };

 // ---- placeholders go to the caret of the text field that last had focus
 let lastField: HTMLInputElement | HTMLTextAreaElement | null = null;
 let insertNote = $state('');

 const remember = (e: FocusEvent) => {
  const el = e.target;
  if ((el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) && el.dataset.ph !== undefined) {
   lastField = el;
   insertNote = '';
  }
 };
 const insert = (token: string) => {
  if (!lastField?.isConnected) {
   insertNote = 'Click into a text field of a component first, then choose the placeholder.';
   return;
  }
  insertAtCaret(lastField, token);
 };

 // ---- the sticky preview follows the selection within its own scroll box, never the page's
 const marked = $derived(open && getNode(tree, open) ? open : null);
 let sideBox = $state<HTMLElement>();
 let previewBox = $state<HTMLElement>();
 let previewHeight = $state(0);
 $effect(() => {
  if (!marked) return;
  void tick().then(() => {
   // Beside the tree the whole side scrolls; above a narrow tree only the preview does.
   // Stacked below lg, neither scrolls by itself and nothing happens here.
   const scroller = [sideBox, previewBox].find((b) => b && b.scrollHeight > b.clientHeight);
   const el = scroller?.querySelector('[data-sel]');
   if (!scroller || !el) return;
   // Only the part of the box that is on screen counts: before it sticks, it runs past the window.
   const rect = scroller.getBoundingClientRect();
   const top = Math.max(rect.top, 0);
   // The bottom 8rem stay clear for the bar, as the box itself does once it sticks.
   const bottom = Math.min(rect.bottom, innerHeight - 128);
   const at = el.getBoundingClientRect();
   if (at.top < top || at.height > bottom - top) scroller.scrollTop += at.top - top - 8;
   else if (at.bottom > bottom) scroller.scrollTop += at.bottom - bottom + 8;
  });
 });

 // A sticky element rises no higher than the top of its parent. While the editor starts near the
 // bottom of the screen the bar would hang half out of it, so from lg up it waits in its place
 // until the editor has come up far enough.
 let editorBox = $state<HTMLElement>();
 let low = $state(false);
 $effect(() => {
  if (!editorBox || !matchMedia('(min-width: 1024px)').matches) return;
  const watch = new IntersectionObserver(
   ([entry]) => (low = !entry.isIntersecting && entry.boundingClientRect.top > 0),
   { rootMargin: '0px 0px -128px 0px' }
  );
  watch.observe(editorBox);
  return () => watch.disconnect();
 });
</script>

<div class="cb-editor" bind:this={editorBox} style:--cb-top-space="{previewHeight + 16}px">
 <div class="cb-split">
  <div class="cb-side" bind:this={sideBox}>
   <div class="cb-preview" bind:this={previewBox} bind:offsetHeight={previewHeight}>
    <ComponentsPreview {tree} {author} files={shown} selected={marked} plain={linksOnly} />
   </div>
   {@render side?.(insert)}
   {#if insertNote}<p class="text-sm text-warning" role="status">{insertNote}</p>{/if}
  </div>
  <div class="min-w-0" onfocusin={remember}>
   <TreeEditor bind:tree bind:selected={open} {problems} {group} {bindings} {attach} {linksOnly} />
  </div>
 </div>

 {@render under?.()}

 {#if jsonOpen}
  <div class="panel p-4 mt-8">
   <label for="{uid}-json" class="font-500 text-paper">Components JSON</label>
   <p class="mt-0.5 text-sm text-paper-dim">
    A list of components, one component or a whole message, as the builder in Discord and other Components V2
    builders export it.
   </p>
   <textarea
    id="{uid}-json"
    class="input-base mt-1.5 min-h-40 font-mono text-sm"
    spellcheck="false"
    bind:value={jsonText}
   ></textarea>
   <div class="mt-2 flex flex-wrap gap-2">
    <Button variant="secondary" size="sm" disabled={!jsonText.trim()} onclick={usePasted}>
     Replace what is in the editor with this JSON
    </Button>
    <Button variant="ghost" size="sm" onclick={() => (jsonOpen = false)}>Close</Button>
   </div>
  </div>
 {/if}

 <!-- Stays in view while the editor scrolls, so the outcome of an action is always visible. -->
 <div class="cb-bar panel mt-8 px-4 py-3" class:cb-loose={!actions || low}>
  <div aria-live="polite">
   {@render notes?.()}
   {#if jsonNote}
    <p class={clsx('mb-1.5 text-sm', jsonNote.ok ? 'text-paper-dim' : 'text-danger')}>{jsonNote.text}</p>
   {/if}
  </div>
  <div class="cb-row flex flex-wrap items-center gap-x-3 gap-y-2">
   <p class="cb-status text-sm text-paper-dim" role="status" tabindex="-1" data-bar-status>{@render status?.()}</p>
   <Button variant="ghost" size="sm" ariaLabel="Copy JSON" disabled={!tree.length} onclick={copy}>
    <span>Copy<span class="cb-json">&nbsp;JSON</span></span>
   </Button>
   <Button
    variant="ghost"
    size="sm"
    ariaLabel="Paste JSON"
    ariaExpanded={jsonOpen}
    onclick={() => {
     jsonNote = null;
     if (jsonOpen) jsonOpen = false;
     else void openJson();
    }}
   >
    <span>Paste<span class="cb-json">&nbsp;JSON</span></span>
   </Button>
   <span class="cb-actions">{@render actions?.()}</span>
  </div>
 </div>
</div>

<style>
 .cb-editor {
  container-type: inline-size;
 }
 .cb-split {
  display: grid;
  gap: 2rem;
 }
 .cb-side {
  display: grid;
  gap: 1rem;
  /* Room for the tape that sticks out above the preview. */
  padding-top: 0.75rem;
  min-width: 0;
 }
 /* Wide enough for two columns: the editor on the left, the preview stays in view on the right.
    From lg a narrower pane takes two columns too, with a narrower preview. */
 @media (min-width: 1024px) {
  @container (min-width: 36rem) {
   .cb-split {
    grid-template-columns: minmax(0, 1fr) minmax(0, 20rem);
    align-items: start;
   }
   .cb-side {
    order: 2;
    position: sticky;
    top: 1rem;
    max-height: calc(100vh - 9rem);
    overflow-y: auto;
   }
  }
 }
 /*
  * From lg, a pane too narrow for two columns (the sidebar and the chat take the rest): the preview
  * sticks to the top while the tree scrolls under it, as in the embed builder. Phones and tablets
  * keep the plain stack.
  */
 @media (min-width: 1024px) {
  @container (max-width: 35.99rem) {
   .cb-split {
    gap: 1rem;
   }
   .cb-side {
    display: contents;
   }
   .cb-preview {
    position: sticky;
    top: 0;
    z-index: 3;
    max-height: 40vh;
    overflow-y: auto;
    padding: 0.75rem 0 0.5rem;
    background: var(--plate-0);
   }
   .cb-editor :global(:is(input, textarea, select, button)) {
    scroll-margin-top: var(--cb-top-space);
   }
  }
 }
 @container (min-width: 50rem) {
  .cb-split {
   grid-template-columns: minmax(0, 1fr) minmax(0, 24rem);
   align-items: start;
  }
  .cb-side {
   order: 2;
   position: sticky;
   top: 1rem;
   max-height: calc(100vh - 9rem);
   overflow-y: auto;
  }
 }
 .cb-bar {
  position: sticky;
  bottom: 0.75rem;
  z-index: 2;
 }
 /* A bar without an action of its own does not follow the scroll. */
 .cb-loose {
  position: static;
 }
 /* Focused fields stop clear of the bar. */
 .cb-editor :global(:is(input, textarea, select)) {
  scroll-margin-bottom: 6rem;
 }
 .cb-status {
  margin-right: auto;
 }
 .cb-actions {
  display: contents;
 }
 /* Below lg: the editor comes first, the status gets a line of its own above one row of buttons
    with Save on the right. */
 @media (max-width: 1023.98px) {
  .cb-side {
   order: 2;
  }
  .cb-row {
   row-gap: 0;
  }
  .cb-status {
   flex-basis: 100%;
   margin-right: 0;
  }
  .cb-status:not(:empty) {
   margin-bottom: 0.5rem;
  }
  .cb-actions {
   display: flex;
   margin-left: auto;
  }
 }
 @container (max-width: 20rem) {
  .cb-json {
   display: none;
  }
 }
</style>
