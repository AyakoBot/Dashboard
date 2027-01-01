<script lang="ts">
 /**
  * One v3 settings field, edited by kind. Each change saves on its own through the settings
  * bridge (validate, transform, persist, onChange in Service). Simple kinds are edited inline;
  * members, emojis (one or a list) and messages use the editors in ./editors. Secret fields never reach the
  * browser and point to /settings in Discord, as do kinds without a web editor, which show
  * their current value read-only. A field whose choices the bot sent as an empty list says so.
  */
 import EmojiInput from './editors/EmojiInput.svelte';
 import MemberPicker from './editors/MemberPicker.svelte';
 import MessageInput from './editors/MessageInput.svelte';
 import SecretInput from './editors/SecretInput.svelte';
 import { parseColor } from '$lib/components/builder/embed/embed.js';
 import ChatText from '$lib/components/chat/ChatText.svelte';
 import ColorSwatch from '$lib/components/generic/ColorSwatch.svelte';
 import Select from '$lib/components/generic/Select.svelte';
 import Switch from '$lib/components/generic/Switch.svelte';
 import type { GETGuildPlugin } from '$lib/scripts/index.js';
 import type { BotIdentity, GuildBot, SecretWrite } from '$lib/scripts/v3.js';
 import { isThread, unknownChannel, withThreads } from '$lib/utils/channels.js';
 import type { RChannel, RRole } from '@ayako/utility';

 type Field = GETGuildPlugin['groups'][number]['fields'][number];

 const {
  field,
  value,
  roles,
  channels,
  looking = false,
  saving = false,
  saved = false,
  error = '',
  bot = null,
  bots = null,
  note = '',
  jumps = [],
  idPrefix = 'f',
  onsave,
  onsecret
 }: {
  field: Field;
  value: unknown;
  roles: RRole[];
  channels: RChannel[];
  /** Stored channels missing from the list are still being looked up. */
  looking?: boolean;
  saving?: boolean;
  /** True for a moment after this field's save succeeded. */
  saved?: boolean;
  error?: string;
  /** The bot a stored token belongs to. */
  bot?: BotIdentity | null;
  /** The server's stored bots; null while the API cannot take secrets, which keeps the field read-only. */
  bots?: GuildBot[] | null;
  note?: string;
  /** Other fields the refusal names; each opens its section and takes the focus. */
  jumps?: { label: string; go: () => void }[];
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
   case 'color':
    return 'color';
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
   case 'emotes':
    return 'emote';
   case 'message':
    return 'message';
   default:
    // The bot lists this field's choices per server, and sent none: there are none, or its
    // lookup failed. A stored value is shown in place of the message.
    return Array.isArray(field.options) && !ids.length ? 'none' : 'readonly';
  }
 });

 const ids = $derived(
  (Array.isArray(value) ? value : value === null || value === undefined || value === '' ? [] : [value]).map(String)
 );

 // Roles the field refuses, as the bot lists them: the server's own @everyone role, and roles
 // that belong to a bot or an integration. A stored one stays visible so it can be removed.
 const excluded = $derived((field as { excludedRoles?: string[] }).excludedRoles ?? []);
 // The limits the bot states for a field, where it states any: the input holds a value to them
 // before a save is tried. Durations are typed as text, so theirs stay with the bot's refusal.
 const limit = $derived(field as { min?: number; max?: number; step?: number; maxLength?: number });
 // A write-only value is stored and never sent back, so its field starts empty whether or not one is set.
 const writeOnly = $derived(!!(field as { writeOnly?: boolean }).writeOnly);
 const pickable = $derived(
  roles.filter(
   (r) =>
    ids.includes(r.id) ||
    !((excluded.includes('everyone') && r.id === r.guild_id) || (excluded.includes('managed') && r.managed))
  )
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
  return out.join(' ') || '0s';
 };
 const parseDuration = (text: string): number | null => {
  const t = text.trim();
  if (!t) return null;
  if (/^\d+$/.test(t)) return Number(t);
  let total = 0;
  let matched = false;
  const pair = /(\d+(?:\.\d+)?)\s*([wdhms])/gi;
  for (const m of t.matchAll(pair)) {
   matched = true;
   total += Number(m[1]) * units.find(([u]) => u === m[2].toLowerCase())![1];
  }
  // Leftovers such as "1h30" or "-3h" make the whole text unreadable.
  return matched && !t.replace(pair, '').trim() ? Math.round(total) : NaN;
 };

 const initialText = $derived.by(() => {
  if (kind === 'duration') {
   const n = Number(value);
   return value === null || value === undefined || Number.isNaN(n) ? '' : formatDuration(field.ms ? n / 1000 : n);
  }
  if (kind === 'strings') return Array.isArray(value) ? value.join('\n') : '';
  const text = value === null || value === undefined ? '' : String(value);
  return kind === 'color' ? (parseColor(text) ?? text) : text;
 });
 // Writable derived: follows the saved value, holds the admin's draft in between.
 let draft = $derived(initialText);
 let localError = $state('');

 // Set by a change event, which fires before the blur that ends the same edit.
 let changed = false;
 // Typed into since the last commit.
 let edited = false;
 // The refusal shown no longer applies: the draft was edited back to the stored value.
 let dismissed = $state(false);
 const shownError = $derived(localError || (dismissed ? '' : error));
 const save = (v: unknown) => {
  dismissed = false;
  onsave(v);
 };
 const commitText = () => {
  changed = true;
  localError = '';
  const typed = edited;
  edited = false;
  if (kind === 'color') draft = parseColor(draft) ?? draft.trim();
  if (draft === initialText) {
   // Emptying what was typed into a write-only field clears the stored value.
   if (writeOnly && typed && draft === '') return save(null);
   if (error && typed) dismissed = true;
   return;
  }
  if (kind === 'number') {
   if (draft.trim() === '') return save(null);
   const n = Number(draft);
   if (Number.isNaN(n)) return (localError = 'Enter a number.');
   return save(n);
  }
  if (kind === 'duration') {
   const seconds = parseDuration(draft);
   if (seconds !== null && Number.isNaN(seconds)) return (localError = 'Use a duration like 90s, 15m or 1d 2h.');
   return save(seconds === null ? null : field.ms ? seconds * 1000 : seconds);
  }
  if (kind === 'strings') {
   return save(draft.split('\n').map((l) => l.trim()).filter(Boolean));
  }
  if (kind === 'color' && draft && !parseColor(draft)) {
   return (localError = 'Use a six-digit hex colour such as #e0a48f.');
  }
  save(draft === '' ? null : draft);
 };
 const clearColor = () => {
  // The button goes away with the colour, so the swatch takes the focus. Half-typed text is
  // dropped first: leaving the text fires its change event, which would save once more.
  draft = initialText;
  document.getElementById(`${id}-picker`)?.focus();
  draft = '';
  edited = true;
  commitText();
 };
 // A value refused while offline is sent again when the field is left again, once the connection
 // is back. Only the typed fields: their draft survives a refusal. Other refusals wait for an edit.
 let offline = false;
 $effect(() => {
  offline = !!error && !navigator.onLine;
 });
 const typedKind = $derived(['string', 'number', 'duration', 'strings', 'color'].includes(kind));
 const retry = () => {
  if (!changed && offline && error && typedKind) commitText();
  changed = false;
  // A change that ends with the draft back where it was fires no change event.
  if (edited && typedKind) commitText();
 };
 const keys = (e: KeyboardEvent) => {
  if (e.key === 'Escape') {
   // Back at the stored value, whether the refused text is still there or was already erased.
   if (error && (draft !== initialText || edited)) dismissed = true;
   draft = initialText;
   localError = '';
   edited = false;
  }
  // Enter on an unchanged value fires no change event; in a refused field it sends the value again.
  if (e.key === 'Enter' && !edited && shownError && e.currentTarget instanceof HTMLInputElement) commitText();
 };

 const allChannels = $derived(kind === 'channel' ? withThreads(channels) : []);
 const channelOptions = $derived.by(() => {
  const types =
   field.channelTypes ?? (field.editor === 'category' ? [4] : field.editor === 'voice' ? [2, 13] : null);
  return allChannels.filter((c) => (types ? types.includes(c.type) : !isThread(c)));
 });
 // Every stored id keeps its place: one left out here would be gone from the next save.
 const pickedChannels = $derived(
  ids.map((id) => allChannels.find((c) => c.id === id) ?? unknownChannel(id, looking))
 );
 const lost = $derived(
  !looking && allChannels.length > 0 && ids.some((id) => !allChannels.some((c) => c.id === id))
 );

 // value|||label, then |||description when there is one (OptionDisplay shows it as a second line).
 const encoded = $derived(
  (field.options ?? []).map((o) => `${o.value}|||${o.label}${o.description ? `|||${o.description}` : ''}`)
 );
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

<div class="field py-3.5 border-t border-line" class:toggle={kind === 'boolean'}>
 <!-- "Saving" and "Saved" end where the control ends. -->
 <div class="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 lg:max-w-lg">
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
    <textarea {id} class="input-base min-h-24" maxlength={limit.maxLength} aria-invalid={shownError ? 'true' : undefined} aria-describedby={shownError ? `${id}-error` : undefined} value={draft} oninput={(e) => ((draft = e.currentTarget.value), (edited = true))} onchange={commitText} onkeydown={keys}></textarea>
   {:else}
    <input {id} class="input-base" maxlength={limit.maxLength} aria-invalid={shownError ? 'true' : undefined} aria-describedby={shownError ? `${id}-error` : undefined} value={draft} oninput={(e) => ((draft = e.currentTarget.value), (edited = true))} onchange={commitText} onkeydown={keys} />
   {/if}
   {#if writeOnly}
    <!-- The stored value is not shown, so there is nothing to empty: this clears it. -->
    <button type="button" class="link-quiet mt-1.5 text-sm" aria-label="Clear {field.label}" disabled={saving} onclick={() => ((draft = ''), (localError = ''), (edited = false), save(null))}>Clear</button>
   {/if}
  {:else if kind === 'number'}
   <input {id} type="number" class="input-base" min={limit.min} max={limit.max} step={limit.step} aria-invalid={shownError ? 'true' : undefined} aria-describedby={shownError ? `${id}-error` : undefined} value={draft} oninput={(e) => ((draft = e.currentTarget.value), (edited = true))} onchange={commitText} onkeydown={keys} />
  {:else if kind === 'duration'}
   <input {id} class="input-base font-mono" placeholder="e.g. 15m or 1d 2h" aria-invalid={shownError ? 'true' : undefined} aria-describedby={shownError ? `${id}-error` : undefined} value={draft} oninput={(e) => ((draft = e.currentTarget.value), (edited = true))} onchange={commitText} onkeydown={keys} />
  {:else if kind === 'strings'}
   <textarea {id} class="input-base min-h-24" placeholder={field.description ? undefined : 'One per line'} aria-invalid={shownError ? 'true' : undefined} aria-describedby={shownError ? `${id}-error` : undefined} value={draft} oninput={(e) => ((draft = e.currentTarget.value), (edited = true))} onchange={commitText} onkeydown={keys}></textarea>
  {:else if kind === 'color'}
   <div class="flex flex-wrap items-center gap-2">
    <!-- Moving in the picker only shows the colour; closing it saves. -->
    <ColorSwatch
     id="{id}-picker"
     label="{field.label} picker"
     value={parseColor(draft) ?? ''}
     oninput={(color) => ((draft = color || initialText), (localError = ''))}
     onchange={(color) => ((draft = color), (edited = true), commitText())}
    />
    <div class="w-40">
     <input {id} class="input-base font-mono" placeholder="e.g. #e0a48f" autocomplete="off" spellcheck="false" aria-invalid={shownError ? 'true' : undefined} aria-describedby={shownError ? `${id}-error` : undefined} value={draft} oninput={(e) => ((draft = e.currentTarget.value), (edited = true))} onchange={commitText} onkeydown={keys} />
    </div>
    {#if value && !field.required}
     <!-- The press must not blur the text first: that would save a half-typed colour. -->
     <button type="button" class="link-quiet text-sm" aria-label="Clear {field.label}" onmousedown={(e) => e.preventDefault()} onclick={clearColor}>Clear</button>
    {/if}
   </div>
  {:else if kind === 'channel'}
   <Select
    type="Channel"
    {id}
    label={field.label}
    options={channelOptions}
    hint="No channels found."
    selectedOptions={pickedChannels}
    maxOpts={many ? 25 : 1}
    minOpts={0}
    required={!!field.required && ids.length > 0}
    searchable
    onupdate={(picked) => pick(picked.map((c) => c.id))}
   />
   {#if lost}
    <p class="mt-1 text-xs text-paper-faint">An unknown channel may be deleted, or hidden from you.</p>
   {/if}
  {:else if kind === 'role'}
   <Select
    type="Role"
    {id}
    label={field.label}
    options={pickable}
    hint={roles.length ? 'No roles to choose.' : 'No roles found.'}
    selectedOptions={roles.filter((r) => ids.includes(r.id))}
    maxOpts={many ? 25 : 1}
    minOpts={0}
    required={!!field.required && ids.length > 0}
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
    required={!!field.required && ids.length > 0}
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
  {:else if kind === 'none'}
   <p {id} class="text-sm text-paper-dim">
    {field.editor === 'automodrules'
     ? 'Ayako sees no AutoMod rules for messages on this server. It needs the Manage Server permission to see them.'
     : 'No choices are available right now.'}
   </p>
  {:else}
   <p {id} class="text-sm text-paper break-words">{display(value)}</p>
   <p class="mt-0.5 text-xs text-paper-faint">Edit this with <span class="chip">/settings</span> in Discord.</p>
  {/if}
 </div>

 <!-- EmojiInput prints its own error line. -->
 {#if shownError && kind !== 'emote'}
  <p id="{id}-error" class="mt-1.5 text-sm text-danger" role="alert" use:reveal><ChatText text={shownError} plain /></p>
  {#if error && shownError === error && jumps.length}
   <p class="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm">
    {#each jumps as jump (jump.label)}
     <button type="button" class="link-quiet" onclick={jump.go}>{jump.label}</button>
    {/each}
   </p>
  {/if}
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
 /* A refused value marks its field. */
 [aria-invalid='true'] {
  border-color: var(--danger);
 }
 /* Both labels of a switch toggle it. */
 .toggle label {
  cursor: pointer;
  transition: color 200ms var(--ease-organic);
 }
 @media (hover: hover) {
  .toggle > div > label:hover {
   color: var(--accent);
  }
  .toggle > label:hover {
   color: var(--paper);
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
