<script lang="ts">
 /**
  * One v3 feature, rendered from the schema Service describes. Every field saves on change
  * through the settings bridge and the page takes the fresh schema back, so fields that a
  * change reveals or hides update at once.
  */
 import ChatText from '$lib/components/chat/ChatText.svelte';
 import { memberNames, mentionNames, parseMentions, type MentionNames } from '$lib/components/chat/mentions.js';
 import Flourish from '$lib/components/design/Flourish.svelte';
 import Button from '$lib/components/generic/Button.svelte';
 import ActionButton from '$lib/components/guild/ActionButton.svelte';
 import DataView from '$lib/components/guild/DataView.svelte';
 import PluginField from '$lib/components/guild/PluginField.svelte';
 import { viewKinds } from '$lib/components/guild/pluginApi.js';
 import type { GETGuildPlugin, POSTGuildPluginRow } from '$lib/scripts/index.js';
 import type { BotIdentity, GuildBot, RowAction, RowView, SecretWrite } from '$lib/scripts/v3.js';
 import { refreshPlugins } from '$lib/stores/livePlugins.svelte.js';
 import { noteEdited } from '$lib/stores/recentFeatures.svelte.js';
 import { replaceState } from '$app/navigation';
 import { page } from '$app/state';
 import { setContext, tick, untrack } from 'svelte';
 import { SvelteMap } from 'svelte/reactivity';
 import type { PageData } from './$types';

 const { data }: { data: PageData } = $props();

 // Writable derived: follows navigation, replaced by the fresh schema after each save.
 let schema = $derived<GETGuildPlugin>(data.schema);
 // The open entry is tracked by id, never by position, so a save cannot move the edit elsewhere.
 // A link from the chat can name the entry to open (?row=); otherwise the first one is shown.
 let selectedId = $derived<string | null>(
  data.schema.rows.find((r) => r.id === page.url.searchParams.get('row'))?.id ??
   data.schema.rows[0]?.id ??
   null
 );
 const row = $derived(schema.rows.find((r) => r.id === selectedId) ?? schema.rows[0] ?? null);
 // A single-row feature's row is keyed by the server and created on the first save.
 const rowId = $derived(row?.id ?? (schema.multiRow ? null : data.guildId));

 // Entry labels and notes come from Service and can name a role, channel or member as a mention.
 let users = $state<Record<string, string>>({});
 // Plain Set on purpose: bookkeeping only, nothing renders from it.
 const asked = new Set<string>();
 $effect(() => {
  const texts = schema.rows.flatMap((r) => [r.label, r.subtitle ?? '', r.summary ?? '', ...Object.values(r.footers)]);
  const missing = [
   ...new Set(texts.flatMap((t) => parseMentions(t)).flatMap((m) => (m.kind === 'user' ? [m.id] : [])))
  ].filter((id) => !asked.has(id));
  if (!missing.length) return;
  missing.forEach((id) => asked.add(id));
  void memberNames(data.guildId, missing).then((found) => Object.assign(users, found));
 });
 setContext<MentionNames>(mentionNames, {
  channel: (id) => data.channels.find((c) => c.id === id)?.name ?? 'deleted-channel',
  role: (id) => data.roles.find((r) => r.id === id) ?? { name: 'deleted-role' },
  user: (id) => users[id] ?? id,
  setting: () => null
 });

 // A feature with several sections shows one at a time, picked by tab. Writable derived, so the
 // reused page opens every feature on its first section.
 const setting = $derived(data.setting);
 let groupId = $derived.by<string | null>(() => {
  void setting;
  return null;
 });
 const tabbed = $derived(schema.groups.length > 1);
 const openGroup = $derived(schema.groups.find((g) => g.id === groupId) ?? schema.groups[0] ?? null);
 const sectionKeys = (event: KeyboardEvent) => {
  const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
  if (!step) return;
  event.preventDefault();
  const at = schema.groups.findIndex((g) => g.id === openGroup?.id);
  const next = schema.groups[(at + step + schema.groups.length) % schema.groups.length];
  groupId = next.id;
  document.getElementById(`t-${next.id}`)?.focus();
 };
 // Both tab rows scroll sideways on phones; the open tab is kept in view without moving the page.
 const sideways = (id: string) => {
  const el = document.getElementById(id);
  const list = el?.parentElement;
  if (!el || !list) return;
  const left = el.offsetLeft - list.offsetLeft;
  if (left < list.scrollLeft || left + el.offsetWidth > list.scrollLeft + list.clientWidth) list.scrollLeft = left;
 };

 const saving = new SvelteMap<string, boolean>();
 const errors = new SvelteMap<string, string>();
 // Fields that saved a moment ago show a leaf and "Saved". Keyed by feature, entry and column,
 // so the mark cannot turn up on another entry's field; the timer takes it away again.
 const saved = new SvelteMap<string, ReturnType<typeof setTimeout>>();
 const savedKey = (column: string) => `${data.setting}/${rowId}/${column}`;

 type Field = GETGuildPlugin['groups'][number]['fields'][number];
 // Typed values stay in their field after a refusal so they can be corrected; switches and
 // pickers are re-mounted instead and snap back to the stored value.
 const typed = ['string', 'number', 'duration', 'strings'];
 const keepsDraft = (field: Field) => !field.secret && !field.options?.length && typed.includes(field.editor);

 /** Why a write failed, in a sentence. Raw status words from the API are never shown. */
 const refusal = async (res: Response | null, message?: string) => {
  if (!res && !navigator.onLine) return 'No connection. The change was not saved.';
  if (!res || res.status === 504) {
   // The write may have landed after the timeout; show what is stored, not the old copy.
   return (await reload())
    ? 'No answer in time. The page now shows the stored values.'
    : 'No answer in time, and the stored values could not be read. Reload the page to see them.';
  }
  if (res.status === 429) return 'Too many changes at once. The change was not saved. Wait a moment and try again.';
  if (res.status >= 500) return 'The server ran into a problem. The change was not saved.';
  return message ?? 'Could not save. Try again.';
 };

 const save = async (field: Field, value: unknown) => {
  const column = field.column;
  if (!rowId) return;
  const target = rowId;
  const key = savedKey(column);
  clearTimeout(saved.get(key));
  saved.delete(key);
  saving.set(column, true);
  errors.delete(column);
  const res = await fetch('/api', {
   method: 'POST',
   headers: { 'Content-Type': 'application/json' },
   body: JSON.stringify({
    method: 'PATCH',
    path: `/guilds/${data.guildId}/plugins/${data.setting}/${rowId}`,
    body: { column, value }
   })
  }).catch(() => null);
  saving.delete(column);

  if (res?.ok) {
   schema = (await res.json()) as GETGuildPlugin;
   // A refusal elsewhere (such as fields to fill in first) may no longer hold.
   errors.clear();
   noteEdited(data.guildId, data.setting);
   // The sidebar and the overview show whether a feature is on.
   if (schema.groups.some((g) => g.fields.some((f) => f.column === column && f.headerToggle))) {
    void refreshPlugins(data.guildId);
   }
   // Outlasts the mark's fade in PluginField (gone after 2.5s).
   saved.set(key, setTimeout(() => saved.delete(key), 2600));
   return;
  }
  const body = (await res?.json().catch(() => null)) as { message?: string } | null;
  const error = await refusal(res, body?.message);
  // The admin moved on to another entry meanwhile; its fields share the column names.
  if (rowId !== target) return;
  errors.set(column, error);
  // After a timeout the field shows what is stored, so a typed draft is dropped then too.
  const reread = res ? res.status === 504 : navigator.onLine;
  if (!keepsDraft(field) || reread) failures.set(column, (failures.get(column) ?? 0) + 1);
 };
 const failures = new SvelteMap<string, number>();

 // Entries of a multi-row feature: one request at a time, so a double click cannot add two.
 let busy = $state(false);
 let entryError = $state('');
 let confirming = $state<string | null>(null);

 const ask = async (method: 'GET' | 'POST' | 'DELETE', path: string) => {
  const res = await fetch('/api', {
   method: 'POST',
   headers: { 'Content-Type': 'application/json' },
   body: JSON.stringify({ method, path })
  }).catch(() => null);
  const body: unknown = await res?.json().catch(() => null);
  if (res?.ok) return { ok: true as const, body };
  const message = (body as { message?: string } | null)?.message;
  return { ok: false as const, unsure: unsure(res), message: message ?? 'Something went wrong. Try again.' };
 };

 /** No reply, or the bridge timed out: Service may still have written the change. */
 const unsure = (res: Response | null) => !res || res.status === 504;
 const base = $derived(`/guilds/${data.guildId}/plugins/${data.setting}`);
 const reload = async () => {
  const fresh = await ask('GET', base);
  if (fresh.ok) schema = fresh.body as GETGuildPlugin;
  return fresh.ok;
 };
 const lateNote = 'No answer in time. The list now shows what is stored.';

 // What the open entry can run and show besides its fields, as Service lists it per group.
 const extras = $derived(row as { actions?: RowAction[]; views?: RowView[] } | null);
 const rowActions = $derived(extras?.actions ?? []);
 const rowViews = $derived((extras?.views ?? []).filter((v) => viewKinds.includes(v.kind)));

 // Secret fields. The stored bots double as the sign that the API takes secrets at all: without
 // an answer the fields stay read-only, as they were.
 let bots = $state<GuildBot[] | null>(null);
 const loadBots = async () => {
  const res = await ask('GET', `/guilds/${data.guildId}/bots`);
  bots = res.ok && Array.isArray(res.body) ? (res.body as GuildBot[]) : null;
 };
 const hasSecret = $derived(schema.groups.some((g) => g.fields.some((f) => f.secret && f.editor === 'bot-token')));
 $effect(() => {
  if (hasSecret) void loadBots();
 });
 const notes = new SvelteMap<string, string>();
 // A value goes to the API and never comes back; the answer names the bot at most.
 const saveSecret = async (column: string, body: SecretWrite) => {
  if (!rowId) return;
  const key = savedKey(column);
  clearTimeout(saved.get(key));
  saved.delete(key);
  saving.set(column, true);
  errors.delete(column);
  notes.delete(column);
  const res = await fetch('/api', {
   method: 'POST',
   headers: { 'Content-Type': 'application/json' },
   body: JSON.stringify({ method: 'POST', path: `${base}/${rowId}/secrets/${column}`, body })
  }).catch(() => null);
  const answer = (await res?.json().catch(() => null)) as { rows?: number; message?: string } | null;

  // A new token for a bot reaches every entry of that bot, so both lists are read again. After a
  // timeout or a server error the token may have been stored, so they are read then too.
  if (res?.ok || unsure(res) || (res?.status ?? 0) >= 500) await Promise.all([reload(), loadBots()]);
  saving.delete(column);
  if (res?.ok) {
   noteEdited(data.guildId, data.setting);
   saved.set(key, setTimeout(() => saved.delete(key), 2600));
   if ((answer?.rows ?? 0) > 1) notes.set(column, `This bot now runs ${answer?.rows} entries on this server.`);
   return;
  }
  errors.set(
   column,
   unsure(res)
    ? 'No answer in time. The page now shows what is stored.'
    : res && res.status >= 500
     ? 'The server ran into a problem. The page now shows what is stored.'
     : await refusal(res, answer?.message)
  );
 };

 // Notes, refusals and pending saves belong to the entry and feature they were made on.
 const forget = () => {
  confirming = null;
  entryError = '';
  errors.clear();
  notes.clear();
  saving.clear();
 };
 $effect(() => {
  void setting;
  untrack(forget);
 });

 const select = (id: string | null) => {
  selectedId = id;
  forget();
  // The open entry lives in the address, so a reload or a shared link opens the same one.
  // Only the query changes, which resolve() cannot express; the lint rule asking for it does not apply.
  const url = new URL(location.href);
  if (id) url.searchParams.set('row', id);
  else url.searchParams.delete('row');
  replaceState(url, page.state);
 };

 // Tracks the id only: row is a new object after every save.
 const openId = $derived(row?.id ?? null);
 $effect(() => {
  const id = openId;
  if (id) void tick().then(() => sideways(`e-${id}`));
 });
 // On the stacked layout the settings below a tapped tab or a new entry can sit off screen.
 const reveal = async () => {
  await tick();
  const el = document.getElementById('sections') ?? document.querySelector('section[id^="p-"]');
  if (el && matchMedia('(max-width: 1023.98px)').matches && el.getBoundingClientRect().top > innerHeight - 200) {
   el.scrollIntoView({ block: 'start' });
  }
 };

 // Entries with the same label get a number, so the list and the delete question tell them apart.
 const suffix = $derived.by(() => {
  const seen = new Map<string, number>();
  return new Map(
   schema.rows.map((r) => {
    const n = (seen.get(r.label) ?? 0) + 1;
    seen.set(r.label, n);
    return [r.id, n > 1 ? ` ${n}` : ''];
   })
  );
 });

 const addEntry = async () => {
  busy = true;
  entryError = '';
  const created = await ask('POST', base);
  if (!created.ok && created.unsure) {
   await reload();
   busy = false;
   entryError = lateNote;
   return;
  }
  const fresh = created.ok ? await ask('GET', base) : created;
  busy = false;
  if (!fresh.ok) {
   entryError = fresh.message;
   return;
  }
  if (!created.ok) return; // never: fresh is created when that failed; narrows the type
  schema = fresh.body as GETGuildPlugin;
  noteEdited(data.guildId, data.setting);
  void refreshPlugins(data.guildId);
  select((created.body as POSTGuildPluginRow).rowId);
  void reveal();
 };

 const deleteEntry = async (id: string) => {
  busy = true;
  entryError = '';
  const res = await ask('DELETE', `${base}/${id}`);
  if (!res.ok && res.unsure) await reload();
  busy = false;
  if (!res.ok) {
   // select() clears the note, so it runs first.
   if (res.unsure) select(schema.rows.some((r) => r.id === id) ? id : (schema.rows[0]?.id ?? null));
   entryError = res.unsure ? lateNote : res.message;
   return;
  }
  schema = res.body as GETGuildPlugin;
  noteEdited(data.guildId, data.setting);
  void refreshPlugins(data.guildId);
  select(schema.rows[0]?.id ?? null);
 };
</script>

<svelte:head>
 <title>{schema.title} · Ayako Dashboard</title>
</svelte:head>

<div class="px-5 sm:px-8 lg:pl-6 lg:pr-14 pt-8 pb-16">
 <div class="max-w-3xl">
  <header>
   <p class="section-label">Feature</p>
   <h1 class="font-display text-[2.25rem] font-600 leading-tight tracking-[-0.015em] text-paper mt-2">
    {schema.title}
   </h1>
   {#if schema.description}
    <p class="font-display italic text-lg text-paper-dim mt-2 max-w-prose whitespace-pre-line"><ChatText text={schema.description} plain /></p>
   {/if}
  </header>

  {#if schema.multiRow}
   {#if schema.rows.length}
    <!-- Below sm the entries form one row that scrolls sideways. -->
    <div class="mt-8 flex flex-nowrap sm:flex-wrap items-center gap-2">
     <div class="flex min-w-0 sm:min-w-auto flex-nowrap overflow-x-auto sm:flex-wrap sm:overflow-visible gap-2" role="tablist" aria-label="Entries">
      {#each schema.rows as r (r.id)}
       <button
        type="button"
        role="tab"
        id="e-{r.id}"
        aria-selected={r.id === row?.id}
        class="shrink-0 max-w-full px-3.5 py-1.5 rounded-[0.35rem_1rem_0.35rem_1rem] border border-line text-sm text-paper-dim transition-colors duration-200 hover:bg-plate-3 hover:text-paper aria-[selected=true]:bg-plate-3 aria-[selected=true]:text-paper aria-[selected=true]:border-line-strong focus-ring"
        onclick={() => select(r.id)}
       >
        <span class="tab-label">
         <ChatText text={r.label} plain />{suffix.get(r.id)}
         <!-- The open entry is underlined by hand: the stroke of the Flourish's stem. -->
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
     <Button variant="secondary" size="sm" loading={busy && !confirming} disabled={busy} onclick={addEntry}>Add</Button>
    </div>
    {#if row?.subtitle || row?.summary}
     <p class="mt-3 text-sm text-paper-dim"><ChatText text={row.subtitle ?? row.summary ?? ''} plain /></p>
    {/if}
    {#if row}
     <div class="mt-3 flex flex-wrap items-center gap-2 text-sm">
      {#if confirming === row.id}
       <!-- On its own line below lg, so a second tap on "Delete entry" lands on the question. -->
       <span class="w-full lg:w-auto text-paper">Delete <ChatText text={row.label} plain />{suffix.get(row.id)}?</span>
       <Button variant="danger" size="sm" loading={busy} disabled={busy} onclick={() => deleteEntry(row.id)}>Delete</Button>
       <Button variant="ghost" size="sm" disabled={busy} onclick={() => (confirming = null)}>Cancel</Button>
      {:else}
       <Button variant="danger" outlined size="sm" disabled={busy} onclick={() => (confirming = row.id)}>Delete entry</Button>
      {/if}
     </div>
    {/if}
   {:else}
    <div class="mt-8 flex flex-wrap items-center gap-3">
     <p class="text-paper-dim">No entries yet.</p>
     <Button variant="secondary" size="sm" loading={busy} disabled={busy} onclick={addEntry}>Add</Button>
    </div>
   {/if}
   {#if entryError}<p class="mt-2 text-sm text-danger" role="alert">{entryError}</p>{/if}
  {/if}

  {#if rowId}
   <!-- Keyed by feature: a reused row would keep the last feature's sideways scroll, often while
        hidden behind Features, and so hide the open first tab. -->
   {#key setting}
   {#if tabbed}
    <!-- Below sm the tabs scroll sideways in one row; above they wrap. Each carries its own piece
         of the rule, and the spacer draws the rest of it on the last line. -->
    <div id="sections" class="mt-8 flex flex-nowrap overflow-x-auto sm:flex-wrap sm:overflow-visible" role="tablist" aria-label="Sections">
     {#each schema.groups as g (g.id)}
      <button
       type="button"
       role="tab"
       id="t-{g.id}"
       aria-selected={g.id === openGroup?.id}
       aria-controls="p-{g.id}"
       tabindex={g.id === openGroup?.id ? 0 : -1}
       class="grow shrink-0 whitespace-nowrap border-b-2 border-line px-3 py-2 text-center font-display text-base font-600 text-paper-dim transition-colors duration-200 hover:text-paper aria-[selected=true]:border-accent aria-[selected=true]:text-paper focus-ring"
       onclick={() => {
        groupId = g.id;
        sideways(`t-${g.id}`);
        void reveal();
       }}
       onkeydown={sectionKeys}
      >
       {g.label}
      </button>
     {/each}
     <span class="border-b-2 border-line" style="flex: 999 1 0%" role="presentation"></span>
    </div>
   {/if}
   {/key}
   {#each tabbed ? schema.groups.filter((g) => g.id === openGroup?.id) : schema.groups as group (group.id)}
    {@const reason = row?.hiddenGroups[group.id]}
    <!-- A lone section named like the feature would repeat the title. -->
    {@const heading = !tabbed && !(schema.groups.length === 1 && group.label === schema.title)}
    {@const hiddenAll = group.fields.map((f) => row?.hidden[f.column])}
    {@const shared = hiddenAll.length > 1 && hiddenAll.every((h) => h !== undefined && h === hiddenAll[0]) ? hiddenAll[0] : undefined}
    <section
     id="p-{group.id}"
     class="feature-group"
     role={tabbed ? 'tabpanel' : undefined}
     aria-labelledby={tabbed ? `t-${group.id}` : heading ? `g-${group.id}` : undefined}
    >
     {#if heading}
      <div class="flex items-center gap-3">
       <h2 id="g-{group.id}" class="min-w-0 font-display text-xl font-600 text-paper">{group.label}</h2>
       <span class="trail" aria-hidden="true"><Flourish width={180} /></span>
      </div>
     {/if}
     {#if group.description}<p class="mt-1 text-sm text-paper-dim max-w-prose whitespace-pre-line">{group.description}</p>{/if}

     {#if reason !== undefined}
      <p class="mt-3 text-sm italic text-paper-faint">{reason || 'Not available with the current settings.'}</p>
     {:else}
      <div class="mt-3">
       {#if shared !== undefined}
        <!-- Every field is hidden for the same reason: said once for the group. -->
        <div class="py-3 border-t border-line flex flex-wrap gap-x-3 text-sm">
         <span class="text-paper-dim">{group.fields.map((f) => f.label).join(', ')}</span>
         <span class="italic text-paper-faint">{shared || 'Hidden with the current settings.'}</span>
        </div>
       {/if}
       {#each shared === undefined ? group.fields : [] as field (field.column)}
        {@const hidden = row?.hidden[field.column]}
        {#if hidden !== undefined}
         <div class="py-3 border-t border-line flex flex-wrap gap-x-3 text-sm">
          <span class="text-paper-dim">{field.label}</span>
          <span class="italic text-paper-faint">{hidden || 'Hidden with the current settings.'}</span>
         </div>
        {:else}
         {#key `${row?.id}:${failures.get(field.column) ?? 0}`}
          <PluginField
           {field}
           value={row?.values[field.column] ?? null}
           roles={data.roles}
           channels={data.channels}
           saving={saving.get(field.column) ?? false}
           saved={saved.has(savedKey(field.column))}
           error={errors.get(field.column) ?? ''}
           bot={(row as { bots?: Record<string, BotIdentity> } | null)?.bots?.[field.column] ?? null}
           {bots}
           note={notes.get(field.column) ?? ''}
           onsave={(value) => save(field, value)}
           onsecret={(body) => saveSecret(field.column, body)}
          />
         {/key}
        {/if}
       {/each}
      </div>
      {@const runnable = rowActions.filter((a) => a.group === group.id)}
      {@const served = [...runnable, ...rowViews.filter((v) => v.group === group.id)]}
      <!-- A view may name its variant after the action's label ("Leaderboard by total days"). -->
      {@const discordOnly = group.actions.filter(
       (a) => !served.some((r) => r.label === a.label || r.label.toLowerCase().startsWith(`${a.label.toLowerCase()} `))
      )}
      {#key row?.id}
       {#each runnable as action (action.name + JSON.stringify(action.body))}
        <ActionButton guildId={data.guildId} {action} onran={reload} />
       {/each}
       {#each rowViews.filter((v) => v.group === group.id) as view (view.name + JSON.stringify(view.query))}
        <DataView
         guildId={data.guildId}
         {view}
         roles={data.roles}
         channels={data.channels}
         stamp={JSON.stringify(row?.values ?? null)}
        />
       {/each}
      {/key}
      {#if discordOnly.length}
       <p class="mt-3 text-sm text-paper-faint">
        {discordOnly.map((a) => a.label).join(', ')}: available with <span class="chip">/settings</span> in Discord.
       </p>
      {/if}
      {#if row?.footers[group.id]}<p class="mt-2 text-sm text-paper-dim"><ChatText text={row.footers[group.id]} plain /></p>{/if}
     {/if}
    </section>
   {/each}
  {/if}
 </div>
</div>

<style>
 /* The open entry's underline. It is drawn from the left when the entry opens. */
 .tab-label {
  position: relative;
  display: inline-block;
  /* A long unbroken name wraps inside its tab instead of running off a narrow screen. */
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

 /* Plain CSS: a class chosen at runtime gets no utility CSS under svelte-scoped (DESIGN §8). */
 .feature-group {
  margin-top: 2.5rem;
 }
 .feature-group[role='tabpanel'] {
  margin-top: 1.25rem;
 }

 /*
  * The right half of the Flourish trails after a group heading. It takes only the room the
  * heading leaves and is cut short before it would make the heading wrap.
  */
 .trail {
  flex: 1 1 0;
  min-width: 0;
  max-width: 90px;
  height: 20px;
  overflow: hidden;
  pointer-events: none;
 }
 .trail :global(svg) {
  display: block;
  max-width: none;
  margin-left: -86px;
 }
</style>
