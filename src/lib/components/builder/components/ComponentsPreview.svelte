<script lang="ts">
 /**
  * A Components V2 design as members will see it, drawn in Discord's own colours and taped to the
  * plate like the chat's DiscordPreview. Discord's palette lives only in this file's style block.
  *
  * Placeholders are marked tokens everywhere. An image whose link holds a placeholder is drawn as
  * a stand-in tile, never as an image element, and buttons are disabled, so nothing in here loads or
  * opens a half-filled link. User text is never rendered as HTML (see previewText.ts). An image
  * that refers to an attached file shows that file, or its name when it is not a picture.
  */
 import Tape from '$lib/components/design/Tape.svelte';
 import { SvelteSet } from 'svelte/reactivity';
 import { splitPlaceholders } from '../shared/placeholders.js';
 import { fileSize } from '../shared/send.js';
 import { previewBlocks } from './previewText.js';
 import {
  attachmentName,
  isSelect,
  style,
  T,
  type Emoji,
  type Media,
  type Node,
  type Tree
 } from './tree.js';

 const {
  tree,
  selected = null,
  author = null,
  files = {},
  plain = false
 }: {
  tree: Tree;
  selected?: string | null;
  /** The webhook profile the message is sent under. null shows the bot. */
  author?: { name: string; avatarUrl: string } | null;
  /** The attached files by name: the size in bytes, and for a picture a link the browser can show. */
  files?: Record<string, { size: number; picture: string | null }>;
  /** Nothing fills in placeholders here, so they are text like any other. */
  plain?: boolean;
 } = $props();

 const split = (text: string) =>
  plain ? [{ text, placeholder: null }] : splitPlaceholders(text);

 /** Links that did not load, so a dead image shows as a tile and not as a broken picture. */
 const failed = new SvelteSet<string>();

 const hasToken = (text: string) => split(text).some((part) => part.placeholder !== null);
 const isLink = (url: string) => {
  try {
   return ['http:', 'https:'].includes(new URL(url).protocol);
  } catch {
   return false;
  }
 };
 const face = $derived(
  author && isLink(author.avatarUrl) && !failed.has(author.avatarUrl) ? author.avatarUrl : null
 );
 const hex = (colour: number) => `#${colour.toString(16).padStart(6, '0')}`;
 const selectHint: Record<number, string> = {
  [T.StringSelect]: 'Make a selection',
  [T.UserSelect]: 'Select users',
  [T.RoleSelect]: 'Select roles',
  [T.MentionableSelect]: 'Select users and roles',
  [T.ChannelSelect]: 'Select channels'
 };
</script>

{#snippet tokens(text: string)}
 {#each split(text) as part, i (i)}
  {#if part.placeholder !== null}<span class="dcv-token">{part.text}</span>{:else}{part.text}{/if}
 {/each}
{/snippet}

{#snippet emote(emoji: Emoji | undefined)}
 {#if emoji?.id}
  <img
   class="dcv-emoji"
   src="https://cdn.discordapp.com/emojis/{encodeURIComponent(emoji.id)}.webp?size=32"
   alt={emoji.name ?? ''}
  />
 {:else if emoji?.name}
  <span>{emoji.name}</span>
 {/if}
{/snippet}

{#snippet picture(item: Media, shape: 'thumb' | 'tile')}
 {@const url = item.media.url.trim()}
 {@const file = attachmentName(url)}
 <span class="dcv-media" data-shape={shape} data-spoiler={item.spoiler || undefined}>
  {#if file !== null}
   {#if files[file]?.picture}
    <img src={files[file].picture} alt={item.description ?? ''} />
   {:else}
    <span class="dcv-stand">{file || 'No file chosen'}</span>
   {/if}
  {:else if hasToken(url)}
   <span class="dcv-stand">{@render tokens(url)}</span>
  {:else if isLink(url) && !failed.has(url)}
   <img src={url} alt={item.description ?? ''} loading="lazy" referrerpolicy="no-referrer" onerror={() => failed.add(url)} />
  {:else}
   <span class="dcv-stand">{url ? 'Image did not load' : 'No image yet'}</span>
  {/if}
  {#if item.spoiler}<span class="dcv-spoiler">Spoiler</span>{/if}
 </span>
{/snippet}

{#snippet part(node: Node, path: string)}
 <div class="dcv-node" data-sel={selected === path || undefined}>
  {#if node.type === T.Text}
   <div class="dcv-text">
    {#each previewBlocks(node.content, split) as block, i (i)}
     <div data-kind={block.kind}>
      {#each block.spans as span, j (j)}
       <span
        class={span.placeholder ? 'dcv-token' : undefined}
        data-b={span.bold || undefined}
        data-i={span.italic || undefined}
        data-u={span.underline || undefined}
        data-s={span.strike || undefined}
        data-c={span.code || undefined}>{span.text}</span
       >
      {/each}
     </div>
    {/each}
   </div>
  {:else if node.type === T.Separator}
   <div class="dcv-sep" data-line={node.divider !== false || undefined} data-large={node.spacing === 2 || undefined}></div>
  {:else if node.type === T.Thumbnail}
   {@render picture(node, 'thumb')}
  {:else if node.type === T.Gallery}
   <div class="dcv-gallery" style="grid-template-columns: repeat({Math.min(node.items.length, node.items.length === 4 ? 2 : 3) || 1}, 1fr)">
    {#each node.items as item, i (i)}{@render picture(item, 'tile')}{/each}
   </div>
  {:else if node.type === T.Button}
   <button
    type="button"
    class="dcv-btn"
    data-style={node.style}
    data-off={node.disabled || undefined}
    disabled
    title="Disabled in previews"
   >
    {@render emote(node.emoji)}
    <span>{@render tokens(node.label ?? '')}</span>
    {#if node.style === style.Link}<span class="i-tabler-external-link" aria-hidden="true"></span>{/if}
   </button>
  {:else if node.type === T.Row}
   <div class="dcv-row">
    {#each node.components as child, i (i)}{@render part(child, `${path}.${i}`)}{/each}
   </div>
  {:else if node.type === T.Section}
   <div class="dcv-section">
    <div class="dcv-stack">
     {#each node.components as child, i (i)}{@render part(child, `${path}.${i}`)}{/each}
    </div>
    {@render part(node.accessory, `${path}.a`)}
   </div>
  {:else if node.type === T.Container}
   <div
    class="dcv-container"
    data-accent={typeof node.accent_color === 'number' || undefined}
    style={typeof node.accent_color === 'number' ? `--dcv-accent: ${hex(node.accent_color)}` : undefined}
   >
    {#if node.spoiler}<span class="dcv-spoiler">Spoiler</span>{/if}
    <div class="dcv-stack">
     {#each node.components as child, i (i)}{@render part(child, `${path}.${i}`)}{/each}
    </div>
   </div>
  {:else if node.type === T.File}
   {@const name = attachmentName(node.file.url)}
   <div class="dcv-file">
    <span class="i-tabler-file" aria-hidden="true"></span>
    <span class="dcv-file-name">{name || 'No file chosen'}</span>
    {#if name && files[name]}<span class="dcv-file-size">{fileSize(files[name].size)}</span>{/if}
    {#if node.spoiler}<span class="dcv-file-size">Spoiler</span>{/if}
   </div>
  {:else if isSelect(node)}
   <div class="dcv-select" data-off={node.disabled || undefined}>
    <span>{@render tokens(node.placeholder || selectHint[node.type])}</span>
    <span class="i-tabler-chevron-down" aria-hidden="true"></span>
   </div>
  {/if}
 </div>
{/snippet}

<figure class="dcv-photo">
 <Tape class="-top-2.5 left-1/2 -ml-9" angle={-3} />
 <div class="dcv">
  {#if face}
   <img class="dcv-av" src={face} alt="" referrerpolicy="no-referrer" onerror={() => failed.add(face ?? '')} />
  {:else}
   <div class="dcv-av" aria-hidden="true"></div>
  {/if}
  <div class="dcv-body">
   <b class="dcv-name">{author?.name || 'Ayako'}</b><span class="dcv-app">APP</span>
   {#if tree.length}
    <div class="dcv-stack dcv-top">
     {#each tree as node, i (i)}{@render part(node, String(i))}{/each}
    </div>
   {:else}
    <p class="dcv-empty">This message has no components yet.</p>
   {/if}
  </div>
 </div>
 <figcaption class="px-1 pt-1.5">
  <span class="label-sheet">Fig. · preview{plain ? '' : ', placeholders marked'}</span>
 </figcaption>
</figure>

<style>
 .dcv-photo {
  position: relative;
  margin: 0;
  padding: 7px 7px 5px;
  background: #fbf7ec;
  border-radius: 2px;
  box-shadow:
   0 2px 4px rgba(0, 0, 0, 0.22),
   0 10px 22px rgba(0, 0, 0, 0.26);
 }
 /* Discord's own surface. These values exist only inside the preview frame. */
 .dcv {
  --discord-bg: #313338;
  --discord-box: #2b2d31;
  --discord-deep: #1e1f22;
  --discord-line: #3f4147;
  --discord-text: #dbdee1;
  --discord-muted: #949ba4;
  --discord-blurple: #5865f2;
  --discord-grey: #4e5058;
  --discord-green: #248046;
  --discord-red: #da373c;
  --discord-token: rgba(88, 101, 242, 0.3);
  --discord-token-text: #c9cdfb;
  display: flex;
  gap: 12px;
  padding: 14px;
  background: var(--discord-bg);
  color: var(--discord-text);
  color-scheme: dark;
  font: 400 15px/1.375 'gg sans', 'Noto Sans', 'Helvetica Neue', Helvetica, Arial, sans-serif;
  overflow-wrap: anywhere;
 }
 .dcv-av {
  flex: none;
  width: 38px;
  height: 38px;
  border-radius: 50%;
  object-fit: cover;
  background: var(--discord-box);
  border: 1px solid var(--discord-line);
 }
 .dcv-body {
  min-width: 0;
  flex: 1;
 }
 .dcv-name {
  font-weight: 500;
 }
 .dcv-app {
  background: var(--discord-blurple);
  font-size: 10px;
  font-weight: 600;
  border-radius: 4px;
  padding: 1px 5px;
  margin: 0 6px;
  vertical-align: 1px;
 }
 .dcv-empty {
  margin: 6px 0 0;
  color: var(--discord-muted);
 }
 .dcv-stack {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
  flex: 1;
 }
 .dcv-top {
  margin-top: 6px;
 }
 .dcv-node {
  min-width: 0;
 }
 /* The component open in the editor. */
 .dcv-node[data-sel] {
  outline: 1px dashed var(--discord-muted);
  outline-offset: 3px;
  border-radius: 4px;
 }

 /* A placeholder: text the bot replaces when it sends the message. */
 .dcv-token {
  background: var(--discord-token);
  color: var(--discord-token-text);
  border-radius: 3px;
  padding: 0 2px;
  font-weight: 500;
 }

 .dcv-text [data-kind] {
  min-height: 1.375em;
  white-space: pre-wrap;
 }
 .dcv-text [data-kind='h1'] {
  font-size: 24px;
  font-weight: 700;
  line-height: 1.25;
  margin: 4px 0;
 }
 .dcv-text [data-kind='h2'] {
  font-size: 20px;
  font-weight: 700;
  line-height: 1.25;
  margin: 4px 0;
 }
 .dcv-text [data-kind='h3'] {
  font-size: 16px;
  font-weight: 700;
  margin: 4px 0;
 }
 .dcv-text [data-kind='sub'] {
  font-size: 12px;
  color: var(--discord-muted);
 }
 .dcv-text [data-kind='quote'] {
  padding-left: 12px;
  box-shadow: inset 4px 0 0 var(--discord-grey);
 }
 .dcv-text [data-kind='item'] {
  padding-left: 16px;
  text-indent: -12px;
 }
 .dcv-text [data-kind='item']::before {
  content: '• ';
 }
 .dcv-text [data-b] {
  font-weight: 700;
 }
 .dcv-text [data-i] {
  font-style: italic;
 }
 .dcv-text [data-u] {
  text-decoration: underline;
 }
 .dcv-text [data-s] {
  text-decoration: line-through;
 }
 .dcv-text [data-u][data-s] {
  text-decoration: underline line-through;
 }
 .dcv-text [data-c] {
  font-family: Consolas, 'Andale Mono', Menlo, monospace;
  font-size: 0.85em;
  background: var(--discord-deep);
  border-radius: 4px;
  padding: 1px 4px;
 }

 .dcv-sep {
  height: 1px;
  margin: 0;
 }
 .dcv-sep[data-large] {
  margin: 8px 0;
 }
 .dcv-sep[data-line] {
  background: var(--discord-line);
 }

 .dcv-container {
  position: relative;
  padding: 14px;
  background: var(--discord-box);
  border: 1px solid var(--discord-line);
  border-radius: 8px;
 }
 /* Discord draws a container's accent colour as a bar on its left edge. */
 .dcv-container[data-accent] {
  box-shadow: inset 4px 0 0 var(--dcv-accent);
 }
 .dcv-section {
  display: flex;
  align-items: flex-start;
  gap: 12px;
 }
 /* The texts keep at least half the width; a long accessory label wraps inside its button. */
 .dcv-section > .dcv-stack {
  min-width: 50%;
 }
 .dcv-row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
 }
 .dcv-row > .dcv-node:has(.dcv-select) {
  flex: 1;
 }

 .dcv-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-height: 32px;
  max-width: 100%;
  padding: 2px 14px;
  border: 0;
  border-radius: 8px;
  background: var(--discord-grey);
  color: #fff;
  font: inherit;
  font-size: 14px;
  font-weight: 500;
  cursor: default;
 }
 .dcv-btn[data-style='1'] {
  background: var(--discord-blurple);
 }
 .dcv-btn[data-style='3'] {
  background: var(--discord-green);
 }
 .dcv-btn[data-style='4'] {
  background: var(--discord-red);
 }
 .dcv-btn[data-off],
 .dcv-select[data-off] {
  opacity: 0.5;
 }
 .dcv-emoji {
  width: 18px;
  height: 18px;
 }

 .dcv-select {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  min-height: 40px;
  padding: 0 12px;
  background: var(--discord-deep);
  border: 1px solid var(--discord-line);
  border-radius: 8px;
  color: var(--discord-muted);
 }

 .dcv-file {
  display: flex;
  align-items: center;
  gap: 8px;
  max-width: 432px;
  padding: 12px;
  background: var(--discord-box);
  border: 1px solid var(--discord-line);
  border-radius: 8px;
 }
 .dcv-file-name {
  min-width: 0;
  color: #00a8fc;
 }
 .dcv-file-size {
  flex: none;
  color: var(--discord-muted);
  font-size: 12px;
 }

 .dcv-gallery {
  display: grid;
  gap: 4px;
  border-radius: 8px;
  overflow: hidden;
 }
 .dcv-media {
  position: relative;
  display: block;
  overflow: hidden;
  background: var(--discord-deep);
 }
 .dcv-media[data-shape='thumb'] {
  flex: none;
  width: 85px;
  height: 85px;
  border-radius: 8px;
 }
 .dcv-media[data-shape='tile'] {
  aspect-ratio: 4 / 3;
 }
 .dcv-media img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
 }
 .dcv-media[data-spoiler] img {
  filter: blur(18px);
 }
 /* Where an image will be once the bot has filled in the placeholder, or where none is set. */
 .dcv-stand {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 100%;
  min-height: 60px;
  padding: 6px;
  border: 1px dashed var(--discord-grey);
  border-radius: inherit;
  color: var(--discord-muted);
  font-size: 12px;
  text-align: center;
 }
 .dcv-spoiler {
  position: absolute;
  top: 6px;
  right: 6px;
  z-index: 1;
  padding: 2px 8px;
  border-radius: 999px;
  background: var(--discord-deep);
  color: var(--discord-text);
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.04em;
  text-transform: uppercase;
 }
</style>
