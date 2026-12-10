<script lang="ts">
 /**
  * Where a message built here goes, and the button that sends it: a channel as Ayako, a channel
  * through Ayako's webhook, the admin's own webhook (the one target that takes files), or over
  * an existing message. The panel only edits the send draft; the parent sends (shared/send.ts).
  */
 import Button from '$lib/components/generic/Button.svelte';
 import Select from '$lib/components/generic/Select.svelte';
 import Switch from '$lib/components/generic/Switch.svelte';
 import type { RChannel } from '@ayako/utility';
 import clsx from 'clsx';
 import {
  fileSize,
  sendableChannels,
  sendLimits,
  sendProblems,
  toTarget,
  type SendDraft,
  type SendResult,
  type SendTarget
 } from './send.js';

 let {
  channels,
  draft = $bindable(),
  busy,
  blocked,
  result,
  onsend
 }: {
  channels: RChannel[];
  draft: SendDraft;
  busy: boolean;
  /** The parent's reason why nothing can be sent right now. */
  blocked: string | null;
  result: SendResult | null;
  onsend: () => void;
 } = $props();

 const uid = $props.id();

 const targets: { kind: SendTarget['kind']; label: string; hint: string; missing: string }[] = [
  { kind: 'channel', label: 'A channel, as Ayako', hint: '', missing: 'Choose a channel.' },
  {
   kind: 'webhook',
   label: "A channel, through Ayako's webhook",
   hint: 'With a name and picture of your choice.',
   missing: 'Choose a channel.'
  },
  {
   kind: 'webhook-url',
   label: 'Your own webhook',
   hint: 'With a name and picture of your choice, and files.',
   missing: 'Paste the webhook link.'
  },
  {
   kind: 'edit',
   label: 'Replace an existing message',
   hint: 'One that Ayako sent in this server.',
   missing: 'Paste the link of the message.'
  }
 ];

 const options = $derived(sendableChannels(channels, draft.mode));
 const profile = $derived(draft.mode === 'webhook' || draft.mode === 'webhook-url');
 const problems = $derived(sendProblems(draft));
 const ready = $derived(toTarget(draft) !== null);
 const missing = $derived(ready ? '' : (targets.find((t) => t.kind === draft.mode)?.missing ?? ''));

 const choose = (kind: SendTarget['kind']) => {
  draft.mode = kind;
  // A thread can be written to as Ayako but has no webhook.
  if (!sendableChannels(channels, kind).some((c) => c.id === draft.channelId)) draft.channelId = '';
 };

 let picker = $state<HTMLInputElement | null>(null);
 const addFiles = (input: HTMLInputElement) => {
  draft.files.push(...Array.from(input.files ?? []));
  // The same file can be chosen again after it was removed.
  input.value = '';
 };

 // A link is only built for a channel of this server; a webhook of your own may sit elsewhere.
 const sentLink = $derived.by(() => {
  if (result?.kind !== 'ok' || !result.messageId) return null;
  const { channelId, messageId } = result;
  const channel = channels.find((c) => c.id === channelId);
  return channel
   ? `https://discord.com/channels/${channel.guild_id}/${channelId}/${messageId}`
   : null;
 });
</script>

<section class="panel p-4" aria-labelledby="{uid}-title">
 <h3 id="{uid}-title" class="section-label">Send</h3>

 <fieldset class="mt-3">
  <legend class="font-500 text-paper">Where it goes</legend>
  {#each targets as target (target.kind)}
   <label class="mt-2 flex items-start gap-2.5 cursor-pointer">
    <input
     type="radio"
     class="mt-1 accent-accent"
     name="{uid}-target"
     value={target.kind}
     checked={draft.mode === target.kind}
     onchange={() => choose(target.kind)}
    />
    <span class="min-w-0">
     <span class="text-paper">{target.label}</span>
     {#if target.hint}<span class="block text-sm text-paper-dim">{target.hint}</span>{/if}
    </span>
   </label>
  {/each}
 </fieldset>

 <div class="mt-4 grid gap-3.5">
  {#if draft.mode === 'channel' || draft.mode === 'webhook'}
   <div>
    <label for="{uid}-channel" class="font-500 text-paper">Channel</label>
    <div class="mt-1.5">
     {#key draft.mode}
      <Select
       type="Channel"
       id="{uid}-channel"
       label="Channel"
       {options}
       selectedOptions={options.filter((c) => c.id === draft.channelId)}
       maxOpts={1}
       minOpts={0}
       required={false}
       searchable
       onupdate={(picked) => (draft.channelId = picked[0]?.id ?? '')}
      />
     {/key}
    </div>
   </div>
  {:else if draft.mode === 'webhook-url'}
   <div>
    <label for="{uid}-url" class="font-500 text-paper">Webhook link</label>
    <input
     id="{uid}-url"
     class="input-base mt-1.5 font-mono text-sm"
     autocomplete="off"
     spellcheck="false"
     bind:value={draft.url}
    />
    <p class="mt-1 text-sm text-paper-dim">
     Discord shows it under Edit Channel, Integrations, Webhooks, Copy Webhook URL.
    </p>
   </div>
  {:else}
   <div>
    <label for="{uid}-link" class="font-500 text-paper">Message link</label>
    <input
     id="{uid}-link"
     class="input-base mt-1.5 font-mono text-sm"
     autocomplete="off"
     spellcheck="false"
     bind:value={draft.messageLink}
    />
   </div>
  {/if}

  {#if profile}
   <div>
    <div class="flex items-baseline justify-between gap-3">
     <label for="{uid}-name" class="font-500 text-paper">Name</label>
     <span
      class={clsx(
       'font-mono text-[0.6875rem]',
       draft.username.trim().length > sendLimits.username ? 'text-danger' : 'text-paper-faint'
      )}
     >
      {draft.username.trim().length} / {sendLimits.username}
     </span>
    </div>
    <input
     id="{uid}-name"
     class="input-base mt-1.5"
     autocomplete="off"
     bind:value={draft.username}
    />
   </div>
   <div>
    <label for="{uid}-avatar" class="font-500 text-paper">Picture link</label>
    <input
     id="{uid}-avatar"
     class="input-base mt-1.5"
     autocomplete="off"
     spellcheck="false"
     bind:value={draft.avatarUrl}
    />
   </div>
  {/if}

  {#if draft.mode === 'webhook-url'}
   <div>
    <div class="flex items-baseline justify-between gap-3">
     <span class="font-500 text-paper">Files</span>
     <span
      class={clsx(
       'font-mono text-[0.6875rem]',
       draft.files.length > sendLimits.files ? 'text-danger' : 'text-paper-faint'
      )}
     >
      {draft.files.length} / {sendLimits.files}
     </span>
    </div>
    {#if draft.files.length}
     <ul class="mt-1.5 grid gap-1">
      {#each draft.files as file, i (i)}
       <li class="flex items-center gap-2 text-sm">
        <span class="min-w-0 truncate text-paper">{file.name}</span>
        <span class="ml-auto shrink-0 font-mono text-[0.6875rem] text-paper-faint"
         >{fileSize(file.size)}</span
        >
        <button
         type="button"
         class="btn-ghost h-8 w-8 shrink-0"
         aria-label="Remove {file.name}"
         onclick={() => draft.files.splice(i, 1)}
        >
         <span class="i-tabler-trash" aria-hidden="true"></span>
        </button>
       </li>
      {/each}
     </ul>
    {/if}
    <input
     bind:this={picker}
     type="file"
     multiple
     class="sr-only"
     tabindex="-1"
     aria-hidden="true"
     onchange={(e) => addFiles(e.currentTarget)}
    />
    <div class="mt-1.5">
     <Button variant="secondary" size="sm" onclick={() => picker?.click()}>Add files</Button>
    </div>
    <p class="mt-1 text-sm text-paper-dim">
     Up to {sendLimits.files} files of {fileSize(sendLimits.fileBytes)} each, {fileSize(
      sendLimits.totalBytes
     )} together.
    </p>
   </div>
   <Switch
    name="{uid}-ping"
    title="Let mentions ping"
    description="Off, mentions show up without notifying anyone."
    size="sm"
    bind:checked={draft.ping}
   />
  {/if}
 </div>

 <div class="mt-4" aria-live="polite">
  {#each problems as problem (problem)}
   <p class="mb-1.5 text-sm text-danger">{problem}</p>
  {/each}
  {#if draft.files.length && draft.mode !== 'webhook-url'}
   <div class="mb-1.5">
    <Button variant="ghost" size="sm" onclick={() => (draft.files = [])}>Remove the files</Button>
   </div>
  {/if}
  {#if blocked}<p class="mb-1.5 text-sm text-warning">{blocked}</p>{/if}

  {#if result?.kind === 'ok'}
   <p class="sp-sent mb-1.5 text-sm text-success">
    Done.
    {#if sentLink}
     <!-- inline-flex lets the touch minimum height apply, so a low tap misses Send. -->
     <a class="link-quiet inline-flex items-center" href={sentLink} target="_blank" rel="noreferrer"
      >Open the message in Discord</a
     >
    {/if}
   </p>
  {:else if result?.kind === 'refused'}
   <p class="mb-1.5 text-sm text-danger">{result.message}</p>
  {:else if result?.kind === 'unsure'}
   <p class="mb-1.5 text-sm text-danger">
    No answer in time. The message may have arrived, so look in the channel before sending again.
   </p>
  {:else if result?.kind === 'unavailable'}
   <p class="mb-1.5 text-sm text-danger">
    {result.message ?? 'Sending from the dashboard is not available yet.'}
   </p>
  {/if}
 </div>

 <div class="flex flex-wrap items-center gap-x-3 gap-y-2">
  <Button
   size="sm"
   loading={busy}
   disabled={!busy && (blocked !== null || !ready || problems.length > 0)}
   onclick={onsend}
  >
   {draft.mode === 'edit' ? 'Replace the message' : 'Send'}
  </Button>
  {#if missing && !problems.length}<span class="text-sm text-paper-dim">{missing}</span>{/if}
 </div>
 <p class="mt-2 text-sm text-paper-dim max-w-prose">
  Sending from here does not fill in placeholders, so {'{{user}}'} arrives as typed.
 </p>
</section>

<style>
 @media (pointer: coarse) {
  .sp-sent {
   margin-bottom: 1rem;
  }
 }
</style>
