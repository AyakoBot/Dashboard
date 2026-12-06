<script lang="ts">
 import type { RChannel, RRole, RUser } from '@ayako/utility';
 import clsx from 'clsx';
 import OptionDisplay from './OptionDisplay.svelte';

 const {
  optionClick,
  required,
  opt,
  single,
  selectedOptions,
  i,
  isActive = false
 }: {
  i: number;
  selectedOptions: (string | RUser | RRole | RChannel)[];
  required: boolean;
  opt: string | RUser | RRole | RChannel;
  single: boolean;
  optionClick: (opt: string | RUser | RRole | RChannel) => void;
  isActive?: boolean;
 } = $props();

 let element: HTMLDivElement | null = $state(null);

 const isSelected = $derived.by(() => {
  if (typeof opt === 'string') {
   return selectedOptions.includes(opt);
  }

  const optId = (opt as any).id;
  return selectedOptions.some((s) => typeof s !== 'string' && (s as any).id === optId);
 });

 $effect(() => {
  if (isActive && element) {
   element.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }
 });
</script>

<div
 bind:this={element}
 id={`option-${i}`}
 onclick={() => optionClick(opt)}
 onkeydown={(e) => (e.key === 'Enter' ? optionClick(opt) : undefined)}
 role="option"
 tabindex="-1"
 class={clsx(
  'relative flex min-h-11 cursor-pointer items-center px-3 py-2 pr-9 text-left text-sm transition-colors duration-120 hover:bg-plate-3',
  isActive && 'bg-plate-3',
  isSelected ? 'text-accent' : !required && !i ? 'text-paper-faint' : 'text-paper'
 )}
 aria-selected={isSelected}
>
 <span class="min-w-0 flex-1">
  <OptionDisplay option={opt} />
 </span>
 {#if !single}
  <div class="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none">
   {#if isSelected && (!!i || required)}
    <span class="i-tabler-checkbox select-none block" aria-hidden="true"></span>
   {:else if !!i || required}
    <span class="i-tabler-square-dashed select-none block" aria-hidden="true"></span>
   {/if}
  </div>
 {:else if isSelected}
  <div class="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none">
   <span class="i-tabler-circle-check select-none block" aria-hidden="true"></span>
  </div>
 {/if}
</div>
