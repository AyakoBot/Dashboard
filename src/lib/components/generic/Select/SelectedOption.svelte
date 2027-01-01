<script lang="ts">
 import { isThread } from '$lib/utils/channels.js';
 import { tick } from 'svelte';
 import type { RChannel, RRole, RUser } from '@ayako/utility';
 import clsx from 'clsx';

 type Option = string | RRole | RChannel | RUser;

 const {
  single,
  optionClick,
  opt
 }: { single: boolean; optionClick: (opt: Option) => void; opt: Option } = $props();

 const isRole = (option: Option): option is RRole => {
  return typeof option !== 'string' && 'color' in option;
 };

 const isChannel = (option: Option): option is RChannel => {
  return typeof option !== 'string' && 'type' in option;
 };

 const isUser = (option: Option): option is RUser => {
  return typeof option !== 'string' && 'username' in option;
 };

 const intToRgba = (num: number, alpha: number = 0.7): string => {
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
 };

 /* ponytail: solid role colors only — Folio bans the old animated tri-color gradients */
 // Colour 0 is a role without colour: it gets the neutral chip, like the grey dot in the list.
 const roleBackground = (option: Option): string | undefined => {
  if (!isRole(option)) return undefined;
  const colour = option.colors?.primary_color || option.color;
  return colour ? intToRgba(colour, 0.5) : undefined;
 };

 let chip: HTMLDivElement | null = $state(null);

 // A chip removed from the keyboard hands the focus to the chip before it, or to the field.
 const remove = async (e: MouseEvent) => {
  const keyboard = e.detail === 0;
  const button = e.currentTarget as HTMLButtonElement;
  const prev = chip?.previousElementSibling?.querySelector('button');
  const field =
   chip?.closest<HTMLElement>('[role=combobox]') ??
   chip?.parentElement?.parentElement?.querySelector<HTMLElement>('[role=combobox]');
  optionClick(opt);
  if (!keyboard) return;
  await tick();
  if (prev?.isConnected) prev.focus();
  else if (!button.isConnected) field?.focus();
 };

 const getChannelIcon = (channel: RChannel): string => {
  if (channel.type === 2 || channel.type === 13) return 'i-tabler-volume';
  if (channel.type === 4) return 'i-tabler-folder';
  if (channel.type === 15) return 'i-tabler-messages';
  if (isThread(channel)) return 'i-tabler-message';
  return 'i-tabler-hash';
 };

 let hasErrored = false;
 let replaceImage: null | string = $state(null);

 const handleError = () => {
  if (hasErrored) return;
  hasErrored = true;
  replaceImage = '/images/member.webp';
 };

 const getDisplayString = (str: string): string => {
  if (str.includes('|||')) {
   return str.split('|||')[1];
  }
  return str;
 };

 const name = (option: Option): string =>
  typeof option === 'string'
   ? getDisplayString(option)
   : isUser(option)
    ? option.global_name || option.username
    : option.name;
</script>

{#if single}
 <!-- The chosen value is part of the box: a tap on it falls through to the box and opens the list. -->
 <span class="value-single text-paper" title={name(opt)}>{name(opt)}</span>
{:else}
 <!-- A chip is part of the box too; only its x removes it. -->
 <div
  bind:this={chip}
  class={clsx(
   'flex flex-row items-center gap-1.5 rounded-sm border border-line px-1.5 py-0.5 text-xs text-paper cursor-pointer',
   !roleBackground(opt) && 'bg-plate-3 transition-colors duration-120 hover:bg-plate-4'
  )}
  style:background={roleBackground(opt)}
 >
  {#if isRole(opt)}
   {#if opt.icon_url}
    <img src={opt.icon_url} alt="" class="w-4 h-4 rounded-full" onerror={handleError} />
   {:else if opt.unicode_emoji}
    <span>{opt.unicode_emoji}</span>
   {/if}
  {:else if isChannel(opt)}
   <span class="{getChannelIcon(opt)} text-paper-dim" aria-hidden="true"></span>
  {:else if isUser(opt)}
   <img
    src={replaceImage || opt.avatar_url || '/images/member.webp'}
    alt=""
    class="w-4 h-4 rounded-full"
    onerror={handleError}
   />
  {/if}
  <span class="truncate max-w-[200px]">{name(opt)}</span>
  <button
   type="button"
   class="chip-x focus-ring flex items-center justify-center rounded-sm text-paper-dim hover:text-paper"
   aria-label="Remove {name(opt)}"
   onclick={remove}
  >
   <span class="i-tabler-x block pointer-events-none select-none" aria-hidden="true"></span>
  </button>
 </div>
{/if}

<style>
 /* From lg up a long value stays on one line; its full name is in the title. */
 @media (min-width: 1024px) {
  .value-single {
   display: block;
   min-width: 0;
   overflow: hidden;
   text-overflow: ellipsis;
   white-space: nowrap;
  }
 }

 .chip-x {
  background: transparent;
  border: 0;
  padding: 0;
  cursor: pointer;
 }

 /* A finger-sized remove target that leaves the chip's size alone; desktop keeps its density. */
 @media (pointer: coarse) {
  .chip-x {
   width: 2.5rem;
   height: 2.5rem;
   margin: -0.625rem -0.375rem -0.625rem -0.5rem;
  }
 }
</style>
