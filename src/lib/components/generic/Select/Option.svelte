<script lang="ts">
 import type { RChannel, RRole, RUser } from '@ayako/utility';
 import clsx from 'clsx';
 import OptionDisplay from './OptionDisplay.svelte';

 const {
  optionClick,
  opt,
  single,
  selectedOptions,
  id,
  isActive = false,
  onhover
 }: {
  id: string;
  selectedOptions: (string | RUser | RRole | RChannel)[];
  opt: string | RUser | RRole | RChannel;
  single: boolean;
  optionClick: (opt: string | RUser | RRole | RChannel) => void;
  isActive?: boolean;
  /** A mouse moved over the row: it becomes the active one, so there is one highlight. */
  onhover?: () => void;
 } = $props();
 const clear = $derived(opt === 'Clear selection');

 const isSelected = $derived.by(() => {
  if (typeof opt === 'string') {
   return selectedOptions.includes(opt);
  }

  const optId = (opt as any).id;
  return selectedOptions.some((s) => typeof s !== 'string' && (s as any).id === optId);
 });
</script>

<div
 {id}
 onclick={() => optionClick(opt)}
 onpointermove={(e) => (e.pointerType === 'mouse' ? onhover?.() : undefined)}
 onkeydown={(e) => (e.key === 'Enter' ? optionClick(opt) : undefined)}
 role="option"
 tabindex="-1"
 class={clsx(
  'opt relative flex min-h-11 cursor-pointer items-center px-3 py-2 pr-9 text-left text-sm transition-colors duration-120',
  isActive && 'bg-plate-3',
  isSelected ? 'text-accent' : clear ? 'text-paper-faint' : 'text-paper'
 )}
 aria-selected={isSelected}
>
 <span class="min-w-0 flex-1">
  <OptionDisplay option={opt} />
 </span>
 {#if !single}
  <div class="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none">
   {#if isSelected && !clear}
    <span class="i-tabler-checkbox select-none block" aria-hidden="true"></span>
   {:else if !clear}
    <span class="i-tabler-square-dashed select-none block" aria-hidden="true"></span>
   {/if}
  </div>
 {:else if isSelected}
  <div class="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none">
   <span class="i-tabler-circle-check select-none block" aria-hidden="true"></span>
  </div>
 {/if}
</div>

<style>
 /* A mouse makes its row the active one; a finger keeps the hover look it always had. */
 @media (hover: none) {
  .opt:hover {
   background: var(--plate-3);
  }
 }
</style>
