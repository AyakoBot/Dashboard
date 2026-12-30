<script lang="ts" module>
 import type { Tree } from './tree.js';

 /** What the page keeps of an entry while another one is open, so a draft survives the switch. */
 export type Stashed = {
  tree: Tree;
  /** The stored design in canonical form; null when it could not be loaded. */
  stored: string | null;
 };
</script>

<script lang="ts">
 /**
  * One saved Components V2 design: loading it, the shared workbench, the placeholders of the
  * feature it is for, and saving. The page mounts one editor per entry (keyed by its id).
  * Nothing is sent while editing; the design is written only by the Save button. A design that
  * could not be loaded cannot be saved, so an empty draft never overwrites what is stored.
  *
  * Save is held back while tree.ts finds something the API would refuse (a limit, a missing
  * part, a bad link) or the design is larger than the API takes. What is only advice, or cannot
  * be known in the browser, never holds it back. A saved design carries no files and no webhook
  * profile; sending is the page's other mode (SendEditor).
  */
 import Button from '$lib/components/generic/Button.svelte';
 import { onDestroy, onMount, tick, untrack } from 'svelte';
 import PlaceholderPanel from '../shared/PlaceholderPanel.svelte';
 import { isPlaceholder, notMediaPlaceholder, type PlaceholderGroup } from '../shared/placeholders.js';
 import { bodyLimit, loadDesign, saveDesign } from './api.js';
 import { blockReason, canon, getNode, issues, shapeError, type Binding } from './tree.js';
 import Workbench from './Workbench.svelte';

 let {
  guildId,
  rowId,
  groups = null,
  bindings = null,
  selected = $bindable(null),
  stash,
  ondirty,
  onsaved
 }: {
  /** null for a person's own design, which has no feature, no placeholders and no bot actions. */
  guildId: string | null;
  rowId: string;
  groups?: PlaceholderGroup[] | null;
  /** The actions a button can call; null while the API does not list them. */
  bindings?: Binding[] | null;
  /** The setting of the feature this message is for. */
  selected?: string | null;
  stash: Map<string, Stashed>;
  ondirty: (rowId: string, dirty: boolean) => void;
  onsaved?: () => void;
 } = $props();

 // Read once: the page creates a new editor for every entry.
 const kept = untrack(() => stash.get(rowId));

 let tree = $state<Tree>(kept?.tree ?? []);
 let stored = $state<string | null>(kept?.stored ?? null);
 let loading = $state(!kept || kept.stored === null);
 let loadMessage = $state<string | null>(null);

 const group = $derived(groups?.find((g) => g.setting === selected) ?? null);
 const current = $derived(canon(tree));
 const dirty = $derived(stored === null ? tree.length > 0 : current !== stored);
 const problems = $derived(
  issues(tree, {
   isPlaceholder: guildId ? isPlaceholder : () => false,
   bindings,
   notMedia: (value) => notMediaPlaceholder(value, group),
   linksOnly: !guildId
  })
 );
 /** Why Save is off although there are changes, or null. */
 const blocked = $derived(blockReason(problems, 'saved'));

 $effect(() => {
  const now = dirty;
  untrack(() => ondirty(rowId, now));
 });

 let alive = true;
 onDestroy(() => {
  alive = false;
  stash.set(rowId, { tree: $state.snapshot(tree) as Tree, stored });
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
  // An entry without a design yet is an empty one.
  const json = res.design.json ?? [];
  const broken = shapeError(json);
  if (broken) {
   loadMessage = `The builder cannot edit what is stored. ${broken}`;
   return;
  }
  // A draft built while the design was out of reach stays; it now counts as unsaved.
  if (!tree.length || current === stored) tree = json as Tree;
  stored = canon(json);
  loadMessage = null;
 };
 onMount(() => {
  if (loading) void load();
 });

 // ---- saving
 /** The component open in the editor. A refusal that names one opens it. */
 let open = $state<string | null>(null);
 let saving = $state(false);
 let saveNote = $state<{ ok: boolean; text: string } | null>(null);

 const save = async () => {
  if (saving || stored === null || blocked) return;
  const sent = $state.snapshot(tree) as Tree;
  const sentCanon = canon(sent);
  const size = new Blob([JSON.stringify({ json: sent })]).size;
  if (size > bodyLimit) {
   saveNote = {
    ok: false,
    text: `This message is ${Math.ceil(size / 1024)} KB of JSON. The API accepts ${bodyLimit / 1024} KB, so it was not sent.`
   };
   return;
  }

  saving = true;
  saveNote = null;
  const res = await saveDesign(guildId, rowId, sent);
  if (!alive) {
   // Another entry was opened meanwhile; the kept copy learns what is stored now.
   const left = stash.get(rowId);
   if (res.state === 'ok' && left) stash.set(rowId, { ...left, stored: sentCanon });
   return;
  }

  if (res.state === 'ok') {
   // Service may have changed the design while saving it. Its copy replaces the draft, unless
   // the draft moved on meanwhile or the copy is not something the builder can show.
   const back = res.design?.json;
   if (back && !shapeError(back)) {
    stored = canon(back);
    if (current === sentCanon && stored !== sentCanon) tree = back as Tree;
   } else stored = sentCanon;
   saveNote = { ok: true, text: 'Saved.' };
   onsaved?.();
   void keepFocus();
  } else if (res.state === 'refused') {
   saveNote = { ok: false, text: res.message };
   if (res.path && getNode(tree, res.path)) open = res.path;
  } else if (res.state === 'unavailable') {
   saveNote = {
    ok: false,
    text: res.message ?? 'Saving from the dashboard is not available yet. Copy the JSON to keep this message.'
   };
  } else {
   // The write may have landed after the timeout: look at what is stored, keep the draft.
   const check = await loadDesign(guildId, rowId);
   if (!alive) return;
   if (check.state === 'ok') {
    stored = canon(check.design.json ?? []);
    saveNote =
     stored === sentCanon
      ? { ok: true, text: 'Saved.' }
      : { ok: false, text: 'No answer in time, and the message was not saved. Your changes are still here.' };
    if (stored === sentCanon) onsaved?.();
   } else {
    saveNote = {
     ok: false,
     text: 'No answer in time. It is unclear whether the message was saved. Your changes are still here.'
    };
   }
  }
  saving = false;
 };
 // Saved, Save turns off and would drop the focus to the page; the bar's status takes it.
 let root = $state<HTMLElement>();
 const keepFocus = async () => {
  if (document.activeElement !== document.body && !root?.contains(document.activeElement)) return;
  await tick();
  if (document.activeElement === document.body || (document.activeElement as HTMLButtonElement | null)?.disabled) {
   root?.querySelector<HTMLElement>('[data-bar-status]')?.focus();
  }
 };
</script>

<div class="mt-10" bind:this={root}>
 {#if loading}
  <p class="text-paper-dim" role="status">Loading the message.</p>
 {:else}
  {#if stored === null}
   <div class="panel p-4 mb-6">
    <p class="text-paper">This message could not be loaded. {loadMessage ?? ''}</p>
    <p class="mt-1 text-sm text-paper-dim max-w-prose">
     {#if guildId}
      Saving is off until it loads. A message built here can still be copied as JSON and imported in Discord with
      <span class="chip">/component-builder create</span>.
     {:else}
      Saving is off until it loads. A message built here can still be copied as JSON.
     {/if}
    </p>
    <div class="mt-3">
     <Button variant="secondary" size="sm" onclick={load}>Try again</Button>
    </div>
   </div>
  {/if}

  <Workbench bind:tree bind:open {problems} {group} {bindings} linksOnly={!guildId}>
   {#snippet side(insert)}
    {#if guildId}<PlaceholderPanel {groups} bind:selected oninsert={insert} />{/if}
   {/snippet}
   {#snippet notes()}
    {#if blocked}<p class="mb-1.5 text-sm text-warning">{blocked}</p>{/if}
    {#if saveNote && !saveNote.ok}<p class="mb-1.5 text-sm text-danger">{saveNote.text}</p>{/if}
   {/snippet}
   {#snippet status()}
    {#if stored === null}
     Not loaded, so it cannot be saved.
    {:else if dirty}
     Changes are not saved.
    {:else if saveNote?.ok}
     {saveNote.text}
    {/if}
   {/snippet}
   {#snippet actions()}
    <Button size="sm" loading={saving} disabled={!saving && (!dirty || stored === null || !!blocked)} onclick={save}>Save</Button>
   {/snippet}
  </Workbench>
 {/if}
</div>
