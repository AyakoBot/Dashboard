<script lang="ts">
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
 <div class="w-12 h-12 rounded-md bg-plate-2 border border-line flex items-center justify-center">
  <span class={clsx(illustrationIcon, 'text-xl text-paper-dim')} aria-hidden="true"></span>
 </div>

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

 <!-- Quick tip -->
 {#if variant === 'default'}
  <p class="mt-10 text-xs text-paper-faint max-w-prose">
   Quick tip:
   {#if illustration === 'empty'}
    Start by creating your first item using the button above.
   {:else if illustration === 'search'}
    Try adjusting your search filters or search for something else.
   {:else if illustration === 'connection'}
    Check your internet connection and try refreshing the page.
   {:else if illustration === 'error'}
    If this problem persists, please contact support.
   {:else}
    Need help? Check out our documentation or contact support.
   {/if}
  </p>
 {/if}
</div>
