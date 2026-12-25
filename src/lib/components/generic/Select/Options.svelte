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
 // While a search runs the list is empty: the rows still held answer the text typed before, and
 // Enter would pick one of them.
 const filteredOptions = $derived(
  searching ? [] : clearRow ? ['Clear selection', ...options.filter(filter)] : options.filter(filter)
 );

 const handleKeyDown = (e: KeyboardEvent) => {
  if (!expanded) return;

  switch (e.key) {
   case 'ArrowDown':
    e.preventDefault();
    activeIndex = Math.max(0, Math.min(activeIndex + 1, filteredOptions.length - 1));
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
    activeIndex = Math.max(0, filteredOptions.length - 1);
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
   decided = false;
   up = false;
   if (focusList) listboxElement?.focus();
  }
 });

 const mobile = () => matchMedia('(max-width: 1023.98px)').matches;

 // On a phone the list opens low on the screen: bring all of it into view, also as it narrows.
 // From lg up it opens upward when it does not fit below but fits above, so the field stays put.
 let decided = false;
 let up = $state(false);
 let lift = $state(0);
 $effect(() => {
  void filteredOptions.length;
  if (!expanded || !listboxElement) return;
  if (mobile()) {
   listboxElement.scrollIntoView({ block: 'nearest' });
   return;
  }
  // Chips picked while it is open can make the field taller.
  void selectedOptions.length;
  // The list hangs from a wrapper right below the field.
  const field = listboxElement.parentElement?.previousElementSibling?.getBoundingClientRect();
  if (!field) return;
  lift = field.height + 4;
  if (!decided) {
   decided = true;
   const height = listboxElement.offsetHeight + 4;
   up = innerHeight - field.bottom < height && field.top >= height;
  }
  if (!untrack(() => up)) listboxElement.scrollIntoView({ block: 'nearest' });
 });

 const picked = (o: TOption) =>
  typeof o === 'string'
   ? selectedOptions.includes(o)
   : selectedOptions.some((s) => typeof s !== 'string' && (s as any).id === (o as any).id);

 // The list starts on the current value, so Enter right after opening keeps it. Otherwise, and
 // once something is typed, on the first real option: past "Clear selection".
 $effect(() => {
  if (!expanded) return;
  const rows = filteredOptions;
  const lead = clearRow;
  const hit = selectSearch.trim()
   ? -1
   : untrack(() => rows.findIndex((o, i) => !(lead && i === 0) && picked(o)));
  activeIndex = hit >= 0 ? hit : lead && rows.length > 1 ? 1 : 0;
 });

 // The active row is kept in view when the keys or the opening move it, never when the pointer
 // does, so hovering a half-visible row does not creep the list.
 let byPointer = false;
 const hover = (i: number) => {
  if (i === activeIndex) return;
  byPointer = true;
  activeIndex = i;
 };
 $effect(() => {
  const row = listboxElement?.querySelector<HTMLElement>(`[id="${listboxId}-${activeIndex}"]`);
  if (byPointer) {
   byPointer = false;
   return;
  }
  if (!row || !listboxElement) return;
  if (mobile()) {
   row.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
   return;
  }
  // Only the list scrolls: scrolling the page would move the field from under the pointer.
  const box = listboxElement;
  if (row.offsetTop < box.scrollTop) box.scrollTop = row.offsetTop;
  else if (row.offsetTop + row.offsetHeight > box.scrollTop + box.clientHeight)
   box.scrollTop = row.offsetTop + row.offsetHeight - box.clientHeight;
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
  style:top={up ? 'auto' : undefined}
  style:bottom={up ? `${lift}px` : undefined}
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
    onhover={() => hover(i)}
   />
  {/each}
 </div>
{/if}
