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
 import { pluginsOf, refreshPlugins } from '$lib/stores/livePlugins.svelte.js';
 import { addNotification } from '$lib/stores/notifications.svelte.js';
 import { noteEdited } from '$lib/stores/recentFeatures.svelte.js';
 import { getMainBotInvite } from '$lib/utils/discord.js';
 import { parentOf } from '$lib/utils/settingsNav.js';
 import { goto, invalidate } from '$app/navigation';
 import { resolve } from '$app/paths';
 import { navigating, page } from '$app/state';
 import { setContext, tick, untrack } from 'svelte';
 import { SvelteMap } from 'svelte/reactivity';
 import type { PageData } from './$types';

 const { data }: { data: PageData } = $props();

 // Writable derived: follows navigation, replaced by the fresh schema after each save.
 let schema = $derived<GETGuildPlugin>(data.schema);
 // The open entry is tracked by id, never by position, so a save cannot move the edit elsewhere.
 // A link from the chat can name the entry to open (?row=); otherwise the first one is shown.
 // Read from the current rows, so an entry added on this page is found once the address names it.
 let selectedId = $derived<string | null>(
  schema.rows.find((r) => r.id === page.url.searchParams.get('row'))?.id ?? schema.rows[0]?.id ?? null
 );
 const row = $derived(schema.rows.find((r) => r.id === selectedId) ?? schema.rows[0] ?? null);
 // A single-row feature's row is keyed by the server and created on the first save.
 const rowId = $derived(row?.id ?? (schema.multiRow ? null : data.guildId));

 // Entry labels, notes and refusals come from Service and can name a role, channel or member as a mention.
 let users = $state<Record<string, string>>({});
 // Plain Set on purpose: bookkeeping only, nothing renders from it.
 const asked = new Set<string>();
 $effect(() => {
  const texts = [
   ...schema.rows.flatMap((r) => [r.label, r.subtitle ?? '', r.summary ?? '', ...Object.values(r.footers)]),
   ...errors.values(),
   entryError
  ];
  const missing = [
   ...new Set(texts.flatMap((t) => parseMentions(t)).flatMap((m) => (m.kind === 'user' ? [m.id] : [])))
  ].filter((id) => !asked.has(id));
  if (!missing.length) return;
  missing.forEach((id) => asked.add(id));
  void memberNames(data.guildId, missing).then((found) => Object.assign(users, found));
 });
 setContext<MentionNames>(mentionNames, {
  channel: (id) => data.channels.find((c) => c.id === id)?.name ?? (data.missing.includes('channels') ? id : 'deleted-channel'),
  role: (id) => data.roles.find((r) => r.id === id) ?? { name: data.missing.includes('roles') ? id : 'deleted-role' },
  user: (id) => users[id] ?? id,
  setting: () => null
 });

 let retrying = $state(false);
 const retryLists = async () => {
  if (retrying) return;
  retrying = true;
  await invalidate('feature:lists').finally(() => (retrying = false));
 };

 /**
  * Writes the open entry or section into the address (?row=, ?section=), so a reload, Back or a
  * shared link opens the same one. Through goto: a shallow replaceState leaves page.url and the
  * history entry on the old address. Only the query changes, which resolve() cannot express.
  */
 const address = (key: 'row' | 'section', value: string | null) => {
  // The admin opened another page: a goto now would cancel that link, or change that page's address.
  const own = resolve('/guilds/[guildId]/[setting]', { guildId: data.guildId, setting: data.setting });
  if ((navigating.to?.url ?? location).pathname !== own) return;
  const url = new URL(location.href);
  if (value) url.searchParams.set(key, value);
  else url.searchParams.delete(key);
  // ponytail: offline the root layout cancels every navigation with a notice; the address catches up on the next pick.
  if (navigator.onLine) void goto(url, { replaceState: true, noScroll: true, keepFocus: true, state: page.state });
 };

 /** Arrow keys, Home and End in a tab row: the id to open next, or null for any other key. */
 const nextTab = (event: KeyboardEvent, ids: string[], at: number) => {
  if (event.altKey || event.ctrlKey || event.metaKey) return null;
  const to = ({ ArrowRight: at + 1, ArrowLeft: at - 1, Home: 0, End: ids.length - 1 } as Record<string, number>)[event.key];
  if (to === undefined || !ids.length) return null;
  event.preventDefault();
  return ids[(to + ids.length) % ids.length];
 };

 // A feature with several sections shows one at a time, picked by tab. Another feature's address
 // names no section, so it opens on its first.
 const setting = $derived(data.setting);
 let groupId = $derived<string | null>(page.url.searchParams.get('section'));
 const tabbed = $derived(schema.groups.length > 1);
 const openGroup = $derived(schema.groups.find((g) => g.id === groupId) ?? schema.groups[0] ?? null);
 const openSection = (id: string) => {
  groupId = id;
  address('section', id);
 };
 const sectionKeys = (event: KeyboardEvent) => {
  const id = nextTab(
   event,
   schema.groups.map((g) => g.id),
   schema.groups.findIndex((g) => g.id === openGroup?.id)
  );
  if (!id) return;
  openSection(id);
  document.getElementById(`t-${id}`)?.focus();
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
 // The fields a refusal points at, by the column whose save was refused.
 const named = new SvelteMap<string, { column: string; group: string }[]>();
 /** Opens the field's section and puts the focus on it. */
 const jump = async (to: { column: string; group: string }) => {
  if (tabbed && schema.groups.some((g) => g.id === to.group)) openSection(to.group);
  await tick();
  const el = document.getElementById(`f-${to.column}`);
  el?.scrollIntoView({ block: 'center' });
  el?.focus({ preventScroll: true });
 };
 // The feature a refusal says this field needs (such as the one whose bot must be on the server).
 const needs = new SvelteMap<string, string>();
 const jumpsOf = (column: string) => {
  const fields = (named.get(column) ?? []).flatMap((to) => {
   const label = schema.groups.find((g) => g.id === to.group)?.fields.find((f) => f.column === to.column)?.label;
   return label ? [{ label, go: () => void jump(to) }] : [];
  });
  const setting = needs.get(column);
  const title = setting && everyPage.find((p) => p.setting === setting)?.title;
  if (!setting || !title) return fields;
  return [...fields, { label: `Open ${title}`, go: () => void goto(hrefOf(setting)) }];
 };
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
  const at = here;
  const { guildId, setting } = data;
		const { title } = schema;
  const key = savedKey(column);
  clearTimeout(saved.get(key));
  saved.delete(key);
  saving.set(column, true);
  errors.delete(column);
  named.delete(column);
  needs.delete(column);
  const res = await fetch('/api', {
   method: 'POST',
   headers: { 'Content-Type': 'application/json' },
   body: JSON.stringify({
    method: 'PATCH',
    path: `${base}/${rowId}${q}`,
    body: { column, value }
   })
  }).catch(() => null);
  if (here === at) saving.delete(column);

  if (res?.ok) {
   const fresh = (await res.json()) as GETGuildPlugin;
   noteEdited(guildId, setting);
   // The sidebar and the overview show whether a feature is on.
   if (fresh.groups.some((g) => g.fields.some((f) => f.column === column && f.headerToggle))) {
    void refreshPlugins(guildId);
   }
   if (here !== at) return;
   schema = fresh;
   // A refusal elsewhere (such as fields to fill in first) may no longer hold.
   errors.clear();
   named.clear();
   needs.clear();
   // Outlasts the mark's fade in PluginField (gone after 2.5s).
   saved.set(key, setTimeout(() => saved.delete(key), 2600));
   return;
  }
  const body = (await res?.json().catch(() => null)) as { message?: string; fields?: unknown; setting?: unknown } | null;
  if (here !== at) return tellLeft(`${title}, ${field.label}`, unsure(res), body?.message);
  const error = await refusal(res, body?.message);
  // The admin moved on to another entry meanwhile; its fields share the column names.
  if (here !== at || rowId !== target) return;
  errors.set(column, error);
  // A refusal may name the fields it is about. Shown only with the bot's own sentence.
  if (error === body?.message && Array.isArray(body.fields)) {
   named.set(
    column,
    body.fields.filter(
     (f): f is { column: string; group: string } =>
      typeof f?.column === 'string' && typeof f?.group === 'string' && f.column !== column
    )
   );
  }
  if (error === body?.message && typeof body.setting === 'string' && body.setting !== data.setting) {
   needs.set(column, body.setting);
  }
  // After a timeout the field shows what is stored, so a typed draft is dropped then too.
  const reread = res ? res.status === 504 : navigator.onLine;
  if (!keepsDraft(field) || reread) {
   // The re-mount destroys the focused control; the new one takes the focus back.
   const id = `f-${column}`;
   const at = document.activeElement;
   const focused =
    !!at && (at.id === id || at.id.startsWith(`${id}-`) || !!document.getElementById(id)?.closest('.field')?.contains(at));
   failures.set(column, (failures.get(column) ?? 0) + 1);
   if (focused) void tick().then(() => document.getElementById(id)?.focus());
  }
 };
 const failures = new SvelteMap<string, number>();

 // Entries of a multi-row feature: one request at a time, so a double click cannot add two.
 // The running button shows the spinner and keeps the focus; it is never disabled while focused.
 let busy = $state<'add' | 'delete' | null>(null);
 let entryError = $state('');
 let confirming = $state<string | null>(null);
 // The row under the entries: "Delete entry", or the delete question.
 let bar = $state<HTMLElement>();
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
 /** After an entry was added or deleted: the open entry's tab, or Add when none is left. */
 const focusEntry = async () => {
  await tick();
  const el = document.getElementById(`e-${row?.id}`) ?? document.querySelector<HTMLElement>('#no-entries button');
  el?.focus({ preventScroll: true });
 };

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
 // A list of child rows names the entry it belongs to on every call.
 const q = $derived(data.parent ? `?parent=${data.parent}` : '');
 // Names the list on screen. Every request notes it first: an answer that arrives after the admin
 // opened another page must not replace what that page shows, or the next click would change it.
 const here = $derived(base + q);
 /** A toast takes plain text, so a role or channel mention is replaced by its name. */
 const byName = (text: string) =>
  text
   .replace(/<@&(\d+)>/g, (raw, id) => data.roles.find((r) => r.id === id)?.name ?? raw)
   .replace(/<#(\d+)>/g, (raw, id) => data.channels.find((c) => c.id === id)?.name ?? raw);
 /** A write that failed after the admin left its page: the field is gone, so a toast tells it. */
 const tellLeft = (what: string, late: boolean, message?: string) =>
  void addNotification({
   type: 'error',
   title: late ? `${what}: no answer in time` : `${what}: not saved`,
   message: late ? 'Open the feature again to see what is stored.' : message && byName(message)
  });
 const reload = async () => {
  const at = here;
  const fresh = await ask('GET', at);
  if (fresh.ok && here === at) schema = fresh.body as GETGuildPlugin;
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
  const { guildId } = data;
  const res = await ask('GET', `/guilds/${guildId}/bots`);
  if (guildId !== data.guildId) return;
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
  const at = here;
  const { guildId, setting } = data;
		const { title } = schema;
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
  if (res?.ok) noteEdited(guildId, setting);
  if (here !== at) {
   if (!res?.ok) tellLeft(`${title}, bot token`, unsure(res), answer?.message);
   return;
  }
  saving.delete(column);
  if (res?.ok) {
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
  void here;
  untrack(forget);
 });

 // Leaving a section drops its typed drafts, so their refusals go with them.
 let shownGroup: string | undefined;
 $effect(() => {
  const id = openGroup?.id;
  untrack(() => {
   if (shownGroup && shownGroup !== id) {
    for (const f of schema.groups.find((g) => g.id === shownGroup)?.fields ?? []) {
     errors.delete(f.column);
     failures.delete(f.column);
    }
   }
  });
  shownGroup = id;
 });

 const select = (id: string | null) => {
  selectedId = id;
  forget();
  address('row', id);
 };
 const entryKeys = (event: KeyboardEvent) => {
  const id = nextTab(
   event,
   schema.rows.map((r) => r.id),
   schema.rows.findIndex((r) => r.id === row?.id)
  );
  if (!id) return;
  select(id);
  document.getElementById(`e-${id}`)?.focus();
 };

 // The delete question closes on Escape, and on a mouse press outside it. Touch keeps it open:
 // below lg the question sits where a second tap on "Delete entry" lands.
 const closeKeys = (event: KeyboardEvent) => {
  const at = document.activeElement;
  if (event.key !== 'Escape' || !confirming || busy || !(at === document.body || bar?.contains(at))) return;
  keepEntry();
 };
 const closePress = (event: PointerEvent) => {
  if (confirming && !busy && event.pointerType === 'mouse' && !bar?.contains(event.target as Node)) confirming = null;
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
 // An entry keeps the number it got first, so deleting or renaming one never renumbers the rest.
 // Plain Map on purpose: bookkeeping only. ponytail: holds every entry seen this visit; tiny.
 const numbers = new Map<string, { label: string; n: number }>();
 const suffix = $derived.by(() => {
  const top = new Map<string, number>();
  for (const r of schema.rows) {
   const had = numbers.get(r.id);
   if (had?.label === r.label) top.set(r.label, Math.max(had.n, top.get(r.label) ?? 0));
  }
  for (const r of schema.rows) {
   if (numbers.get(r.id)?.label === r.label) continue;
   const n = (top.get(r.label) ?? 0) + 1;
   top.set(r.label, n);
   numbers.set(r.id, { label: r.label, n });
  }
  return new Map(schema.rows.map((r) => [r.id, (numbers.get(r.id)?.n ?? 1) > 1 ? ` ${numbers.get(r.id)?.n}` : '']));
 });

 const addEntry = async () => {
  if (busy) return;
  busy = 'add';
  confirming = null;
  entryError = '';
  const at = here;
  const { guildId, setting } = data;
		const { title } = schema;
  const created = await ask('POST', at);
  if (created.ok) {
   noteEdited(guildId, setting);
   void refreshPlugins(guildId);
  } else if (here !== at) {
   busy = null;
   return tellLeft(`${title}, new entry`, created.unsure, created.message);
  }
  if (!created.ok && created.unsure) {
   await reload();
   busy = null;
   if (here === at) entryError = lateNote;
   return;
  }
  const fresh = created.ok ? await ask('GET', at) : created;
  busy = null;
  if (here !== at) return;
  if (!fresh.ok) {
   entryError = fresh.message;
   return;
  }
  if (!created.ok) return; // never: fresh is created when that failed; narrows the type
  schema = fresh.body as GETGuildPlugin;
  select((created.body as POSTGuildPluginRow).rowId);
  void focusEntry();
  void reveal();
 };

 const deleteEntry = async (id: string) => {
  if (busy) return;
  busy = 'delete';
  entryError = '';
  const at = here;
  const { guildId, setting } = data;
		const { title } = schema;
  const res = await ask('DELETE', `${base}/${id}${q}`);
  if (res.ok) {
   noteEdited(guildId, setting);
   void refreshPlugins(guildId);
  } else if (here !== at) {
   busy = null;
   return tellLeft(`${title}, delete entry`, res.unsure, res.message);
  }
  if (!res.ok && res.unsure) await reload();
  busy = null;
  if (here !== at) return;
  if (!res.ok) {
   // select() clears the note, so it runs first.
   if (res.unsure) select(schema.rows.some((r) => r.id === id) ? id : (schema.rows[0]?.id ?? null));
   entryError = res.unsure ? lateNote : res.message;
   if (res.unsure) void focusEntry();
   return;
  }
  schema = res.body as GETGuildPlugin;
  select(schema.rows[0]?.id ?? null);
  void focusEntry();
 };

 // A finished run, or one whose outcome is unknown, can change what the views show.
 let runs = $state(0);
 const ran = () => {
  runs += 1;
  void reload();
 };

 // A list of child rows is a page only from the entry it belongs to, and for itself.
 const reachable = (e: object & { setting: string }) =>
  !parentOf(e) || parentOf(e) === data.setting || e.setting === data.setting;
 // A group action that is another page of this plugin (its parent or an extra) links there.
 const pages = $derived(
  (pluginsOf(data.guildId, data.plugins) ?? [])
   .filter((p) => p.setting === data.setting || p.extras.some((e) => e.setting === data.setting))
   .flatMap((p) => [{ setting: p.setting, title: p.title }, ...p.extras.filter(reachable)])
   .filter((p) => p.setting !== data.setting)
 );
 // The bot may name the page an action opens (`setting`); without it, an action titled like
 // one of this plugin's own pages is matched by that title.
 const everyPage = $derived(
  (pluginsOf(data.guildId, data.plugins) ?? []).flatMap((p) => [
   { setting: p.setting, title: p.title },
   ...p.extras.filter(reachable)
  ])
 );
 /** A page's address; a list of child rows opens on the open entry's rows. */
 const hrefOf = (setting: string) => {
  const href = resolve('/guilds/[guildId]/[setting]', { guildId: data.guildId, setting });
  const child = everyPage.find((p) => p.setting === setting);
  return child && parentOf(child) === data.setting && row ? `${href}?parent=${row.id}` : href;
 };
 // On a list of child rows: the page and entry it belongs to.
 const back = $derived.by(() => {
  const self = everyPage.find((p) => p.setting === data.setting);
  const setting = data.parent && self ? parentOf(self) : null;
  const title = setting && everyPage.find((p) => p.setting === setting)?.title;
  if (!setting || !title) return null;
  return { title, href: `${resolve('/guilds/[guildId]/[setting]', { guildId: data.guildId, setting })}?row=${data.parent}` };
 });
 const pageOf = (a: { label: string; setting?: string }) =>
  a.setting && a.setting !== data.setting
   ? { setting: a.setting, title: everyPage.find((p) => p.setting === a.setting)?.title ?? a.label }
   : pages.find((p) => p.title.toLowerCase() === a.label.toLowerCase());

 // The feature's own Ayako bot, where the bot offers an add link and does not know it to be on
 // this server. The link comes from the bot; only Discord's own add page is accepted.
 const ownBot = $derived.by(() => {
  const plugin = (pluginsOf(data.guildId, data.plugins) ?? []).find((p) => p.setting === data.setting);
  const bot = plugin?.bot as { name?: string; present: boolean; invite?: string | null } | null | undefined;
  if (!plugin || !bot?.invite || bot.present || !URL.canParse(bot.invite)) return null;
  const url = new URL(bot.invite);
  if (url.protocol !== 'https:' || url.hostname !== 'discord.com') return null;
  url.searchParams.set('guild_id', data.guildId);
  url.searchParams.set('disable_guild_select', 'true');
  return { name: bot.name ?? `Ayako | ${plugin.name}`, href: url.href };
 });

 // A feature without its own bot, on a server where only plugin bots were found. The bot list can
 // lose entries, so the page never says that the feature does not run.
 const needsMain = $derived(
  data.guild.hasMainBot === false &&
   (pluginsOf(data.guildId, data.plugins) ?? []).some(
    (p) => !p.bot && (p.setting === data.setting || p.extras.some((e) => e.setting === data.setting))
   )
 );

 // Neighbouring fields hidden for the same reason share one row that names them all.
 type Part = { field: Field } | { key: string; labels: string[]; reason: string };
 const parts = (fields: Field[]) =>
  fields.reduce<Part[]>((out, field) => {
   const reason = row?.hidden[field.column];
   const last = out[out.length - 1];
   if (reason === undefined) out.push({ field });
   else if (last && 'reason' in last && last.reason === reason) last.labels.push(field.label);
   else out.push({ key: field.column, labels: [field.label], reason });
   return out;
  }, []);
</script>

<svelte:head>
 <title>{schema.title} · {data.guild.name} · Ayako Dashboard</title>
</svelte:head>

<svelte:window onkeydown={closeKeys} onpointerdown={closePress} />

<div class="px-5 sm:px-8 lg:pl-6 lg:pr-14 pt-8 pb-16">
 <div class="max-w-3xl">
  <header>
   {#if back}
    <a class="section-label link-quiet" href={back.href}>{back.title}</a>
   {:else}
    <p class="section-label">Feature</p>
   {/if}
   <h1 class="font-display text-[2.25rem] font-600 leading-tight tracking-[-0.015em] text-paper mt-2">
    {schema.title}
   </h1>
   {#if schema.description}
    <p class="font-display italic text-lg text-paper-dim mt-2 max-w-prose whitespace-pre-line"><ChatText text={schema.description} plain /></p>
   {/if}
   {#if ownBot}
    <p class="mt-3 text-sm text-paper-dim">
     {ownBot.name} is this feature's own bot.
     <a class="link-quiet" href={ownBot.href} target="_blank" rel="noopener noreferrer">Add it to this server</a>
    </p>
   {/if}
   {#if needsMain}
    <p class="mt-3 text-sm text-paper-dim">
     The main Ayako bot was not found on this server. This feature needs it.
     <a class="link-quiet" href={getMainBotInvite(data.guildId)} target="_blank" rel="noopener noreferrer">Add it to this server</a>
    </p>
   {/if}
   {#if data.missing.length}
    <!-- Without its list a field cannot name what is stored and would pass for unset. -->
    <p class="mt-4 text-paper" role="alert">
     The {data.missing.join(' and ')} of this server could not be loaded, so fields that use them look empty.
    </p>
    <!-- aria-disabled, so a keyboard user keeps focus on it while the lists are read again. -->
    <button
     type="button"
     class="btn-secondary mt-3 px-4 py-2 text-sm"
     aria-disabled={retrying}
     aria-busy={retrying}
     onclick={retryLists}
    >
     Try again
    </button>
   {/if}
  </header>

  {#if schema.multiRow}
   {#if schema.rows.length}
    <!-- Below sm the entries form one row that scrolls sideways, and again from lg to xl, where
         the column between the sidebar and the chat is as narrow as a phone. -->
    <div class="mt-8 flex flex-nowrap sm:flex-wrap lg:flex-nowrap xl:flex-wrap items-center gap-2">
     <div class="flex min-w-0 sm:min-w-auto lg:min-w-0 xl:min-w-auto flex-nowrap overflow-x-auto sm:flex-wrap sm:overflow-visible lg:flex-nowrap lg:overflow-x-auto xl:flex-wrap xl:overflow-visible gap-2" role="tablist" aria-label="Entries">
      {#each schema.rows as r (r.id)}
       <button
        type="button"
        role="tab"
        id="e-{r.id}"
        aria-selected={r.id === row?.id}
        aria-controls="entry-panel"
        tabindex={r.id === row?.id ? 0 : -1}
        class="shrink-0 max-w-full px-3.5 py-1.5 rounded-[0.35rem_1rem_0.35rem_1rem] border border-line text-sm text-paper-dim transition-colors duration-200 hover:bg-plate-3 hover:text-paper aria-[selected=true]:bg-plate-3 aria-[selected=true]:text-paper aria-[selected=true]:border-line-strong focus-ring"
        onclick={() => select(r.id)}
        onkeydown={entryKeys}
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
     <Button variant="secondary" size="sm" loading={busy === 'add'} disabled={busy === 'delete'} onclick={addEntry}>Add</Button>
    </div>
    {#if row?.subtitle || row?.summary}
     <p class="mt-3 text-sm text-paper-dim"><ChatText text={row.subtitle ?? row.summary ?? ''} plain /></p>
    {/if}
    {#if row}
     <div class="mt-3 flex flex-wrap items-center gap-2 text-sm" bind:this={bar}>
      {#if confirming === row.id}
       <!-- On its own line below lg, so a second tap on "Delete entry" lands on the question. -->
       <span class="w-full lg:w-auto text-paper">Delete <ChatText text={row.label} plain />{suffix.get(row.id)}?</span>
       <Button variant="danger" size="sm" loading={busy === 'delete'} onclick={() => deleteEntry(row.id)}>Delete</Button>
       <Button variant="ghost" size="sm" disabled={busy !== null} onclick={keepEntry}>Cancel</Button>
      {:else}
       <Button variant="danger" outlined size="sm" disabled={busy !== null} onclick={askDelete}>Delete entry</Button>
      {/if}
     </div>
    {/if}
   {:else}
    <div id="no-entries" class="mt-8 flex flex-wrap items-center gap-3">
     <p class="text-paper-dim">No entries yet.</p>
     <Button variant="secondary" size="sm" loading={busy === 'add'} onclick={addEntry}>Add</Button>
    </div>
   {/if}
   {#if entryError}<p class="mt-2 text-sm text-danger" role="alert"><ChatText text={entryError} plain /></p>{/if}
  {/if}

  {#if rowId}
   <!-- The open entry's settings: the panel of the Entries tabs. -->
   <div id="entry-panel" role={schema.multiRow ? 'tabpanel' : undefined} aria-labelledby={schema.multiRow ? `e-${rowId}` : undefined}>
   <!-- Keyed by feature: a reused row would keep the last feature's sideways scroll, often while
        hidden behind Features, and so hide the open first tab. -->
   {#key setting}
   {#if tabbed}
    <!-- Below sm, and from lg to xl beside the chat, the tabs scroll sideways in one row; elsewhere
         they wrap. Each carries its own piece of the rule, and the spacer draws the rest of it on
         the last line. -->
    <div id="sections" class="mt-8 flex flex-nowrap overflow-x-auto sm:flex-wrap sm:overflow-visible lg:flex-nowrap lg:overflow-x-auto xl:flex-wrap xl:overflow-visible" role="tablist" aria-label="Sections">
     {#each schema.groups as g (g.id)}
      <button
       type="button"
       role="tab"
       id="t-{g.id}"
       aria-selected={g.id === openGroup?.id}
       aria-controls={g.id === openGroup?.id ? `p-${g.id}` : undefined}
       tabindex={g.id === openGroup?.id ? 0 : -1}
       class="grow shrink-0 whitespace-nowrap border-b-2 border-line px-3 py-2 text-center font-display text-base font-600 text-paper-dim transition-colors duration-200 hover:text-paper aria-[selected=true]:border-accent aria-[selected=true]:text-paper focus-ring"
       onclick={() => {
        openSection(g.id);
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
       {#each parts(group.fields) as part ('field' in part ? part.field.column : `h-${part.key}`)}
        {#if !('field' in part)}
         <div class="py-3 border-t border-line flex flex-wrap gap-x-3 text-sm">
          <span class="text-paper-dim">{part.labels.join(', ')}</span>
          <span class="italic text-paper-faint">{part.reason || 'Hidden with the current settings.'}</span>
         </div>
        {:else}
         {@const field = part.field}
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
           jumps={jumpsOf(field.column)}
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
        <ActionButton guildId={data.guildId} {action} onran={ran} />
       {/each}
       {#each rowViews.filter((v) => v.group === group.id) as view (view.name + JSON.stringify(view.query))}
        <DataView
         guildId={data.guildId}
         {view}
         roles={data.roles}
         channels={data.channels}
         stamp={`${runs}:${JSON.stringify(row?.values ?? null)}`}
        />
       {/each}
      {/key}
      {@const linked = discordOnly.flatMap((a) => pageOf(a) ?? [])}
      {@const unlinked = discordOnly.filter((a) => !pageOf(a))}
      {#each linked as p (p.setting)}
       <p class="mt-3 text-sm">
        <a class="link-quiet" href={hrefOf(p.setting)}>{p.title}</a>
       </p>
      {/each}
      {#if unlinked.length}
       <p class="mt-3 text-sm text-paper-faint">
        {unlinked.map((a) => a.label).join(', ')}: available with <span class="chip">/settings</span> in Discord.
       </p>
      {/if}
      {#if row?.footers[group.id]}<p class="mt-2 text-sm text-paper-dim"><ChatText text={row.footers[group.id]} plain /></p>{/if}
     {/if}
    </section>
   {/each}
   </div>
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
