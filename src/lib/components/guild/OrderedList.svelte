<script lang="ts">
 /**
  * An ordered list a settings row carries, for example escalation tiers. Rows are added, edited,
  * moved and deleted through one action; each change answers the fresh list.
  */
 import Button from '$lib/components/generic/Button.svelte';
 import type { GETGuildPlugin } from '$lib/scripts/index.js';
 import type { RChannel, RRole } from '@ayako/utility';
 import PluginField from './PluginField.svelte';
 import { actionPath, callApi } from './pluginApi.js';

 type Field = GETGuildPlugin['groups'][number]['fields'][number];
 type Row = { id: string; title: string; values: Record<string, unknown> };
 type List = { rows: Row[]; fields: Field[]; action: string; body: Record<string, unknown>; canAdd: boolean };
 type Change =
  | { op: 'save'; id: string | null; input: Record<string, unknown> }
  | { op: 'delete'; id: string }
  | { op: 'move'; id: string; direction: 'up' | 'down' };

 const {
  guildId,
  list,
  roles,
  channels,
  onstale
 }: { guildId: string; list: List; roles: RRole[]; channels: RChannel[]; onstale: () => void } = $props();

 // Writable derived: follows the loaded list, replaced by the answer of each change.
 let rows = $derived(list.rows);
 // The row being edited: its id, 'new' for a row not stored yet, or nothing.
 let editing = $state<string | null>(null);
 let draft = $state<Record<string, unknown>>({});
 let deleting = $state<string | null>(null);
 let busy = $state(false);
 let error = $state('');

 const change = async (c: Change) => {
  busy = true;
  error = '';
  const res = await callApi<{ rows: Row[] }>('POST', actionPath(guildId, list.action, 'run'), { ...list.body, change: c });
  busy = false;
  if (!res.ok) {
   error = res.message;
   // After a timeout or a server error the change may still have gone through.
   if (res.status >= 500) onstale();
   return false;
  }
  if (Array.isArray(res.body?.rows)) rows = res.body.rows;
  return true;
 };

 const edit = (row: Row | null) => {
  editing = row?.id ?? 'new';
  draft = { ...(row?.values ?? {}) };
  deleting = null;
  error = '';
 };
 const save = async () => {
  if (await change({ op: 'save', id: editing === 'new' ? null : editing, input: draft })) editing = null;
 };
 const remove = async (id: string) => {
  if (await change({ op: 'delete', id })) deleting = null;
 };
</script>

{#snippet form()}
 <div class="mt-2 border-l border-solid border-line pl-4">
  {#each list.fields as field (field.column)}
   <PluginField
    {field}
    value={draft[field.column] ?? null}
    {roles}
    {channels}
    idPrefix="l"
    onsave={(value) => (draft[field.column] = value)}
   />
  {/each}
  <div class="mt-3 flex flex-wrap gap-2">
   <Button size="sm" loading={busy} disabled={busy} onclick={save}>Save</Button>
   <Button variant="ghost" size="sm" disabled={busy} onclick={() => (editing = null)}>Cancel</Button>
  </div>
 </div>
{/snippet}

{#if rows.length}
 <ol class="mt-2 border-t border-solid border-line">
  {#each rows as row, i (row.id)}
   <li class="border-b border-solid border-line py-2.5">
    <div class="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5">
     <p class="min-w-0 truncate text-paper">
      <span class="mr-2 font-mono text-xs text-paper-faint">{i + 1}</span>{row.title}
     </p>
     <div class="flex flex-wrap items-center gap-1.5">
      {#if deleting === row.id}
       <Button variant="ghost" size="sm" disabled={busy} onclick={() => (deleting = null)}>Keep</Button>
       <Button variant="danger" size="sm" loading={busy} disabled={busy} onclick={() => remove(row.id)}>Delete</Button>
      {:else}
       <button
        type="button"
        class="btn-ghost px-2 py-1 text-sm"
        aria-label="Move {row.title} up"
        disabled={busy || i === 0}
        onclick={() => change({ op: 'move', id: row.id, direction: 'up' })}
       >
        <span class="i-tabler-arrow-up" aria-hidden="true"></span>
       </button>
       <button
        type="button"
        class="btn-ghost px-2 py-1 text-sm"
        aria-label="Move {row.title} down"
        disabled={busy || i === rows.length - 1}
        onclick={() => change({ op: 'move', id: row.id, direction: 'down' })}
       >
        <span class="i-tabler-arrow-down" aria-hidden="true"></span>
       </button>
       <Button variant="ghost" size="sm" disabled={busy} onclick={() => (editing === row.id ? (editing = null) : edit(row))}>
        {editing === row.id ? 'Close' : 'Edit'}
       </Button>
       <Button variant="danger" outlined size="sm" disabled={busy} onclick={() => (deleting = row.id)}>Delete</Button>
      {/if}
     </div>
    </div>
    {#if editing === row.id}{@render form()}{/if}
   </li>
  {/each}
 </ol>
{:else}
 <p class="mt-2 text-sm text-paper-dim">None yet.</p>
{/if}

{#if editing === 'new'}
 {@render form()}
{:else if list.canAdd}
 <div class="mt-3">
  <Button variant="secondary" size="sm" disabled={busy} onclick={() => edit(null)}>Add</Button>
 </div>
{/if}
{#if error}<p class="mt-2 text-sm text-danger" role="alert">{error}</p>{/if}
