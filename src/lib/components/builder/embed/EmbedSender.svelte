<script lang="ts" module>
 import { emptySendDraft, type SendDraft } from '../shared/send.js';
 import { emptyDraft, type EmbedDraft } from './embed.js';

 /** The one message being written under "Send a message". It is not a saved design. */
 export type Working = { draft: EmbedDraft; content: string; send: SendDraft };
 export const emptyWorking = (): Working => ({
  draft: emptyDraft(),
  content: '',
  send: emptySendDraft()
 });
</script>

<script lang="ts">
 /**
  * "Send a message": the embed form and preview around one working message, with message text
  * and the send panel. Nothing here is saved; the page keeps the message while the saved
  * designs are open. A send does not fill placeholders in, so no feature is chosen here.
  */
 import Button from '$lib/components/generic/Button.svelte';
 import clsx from 'clsx';
 import type { ComponentProps } from 'svelte';
 import { sendDesign, sendLimits, toTarget, type SendResult } from '../shared/send.js';
 import SendPanel from '../shared/SendPanel.svelte';
 import { loadDesign } from './api.js';
 import { fromEmbed, limitProblems, toEmbed } from './embed.js';
 import EmbedForm from './EmbedForm.svelte';
 import EmbedJson from './EmbedJson.svelte';
 import EmbedPreview from './EmbedPreview.svelte';

 let {
  guildId,
  channels,
  designs,
  message = $bindable()
 }: {
  guildId: string;
  channels: ComponentProps<typeof SendPanel>['channels'];
  /** The saved designs a message can start from. */
  designs: { id: string; label: string }[];
  message: Working;
 } = $props();

 const uid = $props.id();

 // ---- start from a saved design
 let from = $state('');
 let fetching = $state(false);
 let fromNote = $state('');

 const useDesign = async () => {
  if (!from || fetching) return;
  fetching = true;
  fromNote = '';
  const res = await loadDesign(guildId, from);
  fetching = false;
  if (res.state !== 'ok') fromNote = res.message ?? 'That design could not be loaded.';
  else if (!res.design.json) fromNote = 'That design is empty.';
  else message.draft = fromEmbed(res.design.json);
 };

 // ---- sending
 const direct = $derived(message.send.mode === 'webhook-url');
 const files = $derived(direct ? message.send.files : []);
 const problems = $derived(limitProblems(message.draft));
 const blocked = $derived(
  message.content.length > sendLimits.content
   ? `The message text has ${message.content.length} characters. The limit is ${sendLimits.content}.`
   : (problems[0] ??
      (message.content.trim() || files.length || Object.keys(toEmbed(message.draft)).length
       ? null
       : 'The message is empty.'))
 );
 // A webhook sends under its own name; without one the preview cannot know what Discord shows.
 const author = $derived(
  message.send.mode === 'webhook' || direct
   ? {
      name: message.send.username.trim() || (direct ? 'Webhook' : 'Ayako'),
      avatarUrl: message.send.avatarUrl
     }
   : null
 );

 let sending = $state(false);
 let result = $state<SendResult | null>(null);

 const send = async () => {
  const target = toTarget(message.send);
  if (sending || blocked || !target) return;
  sending = true;
  result = null;
  result = await sendDesign(guildId, 'embed-builder', {
   json: toEmbed(message.draft),
   ...(message.content.trim() && { content: message.content }),
   target,
   files: [...message.send.files]
  });
  sending = false;
 };
</script>

<div class="es-editor mt-8">
 <div class="es-split">
  <div class="es-side">
   <EmbedPreview draft={message.draft} content={message.content} {author} {files} />
   <EmbedJson bind:draft={message.draft} />
  </div>

  <div class="es-main">
   {#if designs.length}
    <div>
     <label for="{uid}-from" class="font-500 text-paper">Start from a saved design</label>
     <div class="mt-1.5 flex flex-wrap items-center gap-2">
      <div class="w-64 max-w-full">
       <select id="{uid}-from" class="input-base" bind:value={from}>
        <option value="">Choose a design</option>
        {#each designs as design (design.id)}
         <option value={design.id}>{design.label}</option>
        {/each}
       </select>
      </div>
      <Button
       variant="secondary"
       size="sm"
       loading={fetching}
       disabled={!from || fetching}
       onclick={useDesign}
      >
       Replace the embed with it
      </Button>
     </div>
     {#if fromNote}<p class="mt-1 text-sm text-danger" role="alert">{fromNote}</p>{/if}
    </div>
   {/if}

   <div>
    <div class="flex items-baseline justify-between gap-3">
     <label for="{uid}-content" class="font-500 text-paper">Message text</label>
     <span
      class={clsx(
       'font-mono text-[0.6875rem]',
       message.content.length > sendLimits.content ? 'text-danger' : 'text-paper-faint'
      )}
     >
      {message.content.length} / {sendLimits.content}
     </span>
    </div>
    <textarea id="{uid}-content" class="input-base mt-1.5 min-h-24" bind:value={message.content}
    ></textarea>
    <p class="mt-1 text-sm text-paper-dim">
     It stands above the embed and is left out of the copied JSON.
    </p>
   </div>

   <EmbedForm bind:draft={message.draft} group={null} />

   <SendPanel
    {channels}
    bind:draft={message.send}
    busy={sending}
    {blocked}
    {result}
    onsend={send}
   />
  </div>
 </div>
</div>

<style>
 .es-editor {
  container-type: inline-size;
 }
 .es-split,
 .es-main {
  display: grid;
  gap: 2rem;
  min-width: 0;
 }
 .es-side {
  display: grid;
  gap: 1rem;
  /* Room for the tape that sticks out above the preview. */
  padding-top: 0.75rem;
  min-width: 0;
 }
 /* Wide enough for two columns: the form on the left, the preview stays in view on the right. */
 @container (min-width: 50rem) {
  .es-split {
   grid-template-columns: minmax(0, 1fr) minmax(0, 24rem);
   align-items: start;
  }
  .es-side {
   order: 2;
   position: sticky;
   top: 1rem;
   max-height: calc(100vh - 2rem);
   overflow-y: auto;
  }
 }
</style>
