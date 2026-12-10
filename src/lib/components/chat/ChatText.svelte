<script lang="ts">
 /**
  * Text with its mentions shown by name: channels, roles and users as chips (bare names with
  * `plain`, for labels on the plate), a feature as a link to its page. A little Markdown is shown
  * as formatting: `code` as a chip, a "# " line as a heading, a "-# " line as small print and a
  * "- " line as a list item whose wrapped lines hang under its text.
  * Custom emoji show as Discord's image, ":name:" when it cannot be loaded.
  * Everything else is rendered as text nodes; an unknown feature stays as written.
  * The markup below sits on one line because the parent keeps line breaks (whitespace-pre-line).
  */
 import { getContext } from 'svelte';
 import { mentionNames, parseMentions, type MentionNames } from './mentions.js';

 const { text, plain = false }: { text: string; plain?: boolean } = $props();

 const names = getContext<MentionNames | undefined>(mentionNames);
 // Per line: its heading or list marker, then text and code in turn (odd parts are code).
 const lines = $derived(
  text.split('\n').map((line) => {
   const heading = /^#{1,6}\s+/.exec(line);
   // Discord's "-# " subtext: a smaller, quieter line.
   const sub = heading ? null : /^-#\s+/.exec(line);
   const bullet = heading || sub ? null : /^\s*[-*]\s+/.exec(line);
   const marker = heading ?? sub ?? bullet;
   return { heading: !!heading, sub: !!sub, bullet: !!bullet, parts: line.slice(marker?.[0].length ?? 0).split(/`([^`\n]+)`/) };
  })
 );
 const hex = (n: number) => `#${n.toString(16).padStart(6, '0')}`;
</script>

{#snippet mentions(part: string)}{#each parseMentions(part) as s, i (i)}{#if s.kind === 'text'}{s.text}{:else if s.kind === 'emoji'}<img class="emoji" src="https://cdn.discordapp.com/emojis/{s.id}.{s.animated ? 'gif' : 'webp'}?size=48" alt=":{s.name}:" title=":{s.name}:" loading="lazy" onerror={(e) => ((e.currentTarget as HTMLImageElement).dataset.broken = '')} /><span class="emoji-name">:{s.name}:</span>{:else if !names}{s.raw}{:else if s.kind === 'channel'}<span class:chip-sheet={!plain}>#{names.channel(s.id)}</span>{:else if s.kind === 'role'}{@const role = names.role(s.id)}<span class:chip-sheet={!plain}>{#if role.color}<span class="inline-block size-2 mr-1 rounded-full align-baseline" style:background-color={hex(role.color)} aria-hidden="true"></span>{/if}{role.name.startsWith('@') ? '' : '@'}{role.name}</span>{:else if s.kind === 'user'}<span class:chip-sheet={!plain}>@{names.user(s.id)}</span>{:else if s.kind === 'setting'}{@const target = names.setting(s.setting, s.row)}{#if target}<a href={target.href} class="font-500 text-petal-ink underline decoration-petal/50 underline-offset-3 hover:decoration-petal">{target.title}</a>{:else}{s.raw}{/if}{/if}{/each}{/snippet}

{#each lines as line, l (l)}{#if l}{'\n'}{/if}<span class:font-600={line.heading} class:sub={line.sub} class:text-paper-faint={line.sub && plain} class:text-quill-soft={line.sub && !plain} class:item={line.bullet}>{#if line.bullet}<span class="mark" aria-hidden="true">•</span>{/if}{#each line.parts as part, p (p)}{#if p % 2}<code class:chip={plain} class:chip-sheet={!plain}>{part}</code>{:else}{@render mentions(part)}{/if}{/each}</span>{/each}

<style>
 .emoji {
  display: inline-block;
  width: 1.375em;
  height: 1.375em;
  object-fit: contain;
  vertical-align: -0.3em;
 }
 /* A deleted or unreachable emoji reads as its name. */
 .emoji:global([data-broken]),
 .emoji:not([data-broken]) + .emoji-name {
  display: none;
 }
 .sub {
  font-size: 0.8125rem;
 }
 /* A list item wraps under its text, with the bullet hanging in front. */
 .item {
  display: inline-block;
  padding-left: 1em;
  text-indent: -1em;
 }
 .mark {
  display: inline-block;
  width: 1em;
  text-indent: 0;
 }
</style>
