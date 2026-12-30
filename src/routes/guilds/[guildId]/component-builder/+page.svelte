<script lang="ts">
 /**
  * The component builder, in two modes that share one editor and preview. This route overrides
  * [setting] for the feature "component-builder".
  *
  * "Saved designs": the list of a server's saved Components V2 designs (created, renamed and
  * deleted through the settings bridge, as on the generic feature page) and the builder for the
  * open one. A saved design is what a feature sends, so it has placeholders and no send panel.
  *
  * "Send a message" (?mode=send): one working message that is sent by hand, to a channel, through
  * a webhook or over an existing message. It is no saved entry.
  *
  * Both modes stay mounted and the other one is hidden, so a draft survives the switch. The
  * requests live in $lib/components/builder/components/api.ts and ../shared/send.ts.
  */
 import { beforeNavigate } from '$app/navigation';
 import { page } from '$app/state';
 import {
  createDesign,
  deleteDesign,
  listDesigns,
  loadUsedBy,
  renameDesign,
  setting,
  type UsedBy
 } from '$lib/components/builder/components/api.js';
 import DesignEditor, { type Stashed } from '$lib/components/builder/components/DesignEditor.svelte';
 import SendEditor from '$lib/components/builder/components/SendEditor.svelte';
 import Button from '$lib/components/generic/Button.svelte';
 import BotNotes from '$lib/components/guild/BotNotes.svelte';
 import PluginField from '$lib/components/guild/PluginField.svelte';
 import type { GETGuildPlugin } from '$lib/scripts/index.js';
 import { noteEdited, noteViewed } from '$lib/stores/recentFeatures.svelte.js';
 import { tick, untrack } from 'svelte';
 import { SvelteSet } from 'svelte/reactivity';
 import type { PageData } from './$types';

 const { data }: { data: PageData } = $props();

 // The sidebar notes a view from the [setting] parameter, which this static route does not have.
 $effect(() => {
  const guildId = data.guildId;
  untrack(() => noteViewed(guildId, setting));
 });

 // The mode is in the address, so it survives a reload. The loader does not read it, so a
 // switch asks the API nothing.
 const sendMode = $derived(page.url.searchParams.get('mode') === 'send');
 const modeHref = (send: boolean) => {
  const query = new URLSearchParams(page.url.searchParams);
  if (send) query.set('mode', 'send');
  else query.delete('mode');
  const search = query.toString();
  return `${page.url.pathname}${search ? `?${search}` : ''}`;
 };

 // Writable derived: follows navigation, replaced by the fresh list after each change.
 let schema = $derived<GETGuildPlugin>(data.schema);
 // The open entry is tracked by id, never by position, so a save cannot move the edit elsewhere.
 let selectedId = $state<string | null>(null);
 const row = $derived(schema.rows.find((r) => r.id === selectedId) ?? schema.rows[0] ?? null);
 const rowId = $derived(row?.id ?? null);
 // The name is the entry's only field in the schema; features find the design by it.
 const nameField = $derived(
  schema.groups.flatMap((group) => group.fields).find((field) => field.column === 'name') ?? null
 );

 const reload = async () => {
  const fresh = await listDesigns(data.guildId);
  if (fresh.ok && fresh.body) schema = fresh.body;
  return fresh;
 };

 // ---- the entry's name, saved on change like any feature field
 let renaming = $state(false);
 /** The entry whose name saved a moment ago: its field shows "Saved". */
 let renamed = $state<string | null>(null);
 let renamedTimer: ReturnType<typeof setTimeout> | undefined;
 let nameError = $state('');
 let nameFailures = $state(0);

 const rename = async (value: unknown) => {
  const id = rowId;
  if (!id) return;
  // Features find a design by its name, so two of one name would be one too many.
  const name = typeof value === 'string' ? value.trim() : '';
  const column = nameField?.column;
  if (
   name &&
   column &&
   schema.rows.some((r) => r.id !== id && String(r.values[column] ?? '').trim() === name)
  ) {
   nameError = `Another design is already called ${name}.`;
   nameFailures += 1;
   return;
  }
  renaming = true;
  nameError = '';
  clearTimeout(renamedTimer);
  renamed = null;
  const res = await renameDesign(data.guildId, id, typeof value === 'string' ? value : '');
  renaming = false;

  if (res.ok) {
   if (res.body) schema = res.body;
   else await reload();
   noteEdited(data.guildId, setting);
   renamed = id;
   renamedTimer = setTimeout(() => (renamed = null), 2600);
   // A new name changes which features find this design.
   void loadUsers(id);
   return;
  }
  if (res.unsure) {
   // The write may have landed after the timeout; show what is stored, not the old copy.
   await reload();
   nameError = 'No answer in time. The page now shows the stored name.';
  } else {
   nameError = res.message;
  }
  // Re-mount the field so it snaps back to the saved value.
  nameFailures += 1;
 };

 // ---- entries: one request at a time, so a double click cannot add two
 let busy = $state(false);
 let entryError = $state('');
 let confirming = $state<string | null>(null);
 const lateNote = 'No answer in time. The list now shows what is stored.';

 const select = (id: string | null) => {
  selectedId = id;
  confirming = null;
  entryError = '';
  nameError = '';
 };

 // Focus follows the entry buttons, which swap out or turn off while they work.
 let bar = $state<HTMLElement>();
 let nameBox = $state<HTMLElement>();
 const askDelete = () => {
  if (!row) return;
  confirming = row.id;
  // Cancel, never Delete (DESIGN.md §6).
  void tick().then(() => bar?.querySelector<HTMLElement>('button:last-of-type')?.focus());
 };
 const keepEntry = () => {
  confirming = null;
  void tick().then(() => bar?.querySelector<HTMLElement>('button')?.focus());
 };
 /** The delete question closes on Escape while the focus is in it or nowhere. */
 const closeKeys = (event: KeyboardEvent) => {
  const at = document.activeElement;
  if (event.key !== 'Escape' || !confirming || busy || !(at === document.body || bar?.contains(at))) return;
  keepEntry();
 };
 // A mouse press elsewhere drops the question, as on the feature pages. Touch is left alone.
 const closePress = (event: PointerEvent) => {
  if (confirming && !busy && event.pointerType === 'mouse' && !bar?.contains(event.target as Node)) confirming = null;
 };
 /** Arrow keys, Home and End in the tab row of the designs. */
 const entryKeys = (event: KeyboardEvent) => {
  if (event.altKey || event.ctrlKey || event.metaKey) return;
  const ids = schema.rows.map((r) => r.id);
  const at = ids.indexOf(row?.id ?? '');
  const to = ({ ArrowRight: at + 1, ArrowLeft: at - 1, Home: 0, End: ids.length - 1 } as Record<string, number>)[event.key];
  if (to === undefined || !ids.length) return;
  event.preventDefault();
  const id = ids[(to + ids.length) % ids.length];
  select(id);
  document.getElementById(`cb-e-${id}`)?.focus();
 };

 const addEntry = async () => {
  busy = true;
  entryError = '';
  const created = await createDesign(data.guildId);
  if (!created.ok) {
   if (created.unsure) await reload();
   busy = false;
   entryError = created.unsure ? lateNote : created.message;
   return;
  }
  const fresh = await reload();
  busy = false;
  if (!fresh.ok || !fresh.body) {
   entryError = fresh.ok ? 'The list could not be loaded. Reload the page.' : fresh.message;
   return;
  }
  noteEdited(data.guildId, setting);
  if (created.body) select(created.body.rowId);
  // The new entry's name is the first thing to fill in. Below lg the focus stays put, as a
  // focused field would open the on-screen keyboard.
  await tick();
  if (matchMedia('(min-width: 1024px)').matches) nameBox?.querySelector<HTMLElement>('input, textarea')?.focus();
 };

 const deleteEntry = async (id: string) => {
  busy = true;
  entryError = '';
  const res = await deleteDesign(data.guildId, id);
  if (!res.ok && res.unsure) await reload();
  if (res.ok && res.body) schema = res.body;
  else if (res.ok) await reload();
  busy = false;
  if (!res.ok) {
   // select() clears the note, so it runs first.
   if (res.unsure) select(schema.rows.some((r) => r.id === id) ? id : (schema.rows[0]?.id ?? null));
   entryError = res.unsure ? lateNote : res.message;
   return;
  }
  // The deleted entry's draft goes with it.
  stash.delete(id);
  dirtyIds.delete(id);
  noteEdited(data.guildId, setting);
  select(schema.rows[0]?.id ?? null);
  await tick();
  (document.getElementById(`cb-e-${row?.id}`) ?? document.querySelector<HTMLElement>('#cb-no-entries button'))?.focus({
   preventScroll: true
  });
 };

 // ---- drafts: kept per entry while another one is open, and guarded when leaving the page
 // A plain Map on purpose: nothing renders from it, the editors read it once when they mount.
 const stash = new Map<string, Stashed>();
 const dirtyIds = new SvelteSet<string>();
 const unsaved = $derived(schema.rows.filter((r) => dirtyIds.has(r.id)));
 /** The message of the send mode holds work that was not sent. */
 let unsent = $state(false);

 beforeNavigate((nav) => {
  // A switch of mode stays on this page and loses nothing.
  if (nav.to?.url.pathname === page.url.pathname) return;
  if (!unsaved.length && !unsent) return;
  // On a tab close or reload the browser asks by itself once the navigation is cancelled.
  if (nav.willUnload || !confirm('There is work on this page that is not saved or sent. Leave it?')) nav.cancel();
 });

 // ---- the features that use the open design, and the one this message is for
 // The answer is kept with the entry it belongs to, so a late one never shows on another entry.
 let lookup = $state<{ id: string; list: UsedBy[] | null } | null>(null);
 const usedBy = $derived(lookup && lookup.id === rowId ? lookup.list : null);
 const loadUsers = async (id: string) => {
  const list = await loadUsedBy(data.guildId, id);
  if (id === rowId) lookup = { id, list };
 };
 $effect(() => {
  if (rowId) void loadUsers(rowId);
 });

 const groups = $derived(data.placeholders);
 const titles = $derived(
  new Map(
   (data.plugins ?? []).flatMap((p) => [
    [p.setting, p.title] as const,
    ...p.extras.map((extra) => [extra.setting, extra.title] as const)
   ])
  )
 );
 const users = $derived([
  ...new Set(
   (usedBy ?? []).map((u) => groups?.find((g) => g.setting === u.setting)?.name ?? titles.get(u.setting) ?? u.setting)
  )
 ]);

 // "This message is for": the admin's own choice wins; before that, ?for= or a feature using the design.
 let chosen = $state<string | null | undefined>(undefined);
 const suggested = $derived(
  data.forSetting ?? usedBy?.find((u) => groups?.some((g) => g.setting === u.setting))?.setting ?? null
 );
</script>

<svelte:window onkeydown={closeKeys} onpointerdown={closePress} />

<svelte:head>
 <title>{sendMode ? 'Send a message · ' : ''}{schema.title} · {data.guild.name} · Ayako Dashboard</title>
</svelte:head>

<div class="px-5 sm:px-8 lg:pl-6 lg:pr-14 pt-8 pb-16">
 <div class="max-w-3xl">
  <header>
   <p class="section-label">Feature</p>
   <h1 class="font-display text-[2.25rem] font-600 leading-tight tracking-[-0.015em] text-paper mt-2">
    {schema.title}
   </h1>
   {#if schema.description}
    <p class="font-display italic text-lg text-paper-dim mt-2 max-w-prose whitespace-pre-line">{schema.description}</p>
   {/if}
   <BotNotes guild={data.guild} plugins={data.plugins} {setting} />
  </header>

  <nav class="mt-6 inline-flex gap-0.5 bg-plate-2 border border-line rounded-md p-0.5" aria-label="Builder mode">
   <a
    href={modeHref(false)}
    data-sveltekit-noscroll
    data-sveltekit-keepfocus
    aria-current={sendMode ? undefined : 'page'}
    class="inline-flex items-center px-3 py-1.5 rounded-sm text-sm font-500 text-paper-dim hover:text-paper aria-[current=page]:bg-plate-3 aria-[current=page]:text-paper focus-ring"
   >
    <span>Saved designs{#if unsaved.length}<span class="text-warning">&nbsp;· not saved</span>{/if}</span>
   </a>
   <a
    href={modeHref(true)}
    data-sveltekit-noscroll
    data-sveltekit-keepfocus
    aria-current={sendMode ? 'page' : undefined}
    class="inline-flex items-center px-3 py-1.5 rounded-sm text-sm font-500 text-paper-dim hover:text-paper aria-[current=page]:bg-plate-3 aria-[current=page]:text-paper focus-ring"
   >
    <span>Send a message{#if unsent}<span class="text-warning">&nbsp;· not sent</span>{/if}</span>
   </a>
  </nav>
 </div>

 <div hidden={sendMode}>
 <div class="max-w-3xl">
  {#if schema.rows.length}
   <div class="mt-8 flex flex-wrap items-center gap-2">
    <div class="flex flex-wrap gap-2" role="tablist" aria-label="Saved designs">
     {#each schema.rows as r (r.id)}
      <button
       type="button"
       role="tab"
       id="cb-e-{r.id}"
       aria-selected={r.id === row?.id}
       aria-controls="cb-entry-panel"
       tabindex={r.id === row?.id ? 0 : -1}
       class="px-3.5 py-1.5 rounded-[0.35rem_1rem_0.35rem_1rem] border border-line text-sm text-paper-dim hover:bg-plate-3 hover:text-paper aria-[selected=true]:bg-plate-3 aria-[selected=true]:text-paper aria-[selected=true]:border-line-strong focus-ring"
       onclick={() => select(r.id)}
       onkeydown={entryKeys}
      >
       <span class="tab-label">
        {r.label}{#if dirtyIds.has(r.id)}<span class="text-warning"> · not saved</span>{/if}
        <!-- The open entry is underlined by hand, as on the feature pages. -->
        <svg class="ink" viewBox="5 10 102 5" preserveAspectRatio="none" fill="none" aria-hidden="true">
         <path
          d="M8 13 C 40 13 70 11 104 13"
          stroke="var(--accent)"
          stroke-width="1.5"
          stroke-linecap="round"
          vector-effect="non-scaling-stroke"
         />
        </svg>
       </span>
      </button>
     {/each}
    </div>
    <Button variant="secondary" size="sm" loading={busy && !confirming} disabled={busy && !!confirming} onclick={addEntry}>Add</Button>
   </div>
   {#if row?.subtitle || row?.summary}
    <p class="mt-3 text-sm text-paper-dim">{row.subtitle ?? row.summary}</p>
   {/if}
   {#if row}
    <div class="mt-3 flex flex-wrap items-center gap-2 text-sm" bind:this={bar}>
     {#if confirming === row.id}
      <span class="text-paper">
       Delete {row.label}? Every feature that uses it loses it.
      </span>
      <Button variant="danger" size="sm" loading={busy} onclick={() => deleteEntry(row.id)}>Delete</Button>
      <Button variant="ghost" size="sm" disabled={busy} onclick={keepEntry}>Cancel</Button>
     {:else}
      <Button variant="danger" outlined size="sm" disabled={busy} onclick={askDelete}>Delete entry</Button>
     {/if}
    </div>
   {/if}
  {:else}
   <div id="cb-no-entries" class="mt-8 flex flex-wrap items-center gap-3">
    <p class="text-paper-dim">No saved designs yet.</p>
    <Button variant="secondary" size="sm" loading={busy} onclick={addEntry}>Add</Button>
   </div>
  {/if}
  {#if entryError}<p class="mt-2 text-sm text-danger" role="alert">{entryError}</p>{/if}
 </div>

 {#if row}
 <!-- The open design: the panel of the tabs above. -->
 <div id="cb-entry-panel" role="tabpanel" aria-labelledby="cb-e-{row.id}">
 <div class="max-w-3xl">
   <div class="mt-8" bind:this={nameBox}>
    {#if nameField && row.hidden[nameField.column] === undefined}
     {#key `${row.id}:${nameFailures}`}
      <PluginField
       field={nameField}
       value={row.values[nameField.column] ?? null}
       roles={[]}
       channels={[]}
       saving={renaming}
       saved={renamed === row.id}
       error={nameError}
       onsave={rename}
      />
     {/key}
    {/if}
    <p class="text-sm text-paper-dim max-w-prose">
     Features use a design by its name. Renaming or deleting this one disconnects every feature that uses it.
    </p>
    {#if usedBy}
     <p class="mt-1 text-sm text-paper-dim">
      {users.length ? `Used by ${users.join(', ')}.` : 'No feature uses this design.'}
     </p>
    {/if}
   </div>
 </div>

  <div class="max-w-6xl">
   {#key row.id}
    <DesignEditor
     guildId={data.guildId}
     rowId={row.id}
     {groups}
     bindings={data.bindings}
     bind:selected={() => (chosen === undefined ? suggested : chosen), (value) => (chosen = value)}
     {stash}
     ondirty={(id, dirty) => (dirty ? dirtyIds.add(id) : dirtyIds.delete(id))}
     onsaved={() => {
      noteEdited(data.guildId, setting);
      void reload();
     }}
    />
   {/key}
  </div>
 </div>
 {/if}
 </div>

 <div class="max-w-6xl" hidden={!sendMode}>
  <SendEditor
   guildId={data.guildId}
   designs={schema.rows}
   bindings={data.bindings}
   channels={data.channels}
   ondirty={(dirty) => (unsent = dirty)}
  />
 </div>
</div>

<style>
 /* The open design's underline, as on the feature pages: drawn from the left when it opens. */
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
