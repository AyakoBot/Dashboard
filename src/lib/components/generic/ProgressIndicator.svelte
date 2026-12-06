<script lang="ts">
 import clsx from 'clsx';
 import { onMount } from 'svelte';

 interface ProgressIndicatorProps {
  value?: number;
  max?: number;
  variant?: 'linear' | 'circular' | 'dots' | 'skeleton';
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  color?: 'primary' | 'success' | 'warning' | 'danger' | 'info';
  indeterminate?: boolean;
  showLabel?: boolean;
  label?: string;
  class?: string;
 }

 const {
  value = 0,
  max = 100,
  variant = 'linear',
  size = 'md',
  color = 'primary',
  indeterminate = false,
  showLabel = false,
  label = '',
  class: className = ''
 }: ProgressIndicatorProps = $props();

 const percentage = $derived(Math.min((value / max) * 100, 100));
 let mounted = $state(false);

 onMount(() => {
  // Trigger the fill-from-zero animation after mount
  requestAnimationFrame(() => {
   mounted = true;
  });
 });

</script>

<div class={clsx('progress-indicator', className)}>
 {#if variant === 'linear'}
  <!-- Linear progress bar -->
  <div class="w-full">
   {#if label || showLabel}
    <div class="flex justify-between items-center mb-2">
     <span class={clsx('text-paper-dim', size === 'xs' && 'text-xs', size === 'sm' && 'text-sm', size === 'md' && 'text-base', size === 'lg' && 'text-lg', size === 'xl' && 'text-xl')}>
      {label || 'Progress'}
     </span>
     {#if showLabel && !indeterminate}
      <span class={clsx('text-paper-faint font-mono', size === 'xs' && 'text-xs', size === 'sm' && 'text-sm', size === 'md' && 'text-base', size === 'lg' && 'text-lg', size === 'xl' && 'text-xl')}>
       {percentage.toFixed(0)}%
      </span>
     {/if}
    </div>
   {/if}

   <div
    class={clsx(
     'w-full rounded-full overflow-hidden bg-plate-3',
     size === 'xs' && 'h-1',
     size === 'sm' && 'h-1.5',
     size === 'md' && 'h-2',
     size === 'lg' && 'h-3',
     size === 'xl' && 'h-4'
    )}
    role="progressbar"
    aria-valuenow={indeterminate ? undefined : value}
    aria-valuemin={0}
    aria-valuemax={max}
   >
    {#if indeterminate}
     <div
      class={clsx(
     'animate-indeterminate h-full rounded-full',
       color === 'primary' && 'bg-accent',
       color === 'success' && 'bg-success',
       color === 'warning' && 'bg-warning',
       color === 'danger' && 'bg-danger',
       color === 'info' && 'bg-info'
      )}
     ></div>
    {:else}
     <div
      class={clsx(
     'h-full rounded-full relative overflow-hidden transition-all duration-240 ease-out',
       color === 'primary' && 'bg-accent',
       color === 'success' && 'bg-success',
       color === 'warning' && 'bg-warning',
       color === 'danger' && 'bg-danger',
       color === 'info' && 'bg-info'
      )}
      style="width: {mounted ? percentage : 0}%"
     >
      <div class="progress-shimmer"></div>
     </div>
    {/if}
   </div>
  </div>
 {:else if variant === 'circular'}
  <!-- Circular progress -->
  <div class="relative inline-flex items-center justify-center">
   {#if size === 'xs'}
    {@const radius = 8}
    {@const circumference = 2 * Math.PI * radius}
    <svg class="w-5 h-5 transform -rotate-90">
     <circle
      cx="10"
      cy="10"
      r={radius}
      stroke="currentColor"
      stroke-width="2"
      fill="none"
      class="text-plate-3"
     />
     <circle
      cx="10"
      cy="10"
      r={radius}
      stroke="currentColor"
      stroke-width="2"
      fill="none"
      class={clsx(
     'transition-all duration-240 ease-out',
       color === 'primary' && 'text-accent',
       color === 'success' && 'text-success',
       color === 'warning' && 'text-warning',
       color === 'danger' && 'text-danger',
       color === 'info' && 'text-info'
      )}
      class:animate-spin={indeterminate}
      stroke-dasharray={circumference}
      stroke-dashoffset={indeterminate
       ? circumference * 0.75
       : circumference - (percentage / 100) * circumference}
      stroke-linecap="round"
     />
    </svg>
   {:else if size === 'sm'}
    {@const radius = 12}
    {@const circumference = 2 * Math.PI * radius}
    <svg class="w-8 h-8 transform -rotate-90">
     <circle
      cx="16"
      cy="16"
      r={radius}
      stroke="currentColor"
      stroke-width="2"
      fill="none"
      class="text-plate-3"
     />
     <circle
      cx="16"
      cy="16"
      r={radius}
      stroke="currentColor"
      stroke-width="2"
      fill="none"
      class={clsx(
     'transition-all duration-240 ease-out',
       color === 'primary' && 'text-accent',
       color === 'success' && 'text-success',
       color === 'warning' && 'text-warning',
       color === 'danger' && 'text-danger',
       color === 'info' && 'text-info'
      )}
      class:animate-spin={indeterminate}
      stroke-dasharray={circumference}
      stroke-dashoffset={indeterminate
       ? circumference * 0.75
       : circumference - (percentage / 100) * circumference}
      stroke-linecap="round"
     />
    </svg>
   {:else}
    {@const radius = 20}
    {@const circumference = 2 * Math.PI * radius}
    <svg class="w-12 h-12 transform -rotate-90">
     <circle
      cx="24"
      cy="24"
      r={radius}
      stroke="currentColor"
      stroke-width="3"
      fill="none"
      class="text-plate-3"
     />
     <circle
      cx="24"
      cy="24"
      r={radius}
      stroke="currentColor"
      stroke-width="3"
      fill="none"
      class={clsx(
     'transition-all duration-240 ease-out',
       color === 'primary' && 'text-accent',
       color === 'success' && 'text-success',
       color === 'warning' && 'text-warning',
       color === 'danger' && 'text-danger',
       color === 'info' && 'text-info'
      )}
      class:animate-spin={indeterminate}
      stroke-dasharray={circumference}
      stroke-dashoffset={indeterminate
       ? circumference * 0.75
       : circumference - (percentage / 100) * circumference}
      stroke-linecap="round"
     />
    </svg>
   {/if}

   {#if showLabel && !indeterminate}
    <span class={clsx('absolute font-mono text-paper-dim', size === 'xs' && 'text-xs', size === 'sm' && 'text-sm', size === 'md' && 'text-base', size === 'lg' && 'text-lg', size === 'xl' && 'text-xl')}>
     {percentage.toFixed(0)}%
    </span>
   {/if}
  </div>
 {:else if variant === 'dots'}
  <!-- Loading dots -->
  <div class="flex gap-1.5">
   {#each [0, 1, 2] as i (i)}
    <div
     class={clsx(
     'progress-dot rounded-full',
      color === 'primary' && 'bg-accent',
      color === 'success' && 'bg-success',
      color === 'warning' && 'bg-warning',
      color === 'danger' && 'bg-danger',
      color === 'info' && 'bg-info',
      size === 'xs' && 'w-1.5 h-1.5',
      size === 'sm' && 'w-2 h-2',
      size === 'md' && 'w-2.5 h-2.5',
      size === 'lg' && 'w-3 h-3',
      size === 'xl' && 'w-4 h-4'
     )}
     style="animation-delay: {i * 150}ms"
    ></div>
   {/each}
  </div>
 {:else if variant === 'skeleton'}
  <!-- Skeleton loading -->
  <div
   class={clsx(
     'skeleton-shimmer rounded-md bg-plate-2',
    size === 'xs' && 'h-4',
    size === 'sm' && 'h-6',
    size === 'md' && 'h-8',
    size === 'lg' && 'h-12',
    size === 'xl' && 'h-16',
    className
   )}
  ></div>
 {/if}
</div>

<style>
 @keyframes indeterminate {
  0% {
   transform: translateX(-100%);
  }
  100% {
   transform: translateX(400%);
  }
 }

 .animate-indeterminate {
  animation: indeterminate 1.5s ease-in-out infinite;
  width: 30%;
 }

 @keyframes progress-sweep {
  0% {
   transform: translateX(-100%);
  }
  100% {
   transform: translateX(100%);
  }
 }

 .progress-shimmer {
  position: absolute;
  inset: 0;
  /* paper at 8% — subtle sweep highlight, DESIGN.md §1 token via main.css custom property */
  background: linear-gradient(
   90deg,
   transparent,
   color-mix(in srgb, var(--paper) 8%, transparent),
   transparent
  );
  animation: progress-sweep 2s ease-out infinite;
 }

 @keyframes dot-fade {
  0%,
  100% {
   opacity: 0.35;
  }
  50% {
   opacity: 1;
  }
 }

 .progress-dot {
  animation: dot-fade 1s ease-in-out infinite;
 }

 @keyframes skeleton-sweep {
  0% {
   background-position: 200% 0;
  }
  100% {
   background-position: -200% 0;
  }
 }

 .skeleton-shimmer {
  /* Linear sweep between plate-2 and plate-3 — DESIGN.md §1 tokens via main.css custom properties */
  background-image: linear-gradient(90deg, var(--plate-2) 25%, var(--plate-3) 50%, var(--plate-2) 75%);
  background-size: 200% 100%;
  animation: skeleton-sweep 1.6s ease-out infinite;
 }

 @media (prefers-reduced-motion: reduce) {
  .animate-indeterminate,
  .progress-shimmer,
  .progress-dot,
  .skeleton-shimmer,
  .animate-spin {
   animation: none;
  }
 }
</style>
