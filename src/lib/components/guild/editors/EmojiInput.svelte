<script lang="ts">
 /**
  * Editor for 'emote' fields: raw text, either a unicode emoji or <:name:id> / <a:name:id>, null when unset.
  * Service stores it as typed and the bot drops what does not parse, so the format is checked here.
  * 'emotes' fields hold a list of the same; [] clears it.
  */
 import ChatText from '$lib/components/chat/ChatText.svelte';
 import { page } from '$app/state';
 import type { GETGuildPlugin } from '$lib/scripts/index.js';
 import type { RChannel, RRole } from '@ayako/utility';
 import { onMount } from 'svelte';

 type Field = GETGuildPlugin['groups'][number]['fields'][number];
 // Mirrors GETResponse of packages/Server/src/routes/v1/guilds/[guildId]/emojis/+server.ts
 type GuildEmoji = { id: string; name: string; animated: boolean; url: string };

 // roles and channels are part of the shared editor contract; this editor does not use them.
 const {
  field,
  value,
  saving = false,
  error = '',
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

 const id = $derived(`f-${field.column}`);
 const custom = /^<(a?):(\w{2,32}):(\d{17,20})>$/;
 const unicode = /^\p{Extended_Pictographic}/u;

 // 'emotes' holds a list. The bot checks its entries and also takes :name: and a server emoji's bare name.
 const many = $derived(field.editor === 'emotes');
 const list = $derived(Array.isArray(value) ? value.map(String) : []);
 const stored = $derived(list.join(' '));

 const initialText = $derived(typeof value === 'string' ? value : '');
 // Writable derived: follows the saved value, holds the admin's draft in between.
 let draft = $derived.by(() => {
  if (!many) return initialText;
  void stored; // a list's input empties once its entry is stored
  return '';
 });
 let localError = $state('');

 const toggle = (text: string) => {
  localError = '';
  onsave(list.includes(text) ? list.filter((t) => t !== text) : [...list, text]);
 };

 const commit = () => {
  if (many) {
   const entry = draft.trim();
   if (entry && !list.includes(entry)) toggle(entry);
   return;
  }
  if (draft === initialText) return;
  localError = '';
  const text = draft.trim();
  if (!text) return onsave(null);
  if (!custom.test(text) && !unicode.test(text)) {
   localError = 'Use an emoji or a custom emoji like <:name:id>.';
   return;
  }
  onsave(text);
 };

 const preview = $derived.by(() => {
  const text = initialText.trim();
  const m = text.match(custom);
  if (m) return { url: `https://cdn.discordapp.com/emojis/${m[3]}.${m[1] ? 'gif' : 'webp'}` };
  if (unicode.test(text)) return { char: text };
  return null;
 });

 let emojis = $state<GuildEmoji[]>([]);

 onMount(async () => {
  const res = await fetch('/api', {
   method: 'POST',
   headers: { 'Content-Type': 'application/json' },
   body: JSON.stringify({ method: 'GET', path: `/guilds/${page.params.guildId}/emojis` })
  }).catch(() => null);
  // ponytail: no grid on failure, the text input still works
  if (!res?.ok) return;
  const body: unknown = await res.json().catch(() => null);
  if (Array.isArray(body)) emojis = body as GuildEmoji[];
 });

 const format = (e: GuildEmoji) => `<${e.animated ? 'a' : ''}:${e.name}:${e.id}>`;

 const pick = (e: GuildEmoji) => {
  const text = format(e);
  if (many) return toggle(text);
  localError = '';
  if (text === initialText) return;
  draft = text;
  onsave(text);
 };
</script>

{#if many && list.length}
 <!-- The stored list in its order; a click takes an entry out. -->
 <ul class="mb-2 flex flex-wrap gap-1" aria-label="Chosen emojis">
  {#each list as text, i (text + i)}
   {@const m = text.match(custom)}
   {@const name = m ? `:${m[2]}:` : text}
   <li>
    <button
     type="button"
     class="flex items-center justify-center w-9 h-9 rounded-sm border border-line text-xl hover:border-danger focus-ring disabled:opacity-45 disabled:cursor-not-allowed"
     title={`Remove ${name}`}
     aria-label={`Remove ${name}`}
     disabled={saving}
     onclick={() => toggle(text)}
    >
     {#if m}
      <img src={`https://cdn.discordapp.com/emojis/${m[3]}.${m[1] ? 'gif' : 'webp'}`} alt="" class="w-6 h-6 object-contain" loading="lazy" />
     {:else}
      {text}
     {/if}
    </button>
   </li>
  {/each}
 </ul>
{/if}

<div class="flex items-center gap-2">
 <input
  {id}
  class="input-base font-mono"
  placeholder={many ? 'e.g. 🪙 or :coin:' : 'e.g. 🪙 or <:coin:123456789012345678>'}
  autocomplete="off"
  spellcheck="false"
  aria-invalid={localError || error ? 'true' : undefined}
  value={draft}
  oninput={(e) => (draft = e.currentTarget.value)}
  onchange={commit}
 />
 {#if !many}
  <span class="flex items-center justify-center shrink-0 w-9 h-9 text-xl" aria-hidden="true">
   {#if preview?.url}
    <img src={preview.url} alt="" class="w-7 h-7 object-contain" loading="lazy" />
   {:else if preview?.char}
    {preview.char}
   {/if}
  </span>
 {/if}
</div>

{#if emojis.length}
 <div role="group" aria-label="Server emojis" class="mt-2 flex flex-wrap gap-1 max-h-40 overflow-y-auto">
  {#each emojis as e (e.id)}
   {@const selected = many ? list.includes(format(e)) : format(e) === initialText}
   <button
    type="button"
    class="flex items-center justify-center w-9 h-9 rounded-sm border hover:bg-plate-3 focus-ring disabled:opacity-45 disabled:cursor-not-allowed"
    class:border-accent={selected}
    class:bg-plate-3={selected}
    class:border-transparent={!selected}
    title={`:${e.name}:`}
    aria-pressed={selected}
    disabled={saving}
    onclick={() => pick(e)}
   >
    <img src={e.url} alt={`:${e.name}:`} class="w-6 h-6 object-contain" loading="lazy" />
   </button>
  {/each}
 </div>
{/if}

{#if localError || error}
 <p class="mt-1.5 text-sm text-danger" role="alert"><ChatText text={localError || error} plain /></p>
{/if}
