<script lang="ts">
 /**
  * Editor for 'user' and 'users' fields. Searches the guild's members through Server and saves
  * on every selection change, like Discord's user select. Stored ids that cannot be resolved
  * stay listed by id so they can still be removed.
  */
 import { page } from '$app/state';
 import { untrack } from 'svelte';
 import Select from '$lib/components/generic/Select.svelte';
 import type { GETGuildPlugin } from '$lib/scripts/index.js';
 import type { RChannel, RRole, RUser } from '@ayako/utility';
 import type { POSTResponse } from '@ayako/server/src/routes/v1/guilds/[guildId]/member-search/+server';

 type Field = GETGuildPlugin['groups'][number]['fields'][number];

 // roles and channels are part of the shared editor contract; PluginField prints error.
 const {
  field,
  value,
  saving = false,
  onsave
 }: {
  field: Field;
  value: unknown;
  roles: RRole[];
  channels: RChannel[];
  saving?: boolean;
  error?: string;
  onsave: (value: unknown) => void;
 } = $props();

 const snowflake = /^\d{17,20}$/;
 const multi = $derived(field.arity === 'multi' || field.editor === 'users');
 const ids = $derived(
  (Array.isArray(value) ? value : value === null || value === undefined || value === '' ? [] : [value])
   .map(String)
   .filter((id) => snowflake.test(id))
 );

 const placeholder = (id: string): RUser => ({
  id,
  username: id,
  global_name: null,
  discriminator: '0',
  avatar_url: null,
  banner_url: null
 });

 const known = $state<Record<string, RUser>>({});
 const remember = (users: RUser[]) => users.forEach((u) => (known[u.id] = u));

 const memberSearch = async (body: { query: string } | { ids: string[] }): Promise<POSTResponse> => {
  const res = await fetch('/api', {
   method: 'POST',
   headers: { 'Content-Type': 'application/json' },
   body: JSON.stringify({
    method: 'POST',
    path: `/guilds/${page.params.guildId}/member-search`,
    body
   })
  });
  if (!res.ok) throw new Error(String(res.status));
  return res.json();
 };

 let selected = $state<RUser[]>([]);

 // Resolve names for stored ids once each, also when the value changes elsewhere (chat, Discord).
 // Plain Set on purpose: bookkeeping only, nothing renders from it.
 const requested = new Set<string>();
 $effect(() => {
  const missing = ids.filter((id) => !requested.has(id));
  if (!missing.length) return;
  missing.forEach((id) => requested.add(id));
  memberSearch({ ids: missing.slice(0, 100) })
   .then((users) => {
    remember(users);
    selected = selected.map((u) => known[u.id] ?? u);
   })
   .catch(() => {});
 });

 // Ids of the last save sent, until the stored value reflects it. Picks made while that save runs
 // differ from it, so they survive the resync below and go out as the next save.
 let sent: string | null = null;
 const key = (users: RUser[]) => users.map((u) => u.id).join();

 // Select mutates its selection in place, so it gets a proxied copy. It follows the stored value
 // when that changes, which also drops a selection Service rejected or rewrote.
 $effect.pre(() => {
  const stored = ids;
  untrack(() => {
   if (saving) return;
   const current = key(selected);
   if (current === stored.join()) {
    sent = null;
    return;
   }
   if (sent !== null && current !== sent) return;
   sent = null;
   selected = stored.map((id) => known[id] ?? placeholder(id));
  });
 });

 let options = $state<RUser[]>([]);
 let searching = $state(false);
 let latest = '';

 const search = async (text: string) => {
  const query = text.trim();
  latest = query;
  if (!query) {
   options = [];
   searching = false;
   return;
  }
  if (snowflake.test(query)) {
   options = [known[query] ?? placeholder(query)];
   searching = false;
   return;
  }
  searching = true;
  const found = await memberSearch({ query }).catch(() => [] as RUser[]);
  if (latest !== query) return;
  searching = false;
  options = found;
 };

 // Select only calls onupdate once its list closes, so saves follow the bound selection instead,
 // like Discord's user select. Comparing with the stored and the sent ids stops resends and loops.
 $effect(() => {
  const picked = $state.snapshot(selected) as RUser[];
  if (saving) return;
  const next = [...new Set(picked.map((u) => u.id).filter((id) => snowflake.test(id)))].slice(
   0,
   multi ? 25 : 1
  );
  if (next.join() === ids.join() || next.join() === sent) return;
  sent = next.join();
  remember(picked);
  onsave(multi ? next : (next[0] ?? null));
 });
</script>

<div class="relative">
 <Select
  type="User"
  id={`f-${field.column}`}
  label={field.label}
  {options}
  bind:selectedOptions={selected}
  maxOpts={multi ? 25 : 1}
  minOpts={0}
  required={false}
  searchable
  ontyping={search}
 />
 <!-- The list shows "Searching" itself; this only announces it. -->
 <p class="sr-only" aria-live="polite">
  {searching ? 'Searching' : ''}
 </p>
</div>
