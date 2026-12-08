<script lang="ts">
 import { untrack } from 'svelte';
 import { prefersReducedMotion } from 'svelte/motion';
 import { fly } from 'svelte/transition';
 import Option from './Option.svelte';
 import type { RChannel, RRole, RUser } from '@ayako/utility';
 type TOption = RUser | RChannel | RRole | string;

 let {
  expanded,
  options,
  single,
  required,
  selectedOptions,
  optionClick,
  selectSearch,
  listboxId,
  focusList = true,
  searching = false,
  hint = null,
  activeIndex = $bindable(0)
 }: {
  expanded: boolean;
  options: TOption[];
  single: boolean;
  required: boolean;
  selectedOptions: TOption[];
  optionClick: (opt: TOption) => void;
  selectSearch: string;
  listboxId: string;
  /** Off where a search field above the list keeps the focus and passes its keys on. */
  focusList?: boolean;
  /** A search started by typing has not answered yet. */
  searching?: boolean;
  /** Shown in an empty list before anything is typed. */
  hint?: string | null;
  activeIndex?: number;
 } = $props();

 let listboxElement: HTMLDivElement | null = $state(null);

 // Narrows by what an option shows: a role's or channel's name, a string's label (the part
 // after "|||" when it carries a value). Members are searched by the server, so they pass.
 const shown = (o: TOption) =>
  typeof o === 'string' ? (o.split('|||')[1] ?? o) : 'name' in o ? (o.name ?? '') : null;
 const filter = (o: TOption) => {
  const text = shown(o);
  return text === null || text.toLowerCase().includes(selectSearch.trim().toLowerCase());
 };

 // "Clear selection" leads the list only when there was something to clear as it opened, so rows
 // do not move under the finger while several are picked.
 let clearRow = $state(false);
 const filteredOptions = $derived(
  clearRow ? ['Clear selection', ...options.filter(filter)] : options.filter(filter)
 );

 const handleKeyDown = (e: KeyboardEvent) => {
  if (!expanded) return;

  switch (e.key) {
   case 'ArrowDown':
    e.preventDefault();
    activeIndex = Math.min(activeIndex + 1, filteredOptions.length - 1);
    break;
   case 'ArrowUp':
    e.preventDefault();
    activeIndex = Math.max(activeIndex - 1, 0);
    break;
   case 'Home':
    e.preventDefault();
    activeIndex = 0;
    break;
   case 'End':
    e.preventDefault();
    activeIndex = filteredOptions.length - 1;
    break;
   case 'Enter':
   case ' ':
    e.preventDefault();
    if (filteredOptions[activeIndex]) {
     optionClick(filteredOptions[activeIndex]);
    }
    break;
  }
 };

 /** Key handling for a search field that keeps the focus. */
 export const key = (e: KeyboardEvent) => handleKeyDown(e);

 $effect(() => {
  if (expanded) {
   clearRow = untrack(() => !required && selectedOptions.length > 0);
   activeIndex = 0;
   if (focusList) listboxElement?.focus();
  }
 });

 // On a phone the list opens low on the screen: bring all of it into view, also as it narrows.
 $effect(() => {
  void filteredOptions.length;
  if (expanded && listboxElement && matchMedia('(max-width: 1023.98px)').matches) {
   listboxElement.scrollIntoView({ block: 'nearest' });
  }
 });

 // A narrowed list starts at its first hit again: past "Clear selection" once something is typed.
 $effect(() => {
  activeIndex = selectSearch.trim() && clearRow && options.some(filter) ? 1 : 0;
 });
</script>

{#if expanded}
 <div
  bind:this={listboxElement}
  role="listbox"
  id={listboxId}
  class="panel-2 shadow-overlay absolute top-full left-0 z-100 mt-1 w-full max-h-64 overflow-y-auto select-none scroll-mb-3"
  onkeydown={handleKeyDown}
  onmousedown={(e) => e.preventDefault()}
  tabindex="-1"
  aria-activedescendant={`${listboxId}-${activeIndex}`}
  transition:fly={{ y: 4, duration: prefersReducedMotion.current ? 0 : 180 }}
 >
  {#if searching}
   <p class="px-3 py-2 text-sm text-paper-faint">Searching</p>
  {:else if selectSearch.trim() && !options.some(filter)}
   <p class="px-3 py-2 text-sm text-paper-faint">No match.</p>
  {:else if hint && !selectSearch.trim() && !options.length}
   <p class="px-3 py-2 text-sm text-paper-faint">{hint}</p>
  {/if}
  {#each filteredOptions as opt, i (i)}
   <Option
    id={`${listboxId}-${i}`}
    opt={opt as TOption}
    {single}
    {selectedOptions}
    {optionClick}
    isActive={i === activeIndex}
   />
  {/each}
 </div>
{/if}
