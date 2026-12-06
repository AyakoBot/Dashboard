<script lang="ts">
 /**
  * A message that is built to be sent: the shared workbench with the send panel. It is one
  * working message and no saved entry, so nothing here is written to the settings. A saved
  * design can be the starting point.
  *
  * A Components V2 message carries components only. Discord refuses text and embeds beside them,
  * so there is no message text here. The target, the webhook profile and the files live in the
  * send draft; of the files only the `attachment://name` references are part of the message.
  *
  * Files go out only through the admin's own webhook, which is called straight from the browser.
  * Only there can a File component be added. Nothing fills placeholders in on that way, and
  * nobody turns an image placeholder into a picture, so the checks treat it as a raw send.
  */
 import Button from '$lib/components/generic/Button.svelte';
 import { onDestroy, untrack, type ComponentProps } from 'svelte';
 import { isPlaceholder } from '../shared/placeholders.js';
 import {
  emptySendDraft,
  sendDesign,
  toTarget,
  type SendDraft,
  type SendResult
 } from '../shared/send.js';
 import SendPanel from '../shared/SendPanel.svelte';
 import { loadDesign, setting } from './api.js';
 import {
  canon,
  fileRefs,
  getNode,
  isInteractive,
  issues,
  sendBlock,
  shapeError,
  type Binding,
  type Tree
 } from './tree.js';
 import Workbench from './Workbench.svelte';

 const {
  guildId,
  designs,
  bindings,
  channels,
  ondirty
 }: {
  guildId: string;
  /** The saved designs a message can start from. */
  designs: { id: string; label: string }[];
  /** The actions a button can call; null while the API does not list them. */
  bindings: Binding[] | null;
  /** The server's channels, for the send target. */
  channels: ComponentProps<typeof SendPanel>['channels'];
  /** True while the message holds work that was neither sent nor taken from a saved design. */
  ondirty: (dirty: boolean) => void;
 } = $props();

 const uid = $props.id();
 let tree = $state<Tree>([]);
 // The send draft holds a webhook link, which is a credential. It stays in this component's
 // memory: never stored, logged or put into a message or the address bar.
 let draft = $state<SendDraft>(emptySendDraft());
 let sending = $state(false);
 let result = $state<SendResult | null>(null);

 /** The pasted webhook link is the one target that takes files and gets the message as typed. */
 const direct = $derived(draft.mode === 'webhook-url');
 const problems = $derived(
  issues(tree, {
   isPlaceholder,
   bindings,
   ...(direct
    ? { files: draft.files.map((file) => file.name), raw: true }
    : { noFiles: 'Files go out only through your own webhook.' })
  })
 );
 const blocked = $derived(sendBlock(tree, problems));
 // With Components V2 Discord shows a file only where a component refers to it.
 const unshown = $derived.by(() => {
  if (!direct) return [];
  const shown = fileRefs(tree);
  return [...new Set(draft.files.map((file) => file.name))].filter((name) => !shown.includes(name));
 });

 // The profile only counts for the two webhook targets. A pasted webhook has a name of its own.
 const author = $derived(
  (draft.mode === 'webhook' || direct) && (draft.username.trim() || draft.avatarUrl.trim())
   ? {
      name: draft.username.trim() || (direct ? 'Webhook' : 'Ayako'),
      avatarUrl: draft.avatarUrl.trim()
     }
   : null
 );

 // What was last sent or taken from a saved design. Anything else is work that leaving would lose.
 let clean = $state(canon([]));
 const dirty = $derived(tree.length > 0 && canon(tree) !== clean);
 $effect(() => {
  const now = dirty;
  untrack(() => ondirty(now));
 });

 let alive = true;
 onDestroy(() => (alive = false));

 /** The component open in the editor. A refusal that names one opens it. */
 let open = $state<string | null>(null);

 const send = async () => {
  const target = toTarget(draft);
  if (sending || blocked || !target) return;
  const json = $state.snapshot(tree) as Tree;
  sending = true;
  result = null;
  const res = await sendDesign(guildId, setting, { json, target, files: direct ? draft.files : [] });
  if (!alive) return;
  result = res;
  if (res.kind === 'ok') clean = canon(json);
  else if (res.kind === 'refused' && res.path && getNode(tree, res.path)) open = res.path;
  sending = false;
 };

 // ---- starting from a saved design
 let startId = $state('');
 let starting = $state(false);
 let startNote = $state('');

 const start = async () => {
  if (!startId || starting) return;
  if (dirty && !confirm('Replace the message you are working on with the saved design?')) return;
  starting = true;
  startNote = '';
  const res = await loadDesign(guildId, startId);
  if (!alive) return;
  starting = false;
  if (res.state !== 'ok') {
   startNote = `That design could not be loaded. ${res.message ?? ''}`;
   return;
  }
  const json = res.design.json ?? [];
  const broken = shapeError(json);
  if (broken) {
   startNote = `The builder cannot edit what is stored. ${broken}`;
   return;
  }
  if (!json.length) {
   startNote = 'That design has no components yet.';
   return;
  }
  tree = json as Tree;
  clean = canon(json);
 };
</script>

<div class="mt-8">
 {#if designs.length}
  <div class="flex flex-wrap items-end gap-3 max-w-xl">
   <div class="min-w-56 flex-1">
    <label for="{uid}-start" class="font-500 text-paper">Start from a saved design</label>
    <select id="{uid}-start" class="input-base mt-1.5" bind:value={startId}>
     <option value="">Choose a design</option>
     {#each designs as design (design.id)}
      <option value={design.id}>{design.label}</option>
     {/each}
    </select>
   </div>
   <Button variant="secondary" size="sm" loading={starting} disabled={!startId || starting} onclick={start}>
    Load it
   </Button>
  </div>
  {#if startNote}<p class="mt-2 text-sm text-danger" role="alert">{startNote}</p>{/if}
 {/if}

 <div class="mt-8">
  <Workbench bind:tree bind:open {problems} {bindings} files={direct ? draft.files : null} {author} keepFiles>
   {#snippet under()}
    <div class="mt-8">
     <SendPanel {channels} bind:draft busy={sending} {blocked} {result} onsend={send} />
     {#if unshown.length}
      <p class="mt-2 text-sm text-warning max-w-prose">
       No component shows {unshown.join(', ')}. In a message made of components Discord shows a file only where a
       component refers to it. Add a File component for it, or choose it as an image.
      </p>
     {/if}
     {#if direct && isInteractive(tree)}
      <p class="mt-2 text-sm text-warning max-w-prose">
       Discord refuses select menus and buttons with a custom ID from a webhook that no app owns, which is every
       webhook made by hand. A webhook that an app created may send them. Link buttons go through either way.
      </p>
     {/if}
    </div>
   {/snippet}
  </Workbench>
 </div>
</div>
