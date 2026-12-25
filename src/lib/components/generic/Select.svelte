<script lang="ts" generics="TSelectMenuType extends 'User' | 'Channel' | 'Role' | 'string'">
 import { onDestroy } from 'svelte';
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
  hint,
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
  /** Shown in the empty list before anything is typed. */
  hint?: string;
  id?: string;
  onupdate?: (v: TOption[]) => void;
  /** May return a promise: the list says "Searching" until it settles. */
  ontyping?: (v: string) => unknown;
  selectedOptions?: TOption[];
 } = $props();

 const single = $derived(maxOpts === 1);
 const listboxId = $derived(`listbox-${id}`);

 let root: HTMLElement | null = $state(null);
 let element: HTMLElement | null = $state(null);
 let expanded = $state(false);
 let selectSearch = $state('');
 // The option the arrow keys are on, shared with the list so the search field can name it.
 let active = $state(0);
 let list = $state<{ key: (e: KeyboardEvent) => void } | null>(null);
 let typingDebounce: ReturnType<typeof setTimeout> | null = null;
 // From a keystroke until the search it starts has answered, so the list does not say "No match." early.
 let searching = $state(false);
 let searchRun = 0;

 const keyOf = (opts: TOption[]) => opts.map((o) => (typeof o === 'string' ? o : (o as any).id)).join();
 // The selection when the list opened: closing reports only a real change.
 let atOpen = '';

 const report = () => onupdate?.($state.snapshot(selectedOptions) as TOption[]);

 const open = () => {
  if (expanded) return;
  atOpen = keyOf(selectedOptions);
  expanded = true;
 };

 const clearSearch = () => {
  if (typingDebounce) clearTimeout(typingDebounce);
  searchRun++;
  searching = false;
  if (!selectSearch) return;
  selectSearch = '';
  ontyping?.('');
 };

 // refocus: closed from the keyboard or by a pick. A list that held the focus would drop it on
 // the page as it goes, so the field takes it back.
 const close = (refocus = false) => {
  if (!expanded) return;
  if (refocus && document.getElementById(listboxId)?.contains(document.activeElement)) element?.focus();
  expanded = false;
  pressOpened = false;
  clearSearch();
  if (keyOf(selectedOptions) !== atOpen) report();
 };

 // A list that goes away while open (its panel unmounts) still saves what was picked in it.
 onDestroy(() => close());

 const search = () => {
  open();
  if (!ontyping) return;
  if (typingDebounce) clearTimeout(typingDebounce);
  const run = ++searchRun;
  searching = !!selectSearch.trim();
  typingDebounce = setTimeout(async () => {
   await ontyping?.(selectSearch);
   if (run === searchRun) searching = false;
  }, 500);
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
  } else if (isSelected(opt)) {
   selectedOptions = selectedOptions.filter((s) =>
    typeof opt === 'string' ? s !== opt : typeof s === 'string' || (s as any).id !== (opt as any).id
   );
  } else {
   selectedOptions = [...selectedOptions, opt as TOption];
  }
  clearSearch();

  // One pick is final: the list closes and the pick is reported at once. A selection of
  // several is reported when its list closes; a chip removed while it is closed, at once.
  if (single) close(true);
  else if (!expanded) report();
 };

 const collapseKeys = ['Escape', 'Tab', 'Enter'];

 // Set when a press on the search field opened the list. Focusing the field can move the page
 // below lg (the Views bar hides), so the click of that press may land elsewhere; it is ignored.
 let pressOpened = false;

 const clickWindow = (
  e: (MouseEvent | KeyboardEvent) & { currentTarget: (EventTarget & Window) | HTMLDivElement }
 ) => {
  if (!expanded) return;
  if (!('key' in e) && pressOpened) {
   pressOpened = false;
   return;
  }
  if ('key' in e && !collapseKeys.includes(e.key)) return;
  // Inside, a click and Enter belong to the selector itself. Escape and Tab close it from
  // anywhere. A target that has just left the page (a removed chip) was inside.
  const target = e.target as Node;
  const inside = !target.isConnected || !!root?.contains(target);
  const leaving = 'key' in e && e.key !== 'Enter';
  if (inside && !leaving) return;
  close('key' in e && e.key === 'Escape');
 };

 const toggle = () => (expanded ? close() : open());

 // Only an empty search field that a visible label names drops the label as its placeholder:
 // the label would show twice.
 const labelled = $derived(!!(element as HTMLInputElement | null)?.labels?.length);
</script>

<svelte:window onclick={clickWindow} onkeydown={clickWindow} />

<div bind:this={root} class={clsx('relative w-full', className)}>
 <!-- Carries the value for a form's required check only; never focused or announced. -->
 <input
  type="text"
  {required}
  value={selectedOptions.length ? JSON.stringify(selectedOptions) : ''}
  class="sr-only"
  name={id}
  tabindex="-1"
  aria-hidden="true"
 />
 {#if searchable}
  <!-- The whole box reads as one input: a tap on the search field opens the list, a tap
       anywhere else in it (a chosen value, a chip, the chevron) opens or closes it. Only a
       chip's remove button does something else. Keyboard users reach the field directly. -->
  <div
   class="input-base border-solid relative flex cursor-text flex-row flex-wrap items-center gap-1 pr-8 focus-within:border-accent focus-within:ring-1 focus-within:ring-accent"
   class:one-line={single}
   role="presentation"
   onmousedown={(e) => {
    // A tap beside the field keeps the focus (and the phone keyboard) where it is. A press on
    // the field opens the list at once, before its focus can shift the layout under the finger.
    if (e.target !== element) e.preventDefault();
    else if (!expanded) {
     open();
     pressOpened = true;
    }
   }}
   onclick={(e) => {
    if (pressOpened) {
     pressOpened = false;
     element?.focus();
     return;
    }
    if ((e.target as HTMLElement).closest('button')) return;
    element?.focus();
    // From lg up a second click anywhere on the box closes it, unless it places the caret in a
    // typed search. Below lg a tap on the field only opens (the phone keyboard stays up).
    if (e.target === element && (selectSearch || matchMedia('(max-width: 1023.98px)').matches)) open();
    else toggle();
   }}
  >
   {#if selectedOptions.length}
    <!-- From lg up a typed filter hides a single value, so the two do not read as one string. -->
    <div
     id="{id}-value"
     class="value flex flex-row flex-wrap gap-1 items-center"
     class:typed={single && !!selectSearch}
    >
     {#each selectedOptions as opt, j (j)}
      <SelectedOption {single} {optionClick} {opt} />
     {/each}
    </div>
   {/if}

   <input
    bind:this={element}
    bind:value={selectSearch}
    oninput={search}
    onkeydown={(e) => {
     // Backspace in an empty search removes the last chip, the same way as its x.
     if (e.key === 'Backspace' && !single && !selectSearch && selectedOptions.length) {
      e.preventDefault();
      optionClick(selectedOptions[selectedOptions.length - 1]);
      return;
     }
     // The search field keeps the focus, so it passes the keys that move through the list on.
     if (expanded && ['ArrowDown', 'ArrowUp', 'Enter'].includes(e.key)) {
      list?.key(e);
      return;
     }
     if (e.key === 'Enter' || e.key === 'ArrowDown') {
      e.preventDefault();
      open();
     }
    }}
    role="combobox"
    tabindex="0"
    class="flex-1 min-w-16 cursor-text bg-transparent border-none p-0 text-left text-paper placeholder:text-paper-faint focus:outline-none"
    aria-label={label}
    aria-describedby={single && selectedOptions.length ? `${id}-value` : undefined}
    aria-expanded={expanded}
    aria-haspopup="listbox"
    aria-controls={listboxId}
    aria-activedescendant={expanded ? `${listboxId}-${active}` : undefined}
    autocomplete="off"
    placeholder={selectedOptions.length ? undefined : labelled ? 'Not set' : label}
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
   onclick={(e) => {
    if (!(e.target as HTMLElement).closest('button')) toggle();
   }}
   onkeydown={(e) =>
    e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ') ? toggle() : undefined}
   role="combobox"
   tabindex="0"
   class="input-base border-solid relative min-h-10 cursor-pointer pr-8 text-left"
   aria-label={label}
   aria-expanded={expanded}
   aria-haspopup="listbox"
   aria-controls={listboxId}
   {id}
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
   {searching}
   hint={hint ?? (type === 'User' ? 'Type a name or paste an ID' : null)}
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

<style>
 @media (min-width: 1024px) {
  .one-line {
   flex-wrap: nowrap;
  }

  .one-line .value {
   min-width: 0;
  }

  .typed {
   display: none;
  }
 }
</style>
