<script lang="ts">
 import { invalidateAll } from '$app/navigation';
 import { PUBLIC_FORWARD } from '$env/static/public';
 import PersonalEmptySprig from '$lib/components/design/PersonalEmptySprig.svelte';
 import PersonalRows from '$lib/components/design/PersonalRows.svelte';
 import Select from '$lib/components/generic/Select.svelte';
 import Switch from '$lib/components/generic/Switch.svelte';
 import { EVERYONE, type RPPatch } from '$lib/scripts/v3.js';
 import makeRequest from '$lib/scripts/util/makeRequest';
 import { tick } from 'svelte';
 import type { RUser } from '@ayako/utility';
 import type { PageData } from './$types';

 const { data }: { data: PageData } = $props();

 const rp = $derived(data.state);
 const names = $derived(rp.commands.map((c) => c.name));
 const everyone = $derived(
  new Set(rp.blocks.find((b) => b.target === EVERYONE)?.commands || [])
 );
 const people = $derived(rp.blocks.filter((b) => b.target !== EVERYONE));
 const userById = $derived(new Map(rp.users.map((u) => [u.id, u])));

 let busy = $state(false);
 let notice = $state('');
 let search = $state('');

 // makeRequest drops the error body; the Server's 4xx { message } is what the user needs to see.
 const save = async (patch: RPPatch) => {
  busy = true;
  notice = '';
  const res = await fetch(PUBLIC_FORWARD, {
   method: 'POST',
   headers: { 'Content-Type': 'application/json' },
   body: JSON.stringify({ method: 'PATCH', path: '/@me/rp', body: patch })
  }).catch(() => null);

  if (!res || res.status >= 500) notice = 'No answer in time. The page now shows what is stored.';
  else if (!res.ok) {
   const body = (await res.json().catch(() => null)) as { message?: string } | null;
   notice = body?.message || 'This change was not saved.';
  }
  await invalidateAll();
  busy = false;
  return !!res?.ok;
 };

 const setEveryone = (name: string, allowed: boolean) =>
  save({
   target: EVERYONE,
   commands: names.filter((n) => (n === name ? !allowed : everyone.has(n)))
  });

 const normalized = $derived(search.trim().toLowerCase());
 const shown = $derived(
  rp.commands.filter(
   (c) =>
    !normalized ||
    c.name.toLowerCase().includes(normalized) ||
    c.aliases.some((a) => a.toLowerCase().includes(normalized))
  )
 );

 // The person whose list is open for changing, with the unsaved choice.
 let editing = $state<{ target: string; all: boolean; picked: string[] } | null>(null);
 const startEdit = (target: string, commands: string[] | 'all') => {
  editing = {
   target,
   all: commands === 'all',
   // Stored names the bot no longer offers are dropped; the server refuses them.
   picked: commands === 'all' ? [] : commands.filter((n) => names.includes(n))
  };
 };
 const togglePick = (name: string) => {
  if (!editing) return;
  editing.picked = editing.picked.includes(name)
   ? editing.picked.filter((n) => n !== name)
   : [...editing.picked, name];
 };
 // Escape closes the editor and hands focus back to its Change button.
 const closeEdit = async (target: string) => {
  editing = null;
  await tick();
  document.getElementById(`change-${target}`)?.focus();
 };
 // Save waits for a choice that differs from what is stored.
 const unchanged = (stored: string[] | 'all') => {
  if (!editing) return true;
  if (stored === 'all' || editing.all) return stored === 'all' && editing.all;
  const kept = stored.filter((n) => names.includes(n));
  return kept.length === editing.picked.length && kept.every((n) => editing?.picked.includes(n));
 };
 const saveEdit = async () => {
  if (!editing) return;
  const { target, all, picked } = editing;
  const ok = await save({ target, commands: all ? 'all' : names.filter((n) => picked.includes(n)) });
  if (ok) editing = null;
 };

 let options = $state<RUser[]>([]);
 let picked = $state<RUser[]>([]);
 // The text searched for last: a slow answer to an earlier one is dropped.
 let latest = '';
 const findUsers = async (typed: string) => {
  const value = typed.trim();
  latest = value;
  if (/^\d{17,20}$/.test(value)) {
   options = [
    {
     id: value,
     username: value,
     global_name: 'Add by ID',
     discriminator: '0',
     avatar_url: null,
     banner_url: null
    } as RUser
   ];
   return;
  }
  if (!value) {
   options = [];
   return;
  }
  const found = await makeRequest(
   { path: '/users/search', method: 'GET' },
   { query: `query=${encodeURIComponent(value)}` },
   fetch
  );
  if (latest === value) options = found || [];
 };
 // A newly blocked person starts with every command blocked, as /rp block does in Discord.
 const blockUser = (user: RUser | undefined) => {
  picked = [];
  options = [];
  if (user) save({ target: user.id, commands: 'all' });
 };

 const label = (id: string) => {
  const u = userById.get(id);
  return u ? (u.globalName ?? u.username) : id;
 };
</script>

<svelte:head>
 <title>RP Commands · Ayako Dashboard</title>
</svelte:head>

<div class="px-5 sm:px-8 lg:pl-6 lg:pr-14 pt-8 pb-16">
 <div class="max-w-4xl 2xl:max-w-6xl space-y-10">
  <header>
   <p class="section-label">Personal · RP Commands</p>
   <h1 class="mt-2 font-display text-[2.25rem] font-600 leading-tight tracking-[-0.015em] text-paper">RP command blocks</h1>
   <p class="font-display italic text-lg text-paper-dim mt-2 max-w-prose">
    A blocked command can be used neither on you nor by you on the other person.
   </p>
  </header>

  {#if notice}
   <p class="panel p-3 text-sm text-warning" role="alert">{notice}</p>
  {/if}

  <section class="space-y-3">
   <div class="flex flex-wrap items-baseline justify-between gap-2">
    <h2 class="text-lg font-600 text-paper">Blocked people</h2>
    <p class="text-xs text-paper-faint">{people.length} blocked</p>
   </div>

   <Select
    maxOpts={1}
    minOpts={0}
    required={false}
    searchable={true}
    type="User"
    label="Block someone"
    hint="Type the start of a username, or paste a user ID"
    ontyping={findUsers}
    onupdate={(value) => blockUser(value[0])}
    options={options.filter((o) => !people.some((p) => p.target === o.id))}
    bind:selectedOptions={picked}
   />

   {#if people.length}
    <PersonalRows class="panel divide-y divide-line">
     {#each people as block (block.target)}
      {@const user = userById.get(block.target)}
      <div class="p-4">
       <div class="flex flex-wrap items-center justify-between gap-3">
        <div class="flex min-w-0 items-center gap-3">
         {#if user?.avatarUrl}
          <img
           src={user.avatarUrl}
           alt=""
           width="32"
           height="32"
           class="h-8 w-8 shrink-0 rounded-full object-cover"
          />
         {:else}
          <div
           class="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-plate-3 text-xs text-paper-dim"
          >
           {label(block.target).slice(0, 2).toUpperCase()}
          </div>
         {/if}
         <div class="min-w-0">
          <p class="truncate text-sm font-500 text-paper">{label(block.target)}</p>
          <p class="truncate text-xs text-paper-faint">
           {block.commands === 'all'
            ? 'All commands'
            : `${block.commands.join(', ')} (${block.commands.length} of ${names.length})`}
          </p>
         </div>
        </div>
        <div class="flex shrink-0 gap-2">
         <button
          id="change-{block.target}"
          type="button"
          class="btn-ghost px-2.5 py-1 text-xs"
          disabled={busy}
          onclick={() =>
           editing?.target === block.target
            ? (editing = null)
            : startEdit(block.target, block.commands)}
         >
          {editing?.target === block.target ? 'Close' : 'Change'}
         </button>
         <button
          type="button"
          class="btn-danger-quiet px-2.5 py-1 text-xs"
          disabled={busy}
          onclick={() => save({ target: block.target, commands: null })}
         >
          Unblock
         </button>
        </div>
       </div>

       {#if editing?.target === block.target}
        <div
         class="mt-3 space-y-3 border-t border-line pt-3"
         role="presentation"
         onkeydown={(e) => {
          if (e.key !== 'Escape') return;
          e.preventDefault();
          closeEdit(block.target);
         }}
        >
         <div class="w-fit">
          <Switch name="all-{block.target}" title="All commands" size="sm" bind:checked={editing.all} />
         </div>
         {#if !editing.all}
          <div class="flex flex-wrap gap-1.5" role="group" aria-label="Commands">
           {#each names as name (name)}
            <button
             type="button"
             aria-pressed={editing.picked.includes(name)}
             class="inline-flex items-center gap-1 rounded-[0.35rem_1rem_0.35rem_1rem] border border-line px-2.5 py-1 text-sm text-paper-dim transition-colors duration-200 hover:bg-plate-3 hover:text-paper aria-[pressed=true]:bg-plate-3 aria-[pressed=true]:text-paper aria-[pressed=true]:border-line-strong focus-ring"
             onclick={() => togglePick(name)}
            >
             <!-- The tick keeps its slot when hidden, so toggling a chip never moves the next ones. -->
             <span class={['i-tabler-check text-xs text-accent', !editing.picked.includes(name) && 'invisible']} aria-hidden="true"></span>
             {name}
            </button>
           {/each}
          </div>
         {/if}
         <button
          type="button"
          class="btn-primary px-3 py-1.5 text-sm"
          disabled={busy || (!editing.all && !editing.picked.length) || unchanged(block.commands)}
          onclick={saveEdit}
         >
          Save
         </button>
        </div>
       {/if}
      </div>
     {/each}
    </PersonalRows>
   {:else}
    <p class="relative w-fit text-sm text-paper-faint">You have not blocked anyone.<PersonalEmptySprig /></p>
   {/if}
  </section>

  <section class="space-y-3">
   <div class="flex flex-wrap items-baseline justify-between gap-2">
    <h2 class="text-lg font-600 text-paper">Allowed for everyone</h2>
    <p class="text-xs text-paper-faint">{names.filter((n) => !everyone.has(n)).length} of {names.length} allowed</p>
   </div>

   <div class="relative">
    <input
     type="text"
     class="input-base pl-9 text-sm"
     placeholder="Search by command or alias"
     bind:value={search}
    />
    <span
     class="i-tabler-search pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-paper-faint"
     aria-hidden="true"
    ></span>
   </div>

   {#if shown.length}
    <div class="panel grid gap-x-8 px-4 py-2 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
     {#each shown as command (command.name)}
      <div class="flex min-w-0 items-center justify-between gap-3 py-1.5">
       <!-- The row's text labels the switch, so tapping the name toggles it too. -->
       <label for={command.name} class="min-w-0 cursor-pointer break-words text-sm">
        <span class="font-600 text-paper">{command.name}</span>
        {#if command.aliases.length}
         <span class="ml-1.5 font-mono text-xs text-paper-faint">{command.aliases.join(', ')}</span>
        {/if}
       </label>
       <Switch
        name={command.name}
        label="Allow {command.name}"
        size="sm"
        checked={!everyone.has(command.name)}
        disabled={busy}
        onchange={(allowed) => setEveryone(command.name, allowed)}
       />
      </div>
     {/each}
    </div>
   {:else}
    <p class="text-sm text-paper-faint">No commands match your search.</p>
   {/if}
  </section>
 </div>
</div>
