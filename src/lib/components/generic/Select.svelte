<script lang="ts" generics="TSelectMenuType extends 'User' | 'Channel' | 'Role' | 'string'">
 import { findInParents } from '$lib/scripts/util/utils.js';
 import clsx from 'clsx';
 import Options from './Select/Options.svelte';
 import SelectedOption from './Select/SelectedOption.svelte';
 import SelectedOptions from './Select/SelectedOptions.svelte';
 import type { RChannel, RRole, RUser } from '@ayako/utility';

 type TOption = TSelectMenuType extends 'User'
  ? RUser
  : TSelectMenuType extends 'Channel'
    ? RChannel
    : TSelectMenuType extends 'Role'
      ? RRole
      : string;

 let {
  type = 'string' as TSelectMenuType,
  class: className,
  options,
  maxOpts = 1,
  minOpts = 1,
  required = false,
  searchable = false,
  label,
  id = Math.random().toString(36).substring(7),
  onupdate,
  ontyping,
  selectedOptions = $bindable([])
 }: {
  type?: TSelectMenuType;
  class?: string;
  options: TOption[];
  maxOpts: number;
  minOpts: number;
  required: boolean;
  searchable?: boolean;
  label: string;
  id?: string;
  onupdate?: (v: TOption[]) => void;
  ontyping?: (v: string) => void;
  selectedOptions?: TOption[];
 } = $props();

 const single = $derived(maxOpts === 1);
 const listboxId = $derived(`listbox-${id}`);

 let element: HTMLElement | null = $state(null);
 let expanded = $state(false);
 let selectSearch = $state('');
 // The option the arrow keys are on, shared with the list so the search field can name it.
 let active = $state(0);
 let list = $state<{ key: (e: KeyboardEvent) => void } | null>(null);
 let typingDebounce: ReturnType<typeof setTimeout> | null = null;

 const update = () => {
  if (expanded) return;
  onupdate?.($state.snapshot(selectedOptions) as TOption[]);
 };

 const isSelected = (opt: string | RUser | RChannel | RRole): boolean => {
  if (typeof opt === 'string') {
   return selectedOptions.includes(opt as TOption);
  }

  const optId = (opt as any).id;
  return selectedOptions.some((s) => typeof s !== 'string' && (s as any).id === optId);
 };

 // The selection is replaced, never changed in place: a parent that passes it without binding
 // hands over a plain array, and a change inside one would not show.
 const optionClick = (opt: string | RUser | RChannel | RRole) => {
  if (opt === 'Clear selection') {
   selectedOptions = [];
  } else if (single) {
   selectedOptions = [opt as TOption];
   selectSearch = '';
  } else if (isSelected(opt)) {
   selectedOptions = selectedOptions.filter((s) =>
    typeof opt === 'string' ? s !== opt : typeof s === 'string' || (s as any).id !== (opt as any).id
   );
  } else {
   selectedOptions = [...selectedOptions, opt as TOption];
  }

  // One pick is final: the list closes and the pick is reported at once. A selection of
  // several is reported when its list closes.
  if (single) expanded = false;
  update();
 };

 const collapseKeys = ['Escape', 'Tab', 'Enter'];

 const clickWindow = (
  e: (MouseEvent | KeyboardEvent) & { currentTarget: (EventTarget & Window) | HTMLDivElement }
 ) => {
  if ('key' in e && !collapseKeys.includes(e.key)) return;
  // Inside, a click and Enter belong to the selector itself. Escape and Tab close it from
  // anywhere.
  const leaving = 'key' in e && e.key !== 'Enter';
  if (findInParents(e.target as HTMLElement, id) && !(leaving && expanded)) return;
  expanded = false;
  update();
 };

 const labelClick = (updateState?: boolean) => {
  expanded = updateState !== undefined ? updateState : !expanded;
  update();
 };
</script>

<svelte:window onclick={clickWindow} onkeydown={clickWindow} />

<div {id} class={clsx('relative w-full', className)}>
 <input
  type="text"
  {required}
  value={selectedOptions.length ? JSON.stringify(selectedOptions) : ''}
  class="w-1px h-1px absolute top-full"
  name={id}
  onfocus={() => element?.focus()}
  tabindex={searchable ? 0 : -1}
 />
 {#if searchable}
  <!-- The whole box reads as one input, so a click on its padding or beside a chosen entry
       lands in the search field too. Keyboard users reach that field directly. -->
  <div
   class="input-base relative flex cursor-text flex-row flex-wrap items-center gap-1 pr-8 focus-within:border-accent focus-within:ring-1 focus-within:ring-accent"
   role="presentation"
   onclick={(e) => {
    if (e.target !== e.currentTarget) return;
    element?.focus();
    labelClick(true);
   }}
  >
   {#if selectedOptions.length}
    <div class="flex flex-row flex-wrap gap-1 items-center">
     {#each selectedOptions as opt, j (j)}
      <SelectedOption {single} {optionClick} {opt} />
     {/each}
    </div>
   {/if}

   <input
    bind:this={element}
    bind:value={selectSearch}
    onclick={() => labelClick(true)}
    oninput={() => (expanded = true)}
    onkeydown={(e) => {
     // The search field keeps the focus, so it passes the keys that move through the list on.
     if (expanded && ['ArrowDown', 'ArrowUp', 'Enter'].includes(e.key)) {
      list?.key(e);
      return;
     }
     if (e.key === 'Enter' || e.key === 'ArrowDown') {
      e.preventDefault();
      labelClick(true);
      return;
     }

     if (typingDebounce) clearTimeout(typingDebounce);

     typingDebounce = setTimeout(() => {
      ontyping?.(selectSearch);
     }, 500);
    }}
    role="combobox"
    tabindex="0"
    class="flex-1 min-w-16 cursor-text bg-transparent border-none p-0 text-left text-paper placeholder:text-paper-faint focus:outline-none"
    aria-label={label}
    aria-expanded={expanded}
    aria-haspopup="listbox"
    aria-controls={listboxId}
    aria-activedescendant={expanded ? `option-${active}` : undefined}
    autocomplete="off"
    placeholder={label}
    {id}
   />

   <span
    class="i-tabler-chevron-down absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none select-none text-paper-dim transition-transform duration-180 ease-out"
    class:rotate-180={expanded}
    aria-hidden="true"
   ></span>
  </div>
 {:else}
  <div
   bind:this={element}
   onclick={() => labelClick()}
   onkeydown={(e) => (e.key === 'Enter' || e.key === ' ' ? labelClick() : undefined)}
   role="combobox"
   tabindex="0"
   class="input-base relative min-h-10 cursor-pointer pr-8 text-left"
   aria-label={label}
   aria-expanded={expanded}
   aria-haspopup="listbox"
   aria-controls={listboxId}
  >
   <SelectedOptions {selectedOptions} {single} {label} {optionClick} />

   <span
    class="i-tabler-chevron-down absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none select-none text-paper-dim transition-transform duration-180 ease-out"
    class:rotate-180={expanded}
    aria-hidden="true"
   ></span>
  </div>
 {/if}

 <div class="relative z-50 w-full">
  <Options
   bind:this={list}
   bind:activeIndex={active}
   focusList={!searchable}
   {expanded}
   {options}
   {single}
   {required}
   {selectedOptions}
   {optionClick}
   {selectSearch}
   {listboxId}
  />
 </div>

 {#if required && !selectedOptions.length}
  <div role="alert" class="mt-1 flex items-center gap-1 text-xs text-danger">
   <span class="i-tabler-alert-circle select-none" aria-hidden="true"></span>
   This must have a value
  </div>
 {/if}

 {#if selectedOptions.length > maxOpts}
  <div role="alert" class="mt-1 flex items-center gap-1 text-xs text-danger">
   <span class="i-tabler-alert-circle select-none" aria-hidden="true"></span>
   This cannot have more than {maxOpts} values
  </div>
 {/if}

 {#if required && selectedOptions.length < minOpts}
  <div role="alert" class="mt-1 flex items-center gap-1 text-xs text-danger">
   <span class="i-tabler-alert-circle select-none" aria-hidden="true"></span>
   This cannot have less than {minOpts} values
  </div>
 {/if}
</div>
