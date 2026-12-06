<script lang="ts">
 import { onMount, type Snippet } from 'svelte';
 import { fade, fly } from 'svelte/transition';
 import clsx from 'clsx';

 interface LazyLoadProps {
  threshold?: number;
  rootMargin?: string;
  placeholder?: Snippet;
  children: Snippet;
  /** 'scale' is legacy — it maps to fade (scale transitions are banned by DESIGN.md §4). */
  transition?: 'fade' | 'fly' | 'scale' | 'none';
  duration?: number;
  delay?: number;
  once?: boolean;
  class?: string;
 }

 const {
  threshold = 0.1,
  rootMargin = '50px',
  placeholder,
  children,
  transition = 'fade',
  duration = 240,
  delay = 0,
  once = true,
  class: className = ''
 }: LazyLoadProps = $props();

 let container = $state<HTMLDivElement>();
 let isVisible = $state(false);
 let hasBeenVisible = $state(false);
 let observer: IntersectionObserver | null = null;

 onMount(() => {
  if (!container) return;

  observer = new IntersectionObserver(
   (entries) => {
    entries.forEach((entry) => {
     if (entry.isIntersecting) {
      isVisible = true;
      hasBeenVisible = true;

      // If once is true, disconnect observer after first load
      if (once && observer) {
       observer.disconnect();
       observer = null;
      }
     } else if (!once) {
      isVisible = false;
     }
    });
   },
   {
    threshold,
    rootMargin
   }
  );

  observer.observe(container);

  return () => {
   if (observer) {
    observer.disconnect();
    observer = null;
   }
  };
 });

 const getTransition = (node: HTMLElement) => {
  switch (transition) {
   case 'fly':
    return fly(node, { y: 4, duration, delay });
   case 'scale':
   case 'fade':
   default:
    return fade(node, { duration, delay });
  }
 };
</script>

<div bind:this={container} class={clsx('min-h-[1px]', className)}>
 {#if !hasBeenVisible && placeholder}
  <div class="bg-plate-2 rounded-md">
   {@render placeholder()}
  </div>
 {/if}

 {#if hasBeenVisible || !placeholder}
  {#if transition !== 'none' && isVisible}
   <div transition:getTransition>
    {@render children()}
   </div>
  {:else if transition === 'none' && (isVisible || hasBeenVisible)}
   {@render children()}
  {/if}
 {/if}
</div>
