<script lang="ts">
 /**
  * An ordered list a settings row carries, for example escalation tiers. Rows are added, edited,
  * moved and deleted through one action; each change answers the fresh list.
  */
 import ChatText from '$lib/components/chat/ChatText.svelte';
 import { tick } from 'svelte';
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
 let box = $state<HTMLElement>();

 const wide = () => matchMedia('(min-width: 1024px)').matches;
 // Rows re-render after every change, so the focus is put back by hand, once the DOM is in.
 const focus = async (...selectors: string[]) => {
  await tick();
  for (const sel of selectors) {
   const el = box?.querySelector<HTMLElement>(sel);
   // Below lg the page stays where the finger left it.
   if (el && !(el as HTMLButtonElement).disabled) return el.focus({ preventScroll: !wide() });
  }
 };
 const row$ = (id: string | undefined) => `[data-row="${id}"]`;
 // The first control of the open form. Below lg it is left alone: a focused field opens the
 // phone keyboard.
 const focusForm = () =>
  wide() && focus('[data-form] :is(input:not([tabindex="-1"]), textarea, [role="combobox"], [role="switch"], button)');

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

 const move = async (id: string, direction: 'up' | 'down') => {
  if (busy) return;
  await change({ op: 'move', id, direction });
  // The same arrow again, or the other one once the row reached an end.
  void focus(`${row$(id)} [data-move="${direction}"]`, `${row$(id)} [data-move]:not(:disabled)`);
 };

 const edit = (row: Row | null) => {
  editing = row?.id ?? 'new';
  draft = { ...(row?.values ?? {}) };
  deleting = null;
  error = '';
  void focusForm();
 };
 // Back to the button that opened the form: the row's Edit, or Add.
 const close = () => {
  const was = editing;
  editing = null;
  void focus(was === 'new' ? '[data-add] button' : `${row$(was ?? '')} [data-edit] button`);
 };
 const save = async (e: SubmitEvent) => {
  e.preventDefault();
  if (busy) return;
  if (await change({ op: 'save', id: editing === 'new' ? null : editing, input: draft })) close();
 };
 const ask = (id: string | null) => {
  const was = deleting;
  deleting = id;
  void focus(id ? `${row$(id)} [data-keep] button` : `${row$(was ?? '')} [data-delete] button`);
 };
 const remove = async (id: string) => {
  const next = rows[rows.findIndex((r) => r.id === id) + 1]?.id;
  if (!(await change({ op: 'delete', id }))) return;
  deleting = null;
  // The next row, else Add, else the row before.
  void focus(`${row$(next)} [data-delete] button`, '[data-add] button', 'li:last-child [data-delete] button');
 };
 // Escape steps back out of a delete question or an open form. An open list in the form
 // takes the first Escape itself.
 const keys = (e: KeyboardEvent) => {
  const at = e.target as HTMLElement;
  if (e.key !== 'Escape' || busy || !box?.contains(at) || at.getAttribute('aria-expanded') === 'true') return;
  if (deleting) ask(null);
  else if (editing && at.closest('[data-form]')) close();
 };
</script>

<svelte:window onkeydown={keys} />

{#snippet form()}
 <form data-form novalidate class="mt-2 border-l border-solid border-line pl-4" onsubmit={save}>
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
   <Button type="submit" size="sm" loading={busy}>Save</Button>
   <Button variant="ghost" size="sm" disabled={busy} onclick={close}>Cancel</Button>
  </div>
 </form>
{/snippet}

<div bind:this={box}>
{#if rows.length}
 <ol class="mt-2 border-t border-solid border-line">
  {#each rows as row, i (row.id)}
   <li data-row={row.id} class="border-b border-solid border-line py-2.5">
    <div class="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5">
     <p class="min-w-0 truncate text-paper">
      <span class="mr-2 font-mono text-xs text-paper-faint">{i + 1}</span>{row.title}
     </p>
     <div class="flex flex-wrap items-center gap-1.5">
      {#if deleting === row.id}
       <span data-keep class="contents"><Button variant="ghost" size="sm" disabled={busy} onclick={() => ask(null)}>Keep</Button></span>
       <Button variant="danger" size="sm" loading={busy} onclick={() => remove(row.id)}>Delete</Button>
      {:else}
       <button
        type="button"
        class="btn-ghost px-2 py-1 text-sm"
        data-move="up"
        aria-label="Move {row.title} up"
        aria-disabled={busy}
        disabled={i === 0}
        onclick={() => move(row.id, 'up')}
       >
        <span class="i-tabler-arrow-up" aria-hidden="true"></span>
       </button>
       <button
        type="button"
        class="btn-ghost px-2 py-1 text-sm"
        data-move="down"
        aria-label="Move {row.title} down"
        aria-disabled={busy}
        disabled={i === rows.length - 1}
        onclick={() => move(row.id, 'down')}
       >
        <span class="i-tabler-arrow-down" aria-hidden="true"></span>
       </button>
       <span data-edit class="contents">
        <Button variant="ghost" size="sm" disabled={busy} onclick={() => (editing === row.id ? close() : edit(row))}>
         {editing === row.id ? 'Close' : 'Edit'}
        </Button>
       </span>
       <span data-delete class="contents">
        <Button variant="danger" outlined size="sm" disabled={busy} onclick={() => ask(row.id)}>Delete</Button>
       </span>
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
 <div data-add class="mt-3">
  <Button variant="secondary" size="sm" disabled={busy} onclick={() => edit(null)}>Add</Button>
 </div>
{/if}
{#if error}<p class="mt-2 text-sm text-danger" role="alert"><ChatText text={error} plain /></p>{/if}
</div>
