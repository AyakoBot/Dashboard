<script lang="ts">
 /**
  * Text with its mentions shown by name: channels, roles and users as chips (bare names with
  * `plain`, for labels on the plate), a feature as a link to its page. Everything is rendered as text nodes; an unknown feature stays as written.
  * The markup below sits on one line because the parent keeps line breaks (whitespace-pre-line).
  */
 import { getContext } from 'svelte';
 import { mentionNames, parseMentions, type MentionNames } from './mentions.js';

 const { text, plain = false }: { text: string; plain?: boolean } = $props();

 const names = getContext<MentionNames | undefined>(mentionNames);
 const segments = $derived(parseMentions(text));
 const hex = (n: number) => `#${n.toString(16).padStart(6, '0')}`;
</script>

{#each segments as s, i (i)}{#if s.kind === 'text'}{s.text}{:else if !names}{s.raw}{:else if s.kind === 'channel'}<span class:chip-sheet={!plain}>#{names.channel(s.id)}</span>{:else if s.kind === 'role'}{@const role = names.role(s.id)}<span class:chip-sheet={!plain}>{#if role.color}<span class="inline-block size-2 mr-1 rounded-full align-baseline" style:background-color={hex(role.color)} aria-hidden="true"></span>{/if}{role.name.startsWith('@') ? '' : '@'}{role.name}</span>{:else if s.kind === 'user'}<span class:chip-sheet={!plain}>@{names.user(s.id)}</span>{:else if s.kind === 'setting'}{@const target = names.setting(s.setting, s.row)}{#if target}<a href={target.href} class="font-500 text-petal-ink underline decoration-petal/50 underline-offset-3 hover:decoration-petal focus-ring">{target.title}</a>{:else}{s.raw}{/if}{/if}{/each}
