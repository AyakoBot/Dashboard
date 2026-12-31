<script lang="ts">
 /**
  * A person's own saved designs of one kind (/@me/embed-builder and /@me/component-builder): the
  * list, the name of the open design, adding and deleting. The page hands in the editor. Works
  * like "Saved designs" on a server's builder pages, without the parts that need a server: no
  * placeholders, no features that use a design, and nothing is sent from here.
  *
  * ?design=<id> opens that design. The bot's command links here with it.
  */
 import { beforeNavigate, goto } from '$app/navigation';
 import { page } from '$app/state';
 import Button from '$lib/components/generic/Button.svelte';
 import PluginField from '$lib/components/guild/PluginField.svelte';
 import type { GETGuildPlugin } from '$lib/scripts/index.js';
 import { addPageOf } from '$lib/utils/discord.js';
 import { tick, untrack, type Snippet } from 'svelte';
 import { SvelteSet } from 'svelte/reactivity';
 import {
  byName,
  createPersonal,
  deletePersonal,
  freeName,
  listPersonal,
  renamePersonal,
  type Kind,
  type PersonalDesign
 } from './api.js';

 const {
  kind,
  title,
  label,
  about,
  none,
  newName,
  designs,
  install,
  editor
 }: {
  kind: Kind;
  title: string;
  /** After "Personal · " above the title. */
  label: string;
  about: string;
  /** Shown while nothing is saved. */
  none: string;
  /** What a new design is called, with a number behind it. */
  newName: string;
  designs: PersonalDesign[];
  /** The link that adds the sending bot to the person's own account. */
  install: string | null;
  /** The editor of one design; it reports whether the design has unsaved changes. */
  editor: Snippet<[id: string, ondirty: (id: string, dirty: boolean) => void]>;
 } = $props();

 // Writable derived: follows navigation, replaced by the fresh list after each change.
 /** What the page calls one design. */
 const noun = $derived(kind === 'embed-builder' ? 'embed' : 'message');

 let list = $derived(byName(designs));
 // The open design is tracked by id, so a change of the list cannot move the edit elsewhere.
 let selectedId = $state<string | null>(page.url.searchParams.get('design'));
 const row = $derived(list.find((d) => d.id === selectedId) ?? list[0] ?? null);
 /** The address names a design that is not in the list. Said until another one is opened. */
 let lost = $state(untrack(() => !!selectedId && !designs.some((d) => d.id === selectedId)));

 const addPage = $derived(addPageOf(install));

 const refresh = async () => {
  const fresh = await listPersonal(kind);
  if (fresh.ok && fresh.body) list = byName(fresh.body.designs);
  return fresh;
 };

 // ---- the name, saved on change like any feature field
 const nameField = {
  column: 'name',
  editor: 'string',
  label: 'Name',
  arity: 'single',
  required: true,
  maxLength: 50
 } as unknown as GETGuildPlugin['groups'][number]['fields'][number];
 let renaming = $state(false);
 /** The design whose name saved a moment ago: its field shows "Saved". */
 let renamed = $state<string | null>(null);
 let renamedTimer: ReturnType<typeof setTimeout> | undefined;
 let nameError = $state('');
 // Counts refusals: the field mounts anew and snaps back to the saved name.
 let nameFailures = $state(0);

 const rename = async (value: unknown) => {
  const id = row?.id;
  if (!id) return;
  const name = typeof value === 'string' ? value.trim() : '';
  const taken = list.some((d) => d.id !== id && d.name === name);
  if (!name || taken) {
   nameError = taken ? `Another ${noun} is already called ${name}.` : `Give the ${noun} a name.`;
   nameFailures += 1;
   return;
  }
  renaming = true;
  nameError = '';
  clearTimeout(renamedTimer);
  renamed = null;
  const res = await renamePersonal(kind, id, name);
  // After a timeout the write may have landed: the list shows what is stored.
  if (res.ok || res.unsure) await refresh();
  renaming = false;
  if (res.ok) {
   renamed = id;
   renamedTimer = setTimeout(() => (renamed = null), 2600);
   return;
  }
  nameError = res.unsure ? 'No answer in time. The page now shows the stored name.' : res.message;
  nameFailures += 1;
 };

 // ---- adding and deleting: one request at a time, so a double click cannot add two
 let busy = $state(false);
 let listError = $state('');
 let confirming = $state<string | null>(null);
 const lateNote = 'No answer in time. The list now shows what is stored.';

 const select = (id: string | null) => {
  selectedId = id;
  lost = false;
  confirming = null;
  listError = '';
  nameError = '';
  // Only the query changes; the loader does not read it, so nothing is fetched again.
  const url = new URL(location.href);
  if (id) url.searchParams.set('design', id);
  else url.searchParams.delete('design');
  if (url.href !== location.href && navigator.onLine)
   void goto(url, { replaceState: true, noScroll: true, keepFocus: true, state: page.state });
 };

 // Arrow keys, Home and End move between the designs (the tabs pattern).
 const tabKeys = (event: KeyboardEvent) => {
  if (event.altKey || event.ctrlKey || event.metaKey) return;
  const ids = list.map((d) => d.id);
  const at = ids.indexOf(row?.id ?? '');
  const to = (
   { ArrowRight: at + 1, ArrowLeft: at - 1, Home: 0, End: ids.length - 1 } as Record<string, number>
  )[event.key];
  if (to === undefined || !ids.length) return;
  event.preventDefault();
  const id = ids[(to + ids.length) % ids.length];
  select(id);
  document.getElementById(`design-${id}`)?.focus();
 };

 let nameBox = $state<HTMLElement>();
 const add = async () => {
  busy = true;
  listError = '';
  const made = await createPersonal(kind, freeName(list, newName));
  const fresh = made.ok || made.unsure ? await refresh() : null;
  busy = false;
  if (!made.ok) {
   listError = made.unsure ? lateNote : made.message;
   return;
  }
  if (!fresh?.ok || !fresh.body) {
   listError = 'The list could not be loaded. Reload the page.';
   return;
  }
  if (made.body) select(made.body.id);
  // The new design's name is the first thing to fill in. Below lg the focus stays put, as a
  // focused field would open the on-screen keyboard.
  await tick();
  if (matchMedia('(min-width: 1024px)').matches) nameBox?.querySelector('input')?.focus();
 };

 // "Delete design", or the delete question. Cancel gets the focus, never Delete (DESIGN.md §6);
 // Escape and a mouse press elsewhere answer Cancel.
 let bar = $state<HTMLElement>();
 const ask = () => {
  if (!row) return;
  confirming = row.id;
  void tick().then(() => bar?.querySelector<HTMLElement>('button:last-of-type')?.focus());
 };
 const keep = () => {
  confirming = null;
  void tick().then(() => bar?.querySelector<HTMLElement>('button')?.focus());
 };
 const closeKeys = (event: KeyboardEvent) => {
  const at = document.activeElement;
  if (event.key !== 'Escape' || !confirming || busy) return;
  if (at !== document.body && !bar?.contains(at)) return;
  keep();
 };
 const closePress = (event: PointerEvent) => {
  if (!confirming || busy || event.pointerType !== 'mouse') return;
  if (!bar?.contains(event.target as Node)) confirming = null;
 };

 const remove = async (id: string) => {
  busy = true;
  listError = '';
  const res = await deletePersonal(kind, id);
  // 404: it was deleted elsewhere, so the list on screen is out of date.
  const stale = res.ok || res.unsure || res.status === 404;
  const fresh = stale ? await refresh() : null;
  // Deleted, but the list did not load again: it leaves the screen all the same.
  if (res.ok && !(fresh?.ok && fresh.body)) list = list.filter((d) => d.id !== id);
  busy = false;
  if (!res.ok && list.some((d) => d.id === id)) {
   confirming = null;
   listError = res.unsure ? lateNote : res.message;
   return;
  }
  dirtyIds.delete(id);
  select(list[0]?.id ?? null);
  // The focus goes to the design that is open now, or to Add when none is left.
  await tick();
  (row
   ? document.getElementById(`design-${row.id}`)
   : document.querySelector<HTMLElement>('#no-designs button')
  )?.focus({ preventScroll: true });
 };

 // ---- unsaved work: the editors keep drafts while another design is open, the page guards leaving
 const dirtyIds = new SvelteSet<string>();
 const ondirty = (id: string, dirty: boolean) => {
  if (dirty) dirtyIds.add(id);
  else dirtyIds.delete(id);
 };
 beforeNavigate((nav) => {
  if (nav.to?.url.pathname === nav.from?.url.pathname) return;
  if (!list.some((d) => dirtyIds.has(d.id))) return;
  // On a tab close or reload the browser asks by itself once the navigation is cancelled.
  if (nav.willUnload || !confirm('There are changes that are not saved. Leave this page?'))
   nav.cancel();
 });
</script>

<svelte:window onkeydown={closeKeys} onpointerdown={closePress} />

<svelte:head>
 <title>{title} · Ayako Dashboard</title>
</svelte:head>

<div class="px-5 sm:px-8 lg:pl-6 lg:pr-14 pt-8 pb-16">
 <div class="max-w-3xl">
  <header>
   <p class="section-label">Personal · {label}</p>
   <h1
    class="mt-2 font-display text-[2.25rem] font-600 leading-tight tracking-[-0.015em] text-paper"
   >
    {title}
   </h1>
   <p class="font-display italic text-lg text-paper-dim mt-2 max-w-prose">{about}</p>
   <p class="mt-3 text-sm text-paper-dim max-w-prose">
    <span class="chip">/embeds send</span> posts them in Discord,
    <span class="chip">/embeds library</span> lists them there.
    {#if addPage}
     Both commands need their bot on your account.
     <a class="link-quiet" href={addPage.href} target="_blank" rel="noopener noreferrer"
      >Add it to your account</a
     >
    {/if}
   </p>
   <p class="mt-1 text-sm text-paper-dim max-w-prose">
    Anything with a Discord invite can only be sent in servers where you have Manage Server.
   </p>
  </header>

  {#if lost}
   <p class="mt-6 text-sm text-warning" role="status">
    The {noun} this link opens was not found. It may have been deleted.
   </p>
  {/if}

  {#if row}
   <div class="mt-8 flex flex-wrap items-center gap-2">
    <div class="flex flex-wrap gap-2" role="tablist" aria-label="Saved {noun}s">
     {#each list as d (d.id)}
      <button
       type="button"
       role="tab"
       id="design-{d.id}"
       aria-selected={d.id === row.id}
       aria-controls="design-panel"
       tabindex={d.id === row.id ? 0 : -1}
       class="px-3.5 py-1.5 rounded-[0.35rem_1rem_0.35rem_1rem] border border-line text-sm text-paper-dim transition-colors duration-200 hover:bg-plate-3 hover:text-paper aria-[selected=true]:bg-plate-3 aria-[selected=true]:text-paper aria-[selected=true]:border-line-strong focus-ring"
       onclick={() => select(d.id)}
       onkeydown={tabKeys}
      >
       <span class="tab-label">
        {d.name}
        <!-- The open design is underlined by hand, as on the feature pages. -->
        <svg
         class="ink"
         viewBox="5 10 102 5"
         preserveAspectRatio="none"
         fill="none"
         aria-hidden="true"
        >
         <path
          d="M8 13 C 40 13 70 11 104 13"
          stroke="var(--accent)"
          stroke-width="1.5"
          stroke-linecap="round"
          vector-effect="non-scaling-stroke"
         />
        </svg>
       </span>{#if dirtyIds.has(d.id)}{' '}<span class="text-warning">· not saved</span>{/if}
      </button>
     {/each}
    </div>
    <Button
     variant="secondary"
     size="sm"
     loading={busy && !confirming}
     disabled={busy}
     onclick={add}>Add</Button
    >
   </div>
   <div class="mt-3 flex flex-wrap items-center gap-2 text-sm" bind:this={bar}>
    {#if confirming === row.id}
     <span class="text-paper">Delete {row.name}? This cannot be undone.</span>
     <!-- Never disabled while it runs, so the focus stays on it. -->
     <Button variant="danger" size="sm" loading={busy} onclick={() => remove(row.id)}>Delete</Button
     >
     <Button variant="ghost" size="sm" disabled={busy} onclick={keep}>Cancel</Button>
    {:else}
     <Button variant="danger" outlined size="sm" disabled={busy} onclick={ask}>Delete {noun}</Button
     >
    {/if}
   </div>
  {:else}
   <div id="no-designs" class="mt-8 flex flex-wrap items-center gap-3">
    <p class="text-paper-dim">{none}</p>
    <Button variant="secondary" size="sm" loading={busy} disabled={busy} onclick={add}>Add</Button>
   </div>
  {/if}
  {#if listError}<p class="mt-2 text-sm text-danger" role="alert">{listError}</p>{/if}
 </div>

 {#if row}
  <!-- The open design: the panel of the tabs above. -->
  <div id="design-panel" role="tabpanel" aria-labelledby="design-{row.id}">
   <div class="max-w-3xl mt-8" bind:this={nameBox}>
    {#key `${row.id}:${nameFailures}`}
     <PluginField
      field={nameField}
      value={row.name}
      roles={[]}
      channels={[]}
      saving={renaming}
      saved={renamed === row.id}
      error={nameError}
      onsave={rename}
     />
    {/key}
   </div>
   <div class="max-w-6xl">
    {#key row.id}{@render editor(row.id, ondirty)}{/key}
   </div>
  </div>
 {/if}
</div>

<style>
 /* The open design's underline, drawn from the left when it opens (as on the feature pages). */
 .tab-label {
  position: relative;
  display: inline-block;
  overflow-wrap: anywhere;
 }
 .ink {
  position: absolute;
  left: 0;
  bottom: -4px;
  width: 100%;
  height: 5px;
  pointer-events: none;
  clip-path: inset(0 100% 0 0);
  transition: clip-path 250ms var(--ease-organic);
 }
 [aria-selected='true'] .ink {
  clip-path: inset(0 0 0 0);
 }
</style>
