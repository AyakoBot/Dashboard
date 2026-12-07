<script lang="ts">
 /**
  * A secret settings field: its value can be entered or removed, never read. A bot-token field
  * also offers the bots already stored for this server; Service copies such a token by the
  * bot's id, so it never reaches the browser.
  */
 import type { BotIdentity, GuildBot, SecretWrite } from '$lib/scripts/v3.js';

 const {
  id,
  botToken,
  set,
  bot,
  bots,
  saving,
  note = '',
  onsecret
 }: {
  id: string;
  /** A bot token, as opposed to another kind of secret. */
  botToken: boolean;
  set: boolean;
  /** The bot the stored token belongs to. */
  bot: BotIdentity | null;
  bots: GuildBot[];
  saving: boolean;
  note?: string;
  onsecret: (body: SecretWrite) => void;
 } = $props();

 let draft = $state('');
 let removing = $state(false);
 const others = $derived(botToken ? bots.filter((b) => b.id !== bot?.id) : []);

 const submit = (event: SubmitEvent) => {
  event.preventDefault();
  const value = draft.trim();
  if (!value) return;
  // The value leaves the page's memory as soon as it is sent.
  draft = '';
  onsecret({ value });
 };
</script>

<div class="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm text-paper-dim">
 {#if bot}
  <span class="inline-flex min-w-0 items-center gap-2">
   {#if bot.avatarUrl}
    <img src={bot.avatarUrl} alt="" width="20" height="20" class="h-5 w-5 shrink-0 rounded-full object-cover" />
   {/if}
   <span class="truncate">Set: <span class="text-paper">{bot.name ?? bot.id}</span></span>
  </span>
 {:else}
  <span>{set ? 'Set.' : 'Not set.'}</span>
 {/if}
 {#if set}
  {#if removing}
   <button type="button" class="btn-ghost px-2.5 py-1 text-xs" disabled={saving} onclick={() => (removing = false)}>
    Keep
   </button>
   <button
    type="button"
    class="btn-danger-quiet px-2.5 py-1 text-xs"
    disabled={saving}
    onclick={() => {
     removing = false;
     onsecret({ value: null });
    }}
   >
    Remove it
   </button>
  {:else}
   <button type="button" class="btn-danger-quiet px-2.5 py-1 text-xs" disabled={saving} onclick={() => (removing = true)}>
    Remove
   </button>
  {/if}
 {/if}
</div>

<form class="mt-2 flex flex-wrap gap-2" onsubmit={submit}>
 <input
  {id}
  type="password"
  autocomplete="off"
  spellcheck="false"
  maxlength="200"
  placeholder={botToken ? (set ? 'New token' : 'Token') : set ? 'New value' : 'Value'}
  class="input-base min-w-0 flex-1 basis-56 font-mono"
  disabled={saving}
  bind:value={draft}
 />
 <button type="submit" class="btn-secondary shrink-0 px-3.5 py-1.5 text-sm" disabled={saving || !draft.trim()}>
  Save
 </button>
</form>

{#if others.length}
 <div class="mt-3">
  <p class="section-label">Bots on this server</p>
  <div class="mt-1.5 flex flex-wrap gap-1.5">
   {#each others as b (b.id)}
    <button
     type="button"
     class="inline-flex items-center gap-1.5 rounded-[0.35rem_1rem_0.35rem_1rem] border border-line px-2.5 py-1 text-sm text-paper-dim transition-colors duration-200 hover:bg-plate-3 hover:text-paper focus-ring"
     disabled={saving}
     onclick={() => onsecret({ fromBot: b.id })}
    >
     {#if b.avatarUrl}
      <img src={b.avatarUrl} alt="" width="16" height="16" class="h-4 w-4 rounded-full object-cover" />
     {/if}
     Use {b.name ?? b.id}
    </button>
   {/each}
  </div>
 </div>
{/if}

{#if note}
 <p class="mt-2 text-sm text-paper-dim">{note}</p>
{/if}
