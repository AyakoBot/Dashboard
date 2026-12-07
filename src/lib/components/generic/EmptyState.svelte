<script lang="ts">
 import Sprig from '$lib/components/design/Sprig.svelte';
 import { fade } from 'svelte/transition';
 import clsx from 'clsx';
 import type { Snippet } from 'svelte';

 interface EmptyStateProps {
  icon?: string;
  title: string;
  description?: string;
  actionLabel?: string;
  actionIcon?: string;
  onAction?: () => void;
  secondaryActionLabel?: string;
  onSecondaryAction?: () => void;
  variant?: 'default' | 'compact' | 'centered';
  illustration?: 'empty' | 'error' | 'search' | 'connection' | 'maintenance';
  children?: Snippet;
 }

 const {
  icon,
  title,
  description,
  actionLabel,
  actionIcon,
  onAction,
  secondaryActionLabel,
  onSecondaryAction,
  variant = 'default',
  illustration,
  children
 }: EmptyStateProps = $props();

 const getIllustrationIcon = (): string => {
  switch (illustration) {
   case 'empty':
    return 'i-tabler-inbox';
   case 'error':
    return 'i-tabler-alert-triangle';
   case 'search':
    return 'i-tabler-search-off';
   case 'connection':
    return 'i-tabler-wifi-off';
   case 'maintenance':
    return 'i-tabler-tool';
   default:
    return icon || 'i-tabler-package-off';
  }
 };

 const illustrationIcon = $derived(getIllustrationIcon());
</script>

<div
 class={clsx(
  'flex flex-col items-center justify-center text-center',
  variant === 'default' && 'py-16 px-8',
  variant === 'compact' && 'py-8 px-4',
  variant === 'centered' && 'min-h-64 p-8'
 )}
 transition:fade={{ duration: 180 }}
>
 <!-- Icon tile -->
 {#if illustration === 'empty'}
  <Sprig size={56} />
 {:else}
  <div class="w-12 h-12 rounded-md bg-plate-2 border border-line flex items-center justify-center">
   <span class={clsx(illustrationIcon, 'text-xl text-paper-dim')} aria-hidden="true"></span>
  </div>
 {/if}

 <!-- Text content -->
 <div class="mt-5 max-w-prose">
  <h3 class={clsx('font-600 text-paper', variant === 'compact' ? 'text-base' : 'text-lg')}>
   {title}
  </h3>

  {#if description}
   <p class="mt-1 text-sm text-paper-dim max-w-prose">
    {description}
   </p>
  {/if}
 </div>

 <!-- Actions -->
 {#if actionLabel || secondaryActionLabel}
  <div class="flex flex-col sm:flex-row items-center gap-3 mt-6">
   {#if actionLabel && onAction}
    <button onclick={onAction} class="btn-primary px-4 py-2 text-sm">
     {#if actionIcon}
      <span class={actionIcon} aria-hidden="true"></span>
     {/if}
     {actionLabel}
    </button>
   {/if}

   {#if secondaryActionLabel && onSecondaryAction}
    <button onclick={onSecondaryAction} class="btn-ghost px-4 py-2 text-sm">
     {secondaryActionLabel}
    </button>
   {/if}
  </div>
 {/if}

 <!-- Additional content slot -->
 {#if children}
  <div class="mt-6">
   {@render children()}
  </div>
 {/if}


</div>
