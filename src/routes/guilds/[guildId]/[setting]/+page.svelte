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
 import { page } from '$app/state';
 import { setContext } from 'svelte';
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

 // A feature with several sections shows one at a time, picked by tab. An id the feature does
 // not have falls back to its first section, so every feature opens on its first one.
 let groupId = $state<string | null>(null);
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

 const saving = new SvelteMap<string, boolean>();
 const errors = new SvelteMap<string, string>();
 // Fields that saved a moment ago show a leaf and "Saved". Keyed by feature, entry and column,
 // so the mark cannot turn up on another entry's field; the timer takes it away again.
 const saved = new SvelteMap<string, ReturnType<typeof setTimeout>>();
 const savedKey = (column: string) => `${data.setting}/${rowId}/${column}`;

 const save = async (column: string, value: unknown) => {
  if (!rowId) return;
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
   noteEdited(data.guildId, data.setting);
   // The sidebar and the overview show whether a feature is on.
   if (schema.groups.some((g) => g.fields.some((f) => f.column === column && f.headerToggle))) {
    void refreshPlugins(data.guildId);
   }
   // Outlasts the mark's fade in PluginField (gone after 2.5s).
   saved.set(key, setTimeout(() => saved.delete(key), 2600));
   return;
  }
  if (unsure(res)) {
   // The write may have landed after the timeout; show what is stored, not the old copy.
   await reload();
   errors.set(column, 'No answer in time. The page now shows the stored values.');
  } else {
   const body = (await res?.json().catch(() => null)) as { message?: string } | null;
   errors.set(column, body?.message ?? 'Could not save. Try again.');
  }
  // Re-mount the field so a switch or select snaps back to the saved value.
  failures.set(column, (failures.get(column) ?? 0) + 1);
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
   unsure(res) ? 'No answer in time. The page now shows what is stored.' : (answer?.message ?? 'Could not save. Try again.')
  );
 };

 const select = (id: string | null) => {
  selectedId = id;
  confirming = null;
  entryError = '';
 };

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
    <p class="font-display italic text-lg text-paper-dim mt-2 max-w-prose whitespace-pre-line">{schema.description}</p>
   {/if}
  </header>

  {#if schema.multiRow}
   {#if schema.rows.length}
    <div class="mt-8 flex flex-wrap items-center gap-2">
     <div class="flex flex-wrap gap-2" role="tablist" aria-label="Entries">
      {#each schema.rows as r (r.id)}
       <button
        type="button"
        role="tab"
        aria-selected={r.id === row?.id}
        class="px-3.5 py-1.5 rounded-[0.35rem_1rem_0.35rem_1rem] border border-line text-sm text-paper-dim transition-colors duration-200 hover:bg-plate-3 hover:text-paper aria-[selected=true]:bg-plate-3 aria-[selected=true]:text-paper aria-[selected=true]:border-line-strong focus-ring"
        onclick={() => select(r.id)}
       >
        <span class="tab-label">
         <ChatText text={r.label} plain />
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
       <span class="text-paper">Delete <ChatText text={row.label} plain />?</span>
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
   {#if tabbed}
    <!-- The tabs wrap on a narrow column. Each carries its own piece of the rule, and the spacer
         draws the rest of it on the last line. -->
    <div class="mt-8 flex flex-wrap" role="tablist" aria-label="Sections">
     {#each schema.groups as g (g.id)}
      <button
       type="button"
       role="tab"
       id="t-{g.id}"
       aria-selected={g.id === openGroup?.id}
       aria-controls="p-{g.id}"
       tabindex={g.id === openGroup?.id ? 0 : -1}
       class="grow whitespace-nowrap border-b-2 border-line px-3 py-2 text-center font-display text-base font-600 text-paper-dim transition-colors duration-200 hover:text-paper aria-[selected=true]:border-accent aria-[selected=true]:text-paper focus-ring"
       onclick={() => (groupId = g.id)}
       onkeydown={sectionKeys}
      >
       {g.label}
      </button>
     {/each}
     <span class="border-b-2 border-line" style="flex: 999 1 0%" role="presentation"></span>
    </div>
   {/if}
   {#each tabbed ? schema.groups.filter((g) => g.id === openGroup?.id) : schema.groups as group (group.id)}
    {@const reason = row?.hiddenGroups[group.id]}
    <section
     id="p-{group.id}"
     class={tabbed ? 'mt-5' : 'mt-10'}
     role={tabbed ? 'tabpanel' : undefined}
     aria-labelledby="{tabbed ? 't' : 'g'}-{group.id}"
    >
     {#if !tabbed}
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
       {#each group.fields as field (field.column)}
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
           onsave={(value) => save(field.column, value)}
           onsecret={(body) => saveSecret(field.column, body)}
          />
         {/key}
        {/if}
       {/each}
      </div>
      {@const runnable = rowActions.filter((a) => a.group === group.id)}
      {@const discordOnly = group.actions.filter((a) => !runnable.some((r) => r.label === a.label))}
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
