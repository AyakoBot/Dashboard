<script lang="ts">
 /**
  * One v3 settings field, edited by kind. Each change saves on its own through the settings
  * bridge (validate, transform, persist, onChange in Service). Simple kinds are edited inline;
  * members, emojis and messages use the editors in ./editors. Secret fields never reach the
  * browser and point to /settings in Discord, as do kinds without a web editor, which show
  * their current value read-only.
  */
 import EmojiInput from './editors/EmojiInput.svelte';
 import MemberPicker from './editors/MemberPicker.svelte';
 import MessageInput from './editors/MessageInput.svelte';
 import SecretInput from './editors/SecretInput.svelte';
 import ChatText from '$lib/components/chat/ChatText.svelte';
 import Select from '$lib/components/generic/Select.svelte';
 import Switch from '$lib/components/generic/Switch.svelte';
 import type { GETGuildPlugin } from '$lib/scripts/index.js';
 import type { BotIdentity, GuildBot, SecretWrite } from '$lib/scripts/v3.js';
 import type { RChannel, RRole } from '@ayako/utility';

 type Field = GETGuildPlugin['groups'][number]['fields'][number];

 const {
  field,
  value,
  roles,
  channels,
  saving = false,
  saved = false,
  error = '',
  bot = null,
  bots = null,
  note = '',
  idPrefix = 'f',
  onsave,
  onsecret
 }: {
  field: Field;
  value: unknown;
  roles: RRole[];
  channels: RChannel[];
  saving?: boolean;
  /** True for a moment after this field's save succeeded. */
  saved?: boolean;
  error?: string;
  /** The bot a stored token belongs to. */
  bot?: BotIdentity | null;
  /** The server's stored bots; null while the API cannot take secrets, which keeps the field read-only. */
  bots?: GuildBot[] | null;
  note?: string;
  /** Keeps element ids apart where a second set of fields sits on the same page. */
  idPrefix?: string;
  onsave: (value: unknown) => void;
  onsecret?: (body: SecretWrite) => void;
 } = $props();

 const id = $derived(`${idPrefix}-${field.column}`);
 const plural = ['channels', 'roles', 'users', 'strings', 'emotes', 'mentions', 'commands'];
 const many = $derived(field.arity === 'multi' || plural.includes(field.editor));

 const kind = $derived.by(() => {
  if (field.secret) return 'secret';
  if (field.options?.length) return 'options';
  switch (field.editor) {
   case 'boolean':
    return 'boolean';
   case 'string':
    return 'string';
   case 'number':
    return 'number';
   case 'duration':
    return 'duration';
   case 'channel':
   case 'channels':
   case 'category':
   case 'voice':
    return 'channel';
   case 'role':
   case 'roles':
    return 'role';
   case 'strings':
    return 'strings';
   case 'user':
   case 'users':
    return 'member';
   case 'emote':
    return 'emote';
   case 'message':
    return 'message';
   default:
    return 'readonly';
  }
 });

 const ids = $derived(
  (Array.isArray(value) ? value : value === null || value === undefined || value === '' ? [] : [value]).map(String)
 );

 // ---- duration: stored in seconds (or milliseconds when field.ms), typed as "1d 2h 30m"
 const units = [
  ['w', 604800],
  ['d', 86400],
  ['h', 3600],
  ['m', 60],
  ['s', 1]
 ] as const;
 const formatDuration = (seconds: number) => {
  let rest = Math.round(seconds);
  const out: string[] = [];
  for (const [unit, size] of units) {
   const n = Math.floor(rest / size);
   if (n) out.push(`${n}${unit}`);
   rest -= n * size;
  }
  return out.join(' ');
 };
 const parseDuration = (text: string): number | null => {
  const t = text.trim();
  if (!t) return null;
  if (/^\d+$/.test(t)) return Number(t);
  let total = 0;
  let matched = false;
  for (const m of t.matchAll(/(\d+(?:\.\d+)?)\s*([wdhms])/gi)) {
   matched = true;
   total += Number(m[1]) * units.find(([u]) => u === m[2].toLowerCase())![1];
  }
  return matched ? Math.round(total) : NaN;
 };

 const initialText = $derived.by(() => {
  if (kind === 'duration') {
   const n = Number(value);
   return value === null || value === undefined || Number.isNaN(n) ? '' : formatDuration(field.ms ? n / 1000 : n);
  }
  if (kind === 'strings') return Array.isArray(value) ? value.join('\n') : '';
  return value === null || value === undefined ? '' : String(value);
 });
 // Writable derived: follows the saved value, holds the admin's draft in between.
 let draft = $derived(initialText);
 let localError = $state('');

 // Set by a change event, which fires before the blur that ends the same edit.
 let changed = false;
 const commitText = () => {
  changed = true;
  localError = '';
  if (draft === initialText) return;
  if (kind === 'number') {
   if (draft.trim() === '') return onsave(null);
   const n = Number(draft);
   if (Number.isNaN(n)) return (localError = 'Enter a number.');
   return onsave(n);
  }
  if (kind === 'duration') {
   const seconds = parseDuration(draft);
   if (seconds !== null && Number.isNaN(seconds)) return (localError = 'Use a duration like 90s, 15m or 1d 2h.');
   return onsave(seconds === null ? null : field.ms ? seconds * 1000 : seconds);
  }
  if (kind === 'strings') {
   return onsave(draft.split('\n').map((l) => l.trim()).filter(Boolean));
  }
  onsave(draft === '' ? null : draft);
 };
 // A refused value left as it was is sent again when the field is left again, for example once the
 // connection is back. Only the typed fields: their draft survives a refusal.
 const retry = () => {
  if (!changed && error && ['string', 'number', 'duration', 'strings'].includes(kind)) commitText();
  changed = false;
 };

 const channelOptions = $derived.by(() => {
  const types =
   field.channelTypes ?? (field.editor === 'category' ? [4] : field.editor === 'voice' ? [2, 13] : null);
  return types ? channels.filter((c) => types.includes(c.type)) : channels;
 });

 const encoded = $derived((field.options ?? []).map((o) => `${o.value}|||${o.label}`));
 const decode = (opts: string[]) => opts.map((o) => o.split('|||')[0]);

 const pick = (picked: string[]) => {
  if (picked.join() === ids.join()) return;
  onsave(many ? picked : (picked[0] ?? null));
 };

 // A failed save under the last field would sit out of sight below the pane's edge.
 const reveal = (el: HTMLElement) => el.scrollIntoView({ block: 'nearest' });

 const display = (v: unknown): string => {
  if (v === null || v === undefined || v === '') return 'Not set';
  if (typeof v === 'boolean') return v ? 'On' : 'Off';
  if (Array.isArray(v)) return v.length ? v.map((x) => (typeof x === 'object' ? JSON.stringify(x) : String(x))).join(', ') : 'Not set';
  if (typeof v === 'object') return JSON.stringify(v);
  return String(v);
 };
</script>

<div class="field py-3.5 border-t border-line">
 <div class="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
  <label for={id} class="font-500 text-paper">{field.label}</label>
  {#if saving || saved}
   <!-- One live region for both words, so "Saved" is announced when it replaces "Saving". -->
   <span class="font-mono text-[0.6875rem] text-paper-faint" aria-live="polite">
    {#if saving}
     Saving
    {:else}
     <span class="saved">
      <!-- A leaf of the Flourish. It hangs in the row's gap and takes no room of its own. -->
      <svg class="saved-leaf text-success" viewBox="51 -1 15 16" fill="none" aria-hidden="true">
       <path
        d="M64 13 C 58 9 54 5 53 1 C 59 3 63 8 64 13 Z"
        pathLength="1"
        stroke="currentColor"
        stroke-width="1.4"
        stroke-linejoin="round"
       />
      </svg>Saved</span
     >
    {/if}
   </span>
  {/if}
 </div>
 {#if field.description}
  <!-- A switch's description is its label too, so tapping it toggles the switch. -->
  <svelte:element this={kind === 'boolean' ? 'label' : 'p'} for={kind === 'boolean' ? id : undefined} class="block mt-0.5 text-sm text-paper-dim max-w-prose whitespace-pre-line"><ChatText text={field.description} plain /></svelte:element>
 {/if}

 <div class="mt-2 max-w-lg" onfocusout={retry}>
  {#if kind === 'boolean'}
   <Switch name={id} label={field.label} checked={value === true} onchange={(checked) => onsave(checked)} />
  {:else if kind === 'string'}
   {#if field.multiline}
    <textarea {id} class="input-base min-h-24" value={draft} oninput={(e) => (draft = e.currentTarget.value)} onchange={commitText}></textarea>
   {:else}
    <input {id} class="input-base" value={draft} oninput={(e) => (draft = e.currentTarget.value)} onchange={commitText} />
   {/if}
  {:else if kind === 'number'}
   <input {id} type="number" class="input-base" value={draft} oninput={(e) => (draft = e.currentTarget.value)} onchange={commitText} />
  {:else if kind === 'duration'}
   <input {id} class="input-base font-mono" placeholder="e.g. 15m or 1d 2h" value={draft} oninput={(e) => (draft = e.currentTarget.value)} onchange={commitText} />
  {:else if kind === 'strings'}
   <textarea {id} class="input-base min-h-24" placeholder="One per line" value={draft} oninput={(e) => (draft = e.currentTarget.value)} onchange={commitText}></textarea>
  {:else if kind === 'channel'}
   <Select
    type="Channel"
    {id}
    label={field.label}
    options={channelOptions}
    selectedOptions={channels.filter((c) => ids.includes(c.id))}
    maxOpts={many ? 25 : 1}
    minOpts={0}
    required={false}
    searchable
    onupdate={(picked) => pick(picked.map((c) => c.id))}
   />
  {:else if kind === 'role'}
   <Select
    type="Role"
    {id}
    label={field.label}
    options={roles}
    selectedOptions={roles.filter((r) => ids.includes(r.id))}
    maxOpts={many ? 25 : 1}
    minOpts={0}
    required={false}
    searchable
    onupdate={(picked) => pick(picked.map((r) => r.id))}
   />
  {:else if kind === 'options'}
   <Select
    type="string"
    {id}
    label={field.label}
    options={encoded}
    selectedOptions={encoded.filter((o) => ids.includes(o.split('|||')[0]))}
    maxOpts={many ? encoded.length : 1}
    minOpts={0}
    required={false}
    searchable
    onupdate={(picked) => pick(decode(picked))}
   />
  {:else if kind === 'member'}
   <MemberPicker {field} {value} {roles} {channels} {saving} {error} {onsave} />
  {:else if kind === 'emote'}
   <EmojiInput {field} {value} {roles} {channels} {saving} {error} {onsave} />
  {:else if kind === 'message'}
   <MessageInput {field} {value} {roles} {channels} {saving} {error} {onsave} />
  {:else if kind === 'secret' && field.editor === 'bot-token' && bots && onsecret}
   <SecretInput {id} botToken set={!!value} {bot} {bots} {saving} {note} {onsecret} />
  {:else if kind === 'secret'}
   <p {id} class="text-sm text-paper-dim">
    {value ? 'Set.' : 'Not set.'} Change it with <span class="chip">/settings</span> in Discord.
   </p>
  {:else}
   <p {id} class="text-sm text-paper break-words">{display(value)}</p>
   <p class="mt-0.5 text-xs text-paper-faint">Edit this with <span class="chip">/settings</span> in Discord.</p>
  {/if}
 </div>

 <!-- EmojiInput prints its own error line. -->
 {#if (localError || error) && kind !== 'emote'}
  <p class="mt-1.5 text-sm text-danger" role="alert" use:reveal>{localError || error}</p>
 {/if}
 {#if field.help}
  <details class="mt-1.5 text-sm text-paper-dim">
   <summary class="cursor-pointer text-paper-faint hover:text-paper w-fit">{field.help.label}</summary>
   <p class="mt-1 max-w-prose whitespace-pre-line"><ChatText text={field.help.text} plain /></p>
  </details>
 {/if}
</div>

<style>
 /* A finger-sized target for the help toggle; desktop keeps its density. */
 @media (pointer: coarse) {
  summary {
   padding-block: 0.625rem;
  }
 }
 /* "Saved" comes in with its leaf and fades by itself; the page removes it shortly after. */
 .saved {
  position: relative;
  display: inline-block;
  animation:
   saved-in 250ms var(--ease-organic),
   saved-out 300ms var(--ease-organic) 2200ms forwards;
 }
 .saved-leaf {
  position: absolute;
  right: 100%;
  top: 50%;
  width: 11px;
  height: 12px;
  margin: -7px 4px 0 0;
  pointer-events: none;
 }
 .saved-leaf path {
  stroke-dasharray: 1;
  animation: saved-draw 300ms var(--ease-organic) backwards;
 }
 @keyframes saved-in {
  from {
   opacity: 0;
  }
 }
 @keyframes saved-out {
  to {
   opacity: 0;
  }
 }
 @keyframes saved-draw {
  from {
   stroke-dashoffset: 1;
  }
 }
</style>
