<script lang="ts">
 import clsx from 'clsx';

 interface SkeletonProps {
  variant?: 'text' | 'circular' | 'rectangular' | 'card';
  width?: string;
  height?: string;
  lines?: number;
  animated?: boolean;
  class?: string;
 }

 const {
  variant = 'text',
  width = '100%',
  height = 'auto',
  lines = 1,
  animated = true,
  class: className
 }: SkeletonProps = $props();

 const getHeight = () => {
  if (height !== 'auto') return height;

  switch (variant) {
   case 'text':
    return '1.2em';
   case 'circular':
    return width;
   case 'rectangular':
    return '200px';
   case 'card':
    return '300px';
   default:
    return '1.2em';
  }
 };

</script>

{#if variant === 'text' && lines > 1}
 <div class="space-y-2">
  {#each Array(lines) as _, i (i)}
   <div
    class={clsx('bg-plate-2', variant === 'circular' ? 'rounded-full' : 'rounded-md', className)}
    class:skeleton-shimmer={animated}
    style="width: {i === lines - 1 ? '80%' : width}; height: {getHeight()};"
   ></div>
  {/each}
 </div>
{:else if variant === 'card'}
 <div class={clsx('panel p-5 space-y-4', className)} style="width: {width}; height: {getHeight()};">
  <div class="flex items-center space-x-4">
   <div
    class="bg-plate-2 rounded-full"
    class:skeleton-shimmer={animated}
    style="width: 48px; height: 48px;"
   ></div>
   <div class="flex-1 space-y-2">
    <div class={clsx('bg-plate-2', variant === 'circular' ? 'rounded-full' : 'rounded-md', className)} class:skeleton-shimmer={animated} style="width: 40%; height: 1.2em;"></div>
    <div class={clsx('bg-plate-2', variant === 'circular' ? 'rounded-full' : 'rounded-md', className)} class:skeleton-shimmer={animated} style="width: 60%; height: 1em;"></div>
   </div>
  </div>
  <div class="space-y-2">
   <div class={clsx('bg-plate-2', variant === 'circular' ? 'rounded-full' : 'rounded-md', className)} class:skeleton-shimmer={animated} style="width: 100%; height: 1em;"></div>
   <div class={clsx('bg-plate-2', variant === 'circular' ? 'rounded-full' : 'rounded-md', className)} class:skeleton-shimmer={animated} style="width: 100%; height: 1em;"></div>
   <div class={clsx('bg-plate-2', variant === 'circular' ? 'rounded-full' : 'rounded-md', className)} class:skeleton-shimmer={animated} style="width: 75%; height: 1em;"></div>
  </div>
  <div class={clsx('bg-plate-2', variant === 'circular' ? 'rounded-full' : 'rounded-md', className)} class:skeleton-shimmer={animated} style="width: 100%; height: 120px;"></div>
 </div>
{:else}
 <div
  class={clsx('bg-plate-2', variant === 'circular' ? 'rounded-full' : 'rounded-md', className)}
  class:skeleton-shimmer={animated}
  style="width: {width}; height: {getHeight()};"
 ></div>
{/if}

<style>
 .skeleton-shimmer {
  /* Linear sweep between plate-2 and plate-3 — DESIGN.md §1 tokens via main.css custom properties */
  background-image: linear-gradient(90deg, var(--plate-2) 25%, var(--plate-3) 50%, var(--plate-2) 75%);
  background-size: 200% 100%;
  animation: skeleton-sweep 1.6s ease-out infinite;
 }

 @keyframes skeleton-sweep {
  0% {
   background-position: 200% 0;
  }
  100% {
   background-position: -200% 0;
  }
 }

 @media (prefers-reduced-motion: reduce) {
  .skeleton-shimmer {
   animation: none;
  }
 }
</style>
