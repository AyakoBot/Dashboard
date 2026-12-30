<script lang="ts">
 /**
  * The embed builder, in two modes that share the form and the preview. "Saved designs": the
  * list of a server's saved designs (created, renamed and deleted through the settings bridge,
  * as on the generic feature page) and the builder for the open one. "Send a message"
  * (?mode=send): one working message with text, a target and a webhook profile, never saved.
  * This route overrides [setting] for the feature "embed-builder". Every request lives in
  * $lib/components/builder/embed/api.ts and ../shared/send.ts.
  */
 import { beforeNavigate, goto } from '$app/navigation';
 import { page } from '$app/state';
 import {
  createEmbed,
  deleteEmbed,
  listEmbeds,
  loadUsedBy,
  setEmbedField,
  type UsedBy
 } from '$lib/components/builder/embed/api.js';
 import { toEmbed } from '$lib/components/builder/embed/embed.js';
 import EmbedEditor, { type Stashed } from '$lib/components/builder/embed/EmbedEditor.svelte';
 import EmbedSender, { emptyWorking } from '$lib/components/builder/embed/EmbedSender.svelte';
 import Button from '$lib/components/generic/Button.svelte';
 import BotNotes from '$lib/components/guild/BotNotes.svelte';
 import PluginField from '$lib/components/guild/PluginField.svelte';
 import type { GETGuildPlugin } from '$lib/scripts/index.js';
 import { noteEdited } from '$lib/stores/recentFeatures.svelte.js';
 import { tick } from 'svelte';
 import { SvelteMap, SvelteSet } from 'svelte/reactivity';
 import type { PageData } from './$types';

 const { data }: { data: PageData } = $props();
 const setting = 'embed-builder';

 // The mode lives in the address, so a reload keeps it. The loader does not read it, so
 // switching never refetches.
 const sendMode = $derived(page.url.searchParams.get('mode') === 'send');
 const modeHref = (mode: 'send' | null) => {
  const query = new URLSearchParams(page.url.searchParams);
  if (mode) query.set('mode', mode);
  else query.delete('mode');
  return query.size ? `?${query}` : page.url.pathname;
 };
 // The message under "Send a message" stays here while the saved designs are open.
 let working = $state(emptyWorking());
 const writing = $derived(
  working.content.trim() !== '' ||
   working.send.files.length > 0 ||
   Object.keys(toEmbed(working.draft)).length > 0
 );

 // Writable derived: follows navigation, replaced by the fresh schema after each save.
 let schema = $derived<GETGuildPlugin>(data.schema);
 // The open entry is tracked by id, never by position, so a save cannot move the edit elsewhere.
 // ?design= names it, so a reload or a shared link opens the same one.
 let selectedId = $state<string | null>(page.url.searchParams.get('design'));
 const row = $derived(schema.rows.find((r) => r.id === selectedId) ?? schema.rows[0] ?? null);
 const rowId = $derived(row?.id ?? null);

 const reload = async () => {
  const fresh = await listEmbeds(data.guildId);
  if (fresh.ok && fresh.body) schema = fresh.body;
  return fresh;
 };

 // ---- the entry's own fields (its name), saved on change like any feature field
 const saving = new SvelteMap<string, boolean>();
 const errors = new SvelteMap<string, string>();
 const failures = new SvelteMap<string, number>();

 const save = async (column: string, value: unknown) => {
  const id = rowId;
  if (!id) return;
  saving.set(column, true);
  errors.delete(column);
  const res = await setEmbedField(data.guildId, id, column, value);
  saving.delete(column);

  if (res.ok) {
   if (res.body) schema = res.body;
   else await reload();
   noteEdited(data.guildId, setting);
   // A new name changes which features find this design.
   void loadUsers(id);
   return;
  }
  if (res.unsure) {
   // The write may have landed after the timeout; show what is stored, not the old copy.
   await reload();
   errors.set(column, 'No answer in time. The page now shows the stored values.');
  } else {
   errors.set(column, res.message);
  }
  // Re-mount the field so it snaps back to the saved value.
  failures.set(column, (failures.get(column) ?? 0) + 1);
 };

 // ---- entries: one request at a time, so a double click cannot add two
 let busy = $state(false);
 let entryFields = $state<HTMLElement | null>(null);
 let entryError = $state('');
 let confirming = $state<string | null>(null);
 const lateNote = 'No answer in time. The list now shows what is stored.';

 const select = (id: string | null) => {
  selectedId = id;
  confirming = null;
  entryError = '';
  // Only the query changes; the loader does not read ?design=, so nothing is fetched again.
  const url = new URL(location.href);
  if (id) url.searchParams.set('design', id);
  else url.searchParams.delete('design');
  // ponytail: offline the root layout cancels every navigation; the address catches up on the next pick.
  if (url.href !== location.href && navigator.onLine)
   void goto(url, { replaceState: true, noScroll: true, keepFocus: true, state: page.state });
 };

 // Arrow keys, Home and End move between the designs (the tabs pattern).
 const tabKeys = (event: KeyboardEvent) => {
  if (event.altKey || event.ctrlKey || event.metaKey) return;
  const ids = schema.rows.map((r) => r.id);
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

 // The row under the designs: "Delete entry", or the delete question. Cancel gets the focus,
 // never Delete (DESIGN.md §6); Escape answers Cancel.
 let bar = $state<HTMLElement>();
 const askDelete = () => {
  if (!row) return;
  confirming = row.id;
  void tick().then(() => bar?.querySelector<HTMLElement>('button:last-of-type')?.focus());
 };
 const keepEntry = () => {
  confirming = null;
  void tick().then(() => bar?.querySelector<HTMLElement>('button')?.focus());
 };
 const closeKeys = (event: KeyboardEvent) => {
  const at = document.activeElement;
  if (event.key !== 'Escape' || !confirming || busy) return;
  if (at !== document.body && !bar?.contains(at)) return;
  keepEntry();
 };
 // A mouse press elsewhere drops the question, as on the feature pages. Touch is left alone.
 const closePress = (event: PointerEvent) => {
  if (confirming && !busy && event.pointerType === 'mouse' && !bar?.contains(event.target as Node)) confirming = null;
 };

 const addEntry = async () => {
  busy = true;
  entryError = '';
  const created = await createEmbed(data.guildId);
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
  if (!created.body) return;
  select(created.body.rowId);
  // The new entry's first field (its name) is the next thing to fill in.
  await tick();
  const first = entryFields?.querySelector<HTMLElement>('input, textarea, select');
  first?.scrollIntoView({ block: 'center' });
  first?.focus({ preventScroll: true });
 };

 const deleteEntry = async (id: string) => {
  busy = true;
  entryError = '';
  const res = await deleteEmbed(data.guildId, id);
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
  noteEdited(data.guildId, setting);
  select(schema.rows[0]?.id ?? null);
  // The focus goes to the design that is open now, or to Add when none is left.
  await tick();
  (row
   ? document.getElementById(`design-${row.id}`)
   : document.querySelector<HTMLElement>('#no-designs button')
  )?.focus({ preventScroll: true });
 };

 // ---- drafts: kept per entry while another one is open, and guarded when leaving the page
 const stash = new Map<string, Stashed>();
 const dirtyIds = new SvelteSet<string>();
 const unsaved = $derived(schema.rows.filter((r) => dirtyIds.has(r.id)));

 beforeNavigate((nav) => {
  // Switching between the two modes keeps everything.
  if (nav.to?.url.pathname === nav.from?.url.pathname) return;
  if (!unsaved.length && !writing) return;
  const question = unsaved.length
   ? 'There are embed changes that are not saved. Leave this page?'
   : 'The message you are writing is not kept. Leave this page?';
  // On a tab close or reload the browser asks by itself once the navigation is cancelled.
  if (nav.willUnload || !confirm(question)) nav.cancel();
 });

 // ---- the features that use the open design, and the one this message is for
 // Kept with the entry it belongs to, so another entry never shows this one's list.
 let used = $state<{ id: string; list: UsedBy[] | null } | null>(null);
 const usedBy = $derived(used?.id === rowId ? used.list : null);
 const loadUsers = async (id: string) => {
  const list = await loadUsedBy(data.guildId, id);
  if (id === rowId) used = { id, list };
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
   (usedBy ?? []).map(
    (u) => groups?.find((g) => g.setting === u.setting)?.name ?? titles.get(u.setting) ?? u.setting
   )
  )
 ]);

 // "This message is for": the admin's own choice wins; before that, ?for= or a feature using the design.
 let chosen = $state<string | null | undefined>(undefined);
 const suggested = $derived(
  data.forSetting ??
   usedBy?.find((u) => groups?.some((g) => g.setting === u.setting))?.setting ??
   null
 );
</script>

<svelte:head>
 <title
  >{sendMode ? 'Send a message · ' : ''}{schema.title} · {data.guild.name} · Ayako Dashboard</title
 >
</svelte:head>

<svelte:window onkeydown={closeKeys} onpointerdown={closePress} />

<div class="px-5 sm:px-8 lg:pl-6 lg:pr-14 pt-8 pb-16">
 <div class="max-w-3xl">
  <header>
   <p class="section-label">Feature</p>
   <h1
    class="font-display text-[2.25rem] font-600 leading-tight tracking-[-0.015em] text-paper mt-2"
   >
    {schema.title}
   </h1>
   {#if schema.description}
    <p class="font-display italic text-lg text-paper-dim mt-2 max-w-prose whitespace-pre-line">
     {schema.description}
    </p>
   {/if}
   <BotNotes guild={data.guild} plugins={data.plugins} {setting} />
  </header>

  <nav
   class="mt-6 inline-flex gap-0.5 bg-plate-2 border border-line rounded-md p-0.5"
   aria-label="Builder mode"
  >
   <a
    href={modeHref(null)}
    data-sveltekit-noscroll
    data-sveltekit-keepfocus
    aria-current={sendMode ? undefined : 'page'}
    class="flex items-center px-3 py-1.5 rounded-sm text-sm font-500 text-paper-dim hover:text-paper aria-[current=page]:bg-plate-3 aria-[current=page]:text-paper focus-ring"
   >
    Saved designs
   </a>
   <a
    href={modeHref('send')}
    data-sveltekit-noscroll
    data-sveltekit-keepfocus
    aria-current={sendMode ? 'page' : undefined}
    class="flex items-center px-3 py-1.5 rounded-sm text-sm font-500 text-paper-dim hover:text-paper aria-[current=page]:bg-plate-3 aria-[current=page]:text-paper focus-ring"
   >
    Send a message
   </a>
  </nav>

  {#if !sendMode}
   {#if schema.rows.length}
    <div class="mt-8 flex flex-wrap items-center gap-2">
     <div class="flex flex-wrap gap-2" role="tablist" aria-label="Saved embeds">
      {#each schema.rows as r (r.id)}
       <button
        type="button"
        role="tab"
        id="design-{r.id}"
        aria-selected={r.id === row?.id}
        aria-controls="design-panel"
        tabindex={r.id === row?.id ? 0 : -1}
        class="px-3.5 py-1.5 rounded-[0.35rem_1rem_0.35rem_1rem] border border-line text-sm text-paper-dim transition-colors duration-200 hover:bg-plate-3 hover:text-paper aria-[selected=true]:bg-plate-3 aria-[selected=true]:text-paper aria-[selected=true]:border-line-strong focus-ring"
        onclick={() => select(r.id)}
        onkeydown={tabKeys}
       >
        <span class="tab-label">
         {r.label}
         <!-- The open design is underlined by hand, as on the feature pages. -->
         <svg class="ink" viewBox="5 10 102 5" preserveAspectRatio="none" fill="none" aria-hidden="true">
          <path
           d="M8 13 C 40 13 70 11 104 13"
           stroke="var(--accent)"
           stroke-width="1.5"
           stroke-linecap="round"
           vector-effect="non-scaling-stroke"
          />
         </svg>
        </span>{#if dirtyIds.has(r.id)}{' '}<span class="text-warning">· not saved</span>{/if}
       </button>
      {/each}
     </div>
     <Button
      variant="secondary"
      size="sm"
      loading={busy && !confirming}
      disabled={busy}
      onclick={addEntry}>Add</Button
     >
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
       <!-- Never disabled while it runs, so the focus stays on it. -->
       <Button variant="danger" size="sm" loading={busy} onclick={() => deleteEntry(row.id)}
        >Delete</Button
       >
       <Button variant="ghost" size="sm" disabled={busy} onclick={keepEntry}>Cancel</Button>
      {:else}
       <Button variant="danger" outlined size="sm" disabled={busy} onclick={askDelete}
        >Delete entry</Button
       >
      {/if}
     </div>
    {/if}
   {:else}
    <div id="no-designs" class="mt-8 flex flex-wrap items-center gap-3">
     <p class="text-paper-dim">No saved embeds yet.</p>
     <Button variant="secondary" size="sm" loading={busy} disabled={busy} onclick={addEntry}
      >Add</Button
     >
    </div>
   {/if}
   {#if entryError}<p class="mt-2 text-sm text-danger" role="alert">{entryError}</p>{/if}
  {/if}
 </div>

 {#if sendMode}
  <div class="max-w-6xl">
   <EmbedSender
    guildId={data.guildId}
    channels={data.channels}
    designs={schema.rows.map((r) => ({ id: r.id, label: r.label }))}
    bind:message={working}
   />
  </div>
 {:else if row}
  <!-- The open design: the panel of the design tabs. -->
  <div id="design-panel" role="tabpanel" aria-labelledby="design-{row.id}">
   <div class="max-w-3xl">
    <div class="mt-8" bind:this={entryFields}>
     {#each schema.groups as group (group.id)}
      {#each group.fields as field (field.column)}
       {#if row.hidden[field.column] === undefined}
        {#key `${row.id}:${failures.get(field.column) ?? 0}`}
         <PluginField
          {field}
          value={row.values[field.column] ?? null}
          roles={[]}
          channels={[]}
          saving={saving.get(field.column) ?? false}
          error={errors.get(field.column) ?? ''}
          onsave={(value) => save(field.column, value)}
         />
        {/key}
       {/if}
      {/each}
     {/each}
     <p class="text-sm text-paper-dim max-w-prose">
      Features use a design by its name. Renaming or deleting this one disconnects every feature
      that uses it.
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
    <EmbedEditor
     guildId={data.guildId}
     rowId={row.id}
     {groups}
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
