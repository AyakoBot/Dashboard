<script lang="ts">
 /**
  * The message as members will see it, drawn in Discord's own colours (DESIGN.md §6: the only
  * place they appear, all in the scoped style below). Placeholders show as marked tokens. A
  * link or image is only ever loaded when it is a plain http(s) address: a placeholder becomes
  * a labelled tile, and nothing in the preview is a real link. When a message is sent from the
  * builder, its text, its webhook author and its files show too.
  */
 import Tape from '$lib/components/design/Tape.svelte';
 import { SvelteSet } from 'svelte/reactivity';
 import { splitPlaceholders } from '../shared/placeholders.js';
 import { fileSize } from '../shared/send.js';
 import { linkKind, toEmbed, type EmbedDraft } from './embed.js';

 const {
  draft,
  content = '',
  author = null,
  files = [],
  plain = false
 }: {
  draft: EmbedDraft;
  /** Message text above the embed. */
  content?: string;
  /** The name and picture a webhook sends under; null for Ayako itself. */
  author?: { name: string; avatarUrl: string } | null;
  files?: File[];
  /** Nothing fills in placeholders here, so they are text like any other. */
  plain?: boolean;
 } = $props();

 const split = (text: string) =>
  plain ? [{ text, placeholder: null }] : splitPlaceholders(text);

 // Pictures among the files show as themselves, read from memory and released when they go.
 const attached = $derived(
  files.map((file) => ({
   file,
   url: file.type.startsWith('image/') ? URL.createObjectURL(file) : null
  }))
 );
 $effect(() => {
  const shown = attached;
  return () => shown.forEach((entry) => entry.url && URL.revokeObjectURL(entry.url));
 });

 const empty = $derived(Object.keys(toEmbed(draft)).length === 0);
 // ponytail: an address that failed once stays a tile until the page reloads.
 const failed = new SvelteSet<string>();
 const media = (value: string) => {
  const url = value.trim();
  const kind = linkKind(url, plain);
  return { url, kind: kind === 'link' && failed.has(url) ? ('failed' as const) : kind };
 };
 const when = $derived(
  draft.timestamp
   ? new Date(draft.timestamp).toLocaleString(undefined, {
      dateStyle: 'medium',
      timeStyle: 'short'
     })
   : ''
 );
 const footerIcon = $derived(media(draft.footerIcon).kind);
 const avatar = $derived(author ? media(author.avatarUrl) : null);
</script>

{#snippet rich(
 text: string
)}{#each split(text) as part, i (i)}{#if part.placeholder}<span class="dc-ph"
    >{part.text}</span
   >{:else}{part.text}{/if}{/each}{/snippet}

{#snippet icon(value: string, label: string)}
 {@const m = media(value)}
 {#if m.kind === 'placeholder'}
  <span class="dc-icon dc-ph" title={m.url}><span class="sr-only">{label}: {m.url}</span></span>
 {:else if m.kind === 'link'}
  <img
   class="dc-icon"
   src={m.url}
   alt=""
   referrerpolicy="no-referrer"
   onerror={() => failed.add(m.url)}
  />
 {/if}
{/snippet}

{#snippet picture(value: string, label: string)}
 {@const m = media(value)}
 {#if m.kind === 'link'}
  <img src={m.url} alt={label} referrerpolicy="no-referrer" onerror={() => failed.add(m.url)} />
 {:else if m.kind === 'placeholder'}
  <span class="dc-tile"
   ><span><span class="sr-only">{label}: </span>{@render rich(m.url)}</span></span
  >
 {:else if m.kind === 'failed'}
  <span class="dc-tile">{label} did not load</span>
 {:else}
  <span class="dc-tile">{label} is not a link</span>
 {/if}
{/snippet}

<figure class="slip relative p-2 pb-1.5">
 <Tape class="-top-2.5 left-1/2 -ml-9" angle={-3} />
 <div class="dc">
  <div class="dc-av" aria-hidden="true">
   {#if avatar?.kind === 'link'}
    <img
     src={avatar.url}
     alt=""
     referrerpolicy="no-referrer"
     onerror={() => failed.add(avatar?.url ?? '')}
    />
   {/if}
  </div>
  <div class="dc-msg">
   <b class="dc-name">{author?.name ?? 'Ayako'}</b><span class="dc-app">APP</span>
   {#if content}<div class="dc-content">{@render rich(content)}</div>{/if}
   {#if empty}
    {#if !content && !files.length}<p class="dc-muted">Nothing here yet.</p>{/if}
   {:else}
    <div class="dc-embed" style:--dc-bar={draft.color || null}>
     <div class="dc-main">
      {#if draft.authorName || media(draft.authorIcon).kind !== 'none'}
       <div class="dc-author">
        {@render icon(draft.authorIcon, 'Author icon')}
        <span>{@render rich(draft.authorName)}</span>
       </div>
      {/if}
      {#if draft.title}
       <div class="dc-title" class:dc-link={linkKind(draft.url) !== 'none'}>
        {@render rich(draft.title)}
       </div>
      {/if}
      {#if draft.description}
       <div class="dc-text">{@render rich(draft.description)}</div>
      {/if}
      {#if draft.fields.length}
       <div class="dc-fields">
        {#each draft.fields as field (field.key)}
         <div class="dc-field" class:dc-inline={field.inline}>
          <div class="dc-field-name">{@render rich(field.name)}</div>
          <div class="dc-text">{@render rich(field.value)}</div>
         </div>
        {/each}
       </div>
      {/if}
     </div>
     {#if media(draft.thumbnail).kind !== 'none'}
      <div class="dc-thumb">{@render picture(draft.thumbnail, 'Thumbnail')}</div>
     {/if}
     {#if media(draft.image).kind !== 'none'}
      <div class="dc-image">{@render picture(draft.image, 'Image')}</div>
     {/if}
     {#if draft.footerText || when || footerIcon === 'placeholder' || footerIcon === 'link'}
      <div class="dc-footer">
       {@render icon(draft.footerIcon, 'Footer icon')}
       <span
        >{@render rich(
         draft.footerText
        )}{#if draft.footerText && when}&nbsp;•&nbsp;{/if}{when}</span
       >
      </div>
     {/if}
    </div>
   {/if}
   {#if attached.length}
    <div class="dc-files">
     {#each attached as entry, i (i)}
      {#if entry.url}
       <img src={entry.url} alt={entry.file.name} />
      {:else}
       <div class="dc-file">{entry.file.name}<span>{fileSize(entry.file.size)}</span></div>
      {/if}
     {/each}
    </div>
   {/if}
  </div>
 </div>
 <figcaption class="px-1 pt-1.5 label-sheet">Preview · formatting marks stay as typed</figcaption>
</figure>

<style>
 /* Discord's own surface. These values exist only inside the preview frame. */
 .dc {
  --discord-bg: #313338;
  --discord-box: #2b2d31;
  --discord-bar: #1e1f22;
  --discord-line: #3f4147;
  --discord-text: #dbdee1;
  --discord-strong: #f2f3f5;
  --discord-muted: #949ba4;
  --discord-link: #00a8fc;
  --discord-blurple: #5865f2;
  --discord-token: rgba(88, 101, 242, 0.3);
  --discord-token-text: #c9cdfb;
  display: flex;
  gap: 12px;
  padding: 14px;
  background: var(--discord-bg);
  color: var(--discord-text);
  color-scheme: dark;
  border-radius: 2px;
  font:
   400 15px/1.375 'gg sans',
   'Noto Sans',
   'Helvetica Neue',
   Helvetica,
   Arial,
   sans-serif;
 }
 .dc-av {
  flex: none;
  width: 38px;
  height: 38px;
  border-radius: 50%;
  background: var(--discord-box);
  border: 1px solid var(--discord-line);
 }
 .dc-av img {
  display: block;
  width: 100%;
  height: 100%;
  border-radius: 50%;
  object-fit: cover;
 }
 .dc-msg {
  flex: 1;
  min-width: 0;
 }
 .dc-content {
  white-space: pre-wrap;
  overflow-wrap: anywhere;
 }
 .dc-files {
  display: grid;
  gap: 4px;
  max-width: 516px;
  margin-top: 6px;
 }
 .dc-files img {
  display: block;
  max-width: 100%;
  max-height: 300px;
  border-radius: 8px;
 }
 .dc-file {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 16px;
  background: var(--discord-box);
  border: 1px solid var(--discord-line);
  border-radius: 8px;
  color: var(--discord-link);
  overflow-wrap: anywhere;
 }
 .dc-file span {
  flex: none;
  color: var(--discord-muted);
  font-size: 12px;
 }
 .dc-name {
  font-weight: 500;
  color: var(--discord-strong);
 }
 .dc-app {
  background: var(--discord-blurple);
  color: var(--discord-strong);
  font-size: 10px;
  font-weight: 600;
  border-radius: 4px;
  padding: 1px 5px;
  margin: 0 6px;
  vertical-align: 1px;
 }
 .dc-muted {
  margin: 4px 0 0;
  color: var(--discord-muted);
 }
 .dc-embed {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  column-gap: 16px;
  max-width: 516px;
  margin-top: 6px;
  padding: 0 16px 16px 12px;
  background: var(--discord-box);
  border-left: 4px solid var(--dc-bar, var(--discord-bar));
  border-radius: 4px;
 }
 .dc-main {
  min-width: 0;
 }
 .dc-main > *,
 .dc-thumb,
 .dc-image,
 .dc-footer {
  margin-top: 8px;
 }
 .dc-author,
 .dc-footer {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
 }
 .dc-author {
  font-size: 14px;
  font-weight: 600;
  color: var(--discord-strong);
 }
 .dc-icon {
  flex: none;
  width: 24px;
  height: 24px;
  border-radius: 50%;
  object-fit: cover;
 }
 .dc-footer .dc-icon {
  width: 20px;
  height: 20px;
 }
 .dc-title {
  font-size: 16px;
  font-weight: 600;
  color: var(--discord-strong);
 }
 .dc-link {
  color: var(--discord-link);
 }
 .dc-text {
  font-size: 14px;
  line-height: 1.29;
 }
 .dc-author span,
 .dc-footer span,
 .dc-title,
 .dc-text,
 .dc-field-name {
  min-width: 0;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
 }
 .dc-fields {
  display: grid;
  grid-template-columns: repeat(12, minmax(0, 1fr));
  gap: 8px;
 }
 .dc-field {
  grid-column: span 12;
  min-width: 0;
 }
 .dc-inline {
  grid-column: span 4;
 }
 .dc-field-name {
  margin-bottom: 2px;
  font-size: 14px;
  font-weight: 600;
  color: var(--discord-strong);
 }
 .dc-thumb {
  grid-column: 2;
  grid-row: 1;
  width: 80px;
 }
 .dc-thumb img {
  width: 80px;
  height: 80px;
  object-fit: cover;
  border-radius: 4px;
 }
 .dc-image,
 .dc-footer {
  grid-column: 1 / -1;
 }
 .dc-image img {
  display: block;
  max-width: 100%;
  max-height: 300px;
  border-radius: 4px;
 }
 .dc-tile {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 80px;
  padding: 8px;
  border: 1px dashed var(--discord-muted);
  border-radius: 4px;
  color: var(--discord-muted);
  font-size: 12px;
  text-align: center;
  overflow-wrap: anywhere;
 }
 .dc-image .dc-tile {
  min-height: 120px;
 }
 .dc-footer {
  font-size: 12px;
  font-weight: 500;
 }
 .dc-ph {
  padding: 0 2px;
  border-radius: 3px;
  background: var(--discord-token);
  color: var(--discord-token-text);
  font-weight: 500;
 }
 .dc-icon.dc-ph {
  padding: 0;
  border: 1px dashed var(--discord-token-text);
 }
</style>
