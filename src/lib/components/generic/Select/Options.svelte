<script lang="ts">
 import { fly } from 'svelte/transition';
 import Option from './Option.svelte';
 import type { RChannel, RRole, RUser } from '@ayako/utility';
 type TOption = RUser | RChannel | RRole | string;

 const {
  expanded,
  options,
  single,
  required,
  selectedOptions,
  optionClick,
  selectSearch,
  listboxId
 }: {
  expanded: boolean;
  options: TOption[];
  single: boolean;
  required: boolean;
  selectedOptions: TOption[];
  optionClick: (opt: TOption) => void;
  selectSearch: string;
  listboxId: string;
 } = $props();

 let activeIndex = $state(0);
 let listboxElement: HTMLDivElement | null = $state(null);

 // Narrows by what an option shows: a role's or channel's name, a string's label (the part
 // after "|||" when it carries a value). Members are searched by the server, so they pass.
 const shown = (o: TOption) =>
  typeof o === 'string' ? (o.split('|||')[1] ?? o) : 'name' in o ? (o.name ?? '') : null;
 const filter = (o: TOption) => {
  const text = shown(o);
  return text === null || text.toLowerCase().includes(selectSearch.trim().toLowerCase());
 };

 const filteredOptions = $derived(
  required ? options.filter(filter) : ['Clear selection', ...options.filter(filter)]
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

 $effect(() => {
  if (expanded) {
   activeIndex = 0;
   listboxElement?.focus();
  }
 });

 // A narrowed list starts at its first hit again.
 $effect(() => {
  void selectSearch;
  activeIndex = 0;
 });
</script>

{#if expanded}
 <div
  bind:this={listboxElement}
  role="listbox"
  id={listboxId}
  class="panel-2 shadow-overlay absolute top-full left-0 z-100 mt-1 w-full max-h-64 overflow-y-auto select-none"
  onkeydown={handleKeyDown}
  tabindex="-1"
  aria-activedescendant={`option-${activeIndex}`}
  transition:fly={{ y: 4, duration: 180 }}
 >
  {#if selectSearch.trim() && !options.some(filter)}
   <p class="px-3 py-2 text-sm text-paper-faint">No match.</p>
  {/if}
  {#each filteredOptions as opt, i (i)}
   <Option
    {i}
    {required}
    opt={opt as TOption}
    {single}
    {selectedOptions}
    {optionClick}
    isActive={i === activeIndex}
   />
  {/each}
 </div>
{/if}
