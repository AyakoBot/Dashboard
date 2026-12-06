<script lang="ts">
 import { type Snippet } from 'svelte';
 import clsx from 'clsx';

 interface CardProps {
  children: Snippet;
  title?: string;
  description?: string;
  variant?: 'default' | 'glass' | 'gradient' | 'outlined';
  padding?: 'none' | 'sm' | 'md' | 'lg' | 'xl';
  hoverable?: boolean;
  clickable?: boolean;
  class?: string;
  onclick?: () => void;
  ariaLabel?: string;
  ariaDescribedby?: string;
  role?: string;
 }

 const {
  children,
  title = '',
  description = '',
  variant = 'default',
  padding = 'md',
  hoverable = false,
  clickable = false,
  class: className = '',
  onclick,
  ariaLabel = '',
  ariaDescribedby = '',
  role = ''
 }: CardProps = $props();

 const handleClick = () => {
  if (clickable && onclick) onclick();
 };

 const cardId = $derived(title ? `card-${title.toLowerCase().replace(/\s+/g, '-')}` : undefined);
 const descriptionId = $derived(description && cardId ? `${cardId}-description` : undefined);
</script>

{#snippet inner()}
 {#if title || description}
  <div class="px-5 pt-5 pb-4 border-b border-line">
   {#if title}
    <h3 class="text-lg font-600 text-paper" id="{cardId}-title">
     {title}
    </h3>
   {/if}
   {#if description}
    <p id={descriptionId} class="mt-1 text-sm text-paper-dim">
     {description}
    </p>
   {/if}
  </div>
 {/if}

 <div
  class={clsx(
   padding === 'none' && 'p-0',
   padding === 'sm' && 'p-3',
   padding === 'md' && 'p-5',
   padding === 'lg' && 'p-7',
   padding === 'xl' && 'p-9'
  )}
 >
  {@render children()}
 </div>
{/snippet}

<!-- ponytail: legacy default/glass/gradient variants all collapse to the flat panel.
     Class literals stay inline: @unocss/svelte-scoped only extracts from the attribute. -->
{#if clickable}
 <button
  class={clsx(
   variant === 'outlined' ? 'bg-transparent border border-line-strong rounded-lg' : 'panel',
   'transition-colors duration-120 ease-out',
   hoverable && 'hover:bg-plate-2',
   'w-full text-left cursor-pointer focus-ring active:translate-y-[0.5px]',
   className
  )}
  id={cardId}
  onclick={handleClick}
  type="button"
  aria-label={ariaLabel || (title ? `${title} card` : undefined)}
  aria-describedby={ariaDescribedby || descriptionId || undefined}
 >
  {@render inner()}
 </button>
{:else}
 <div
  class={clsx(
   variant === 'outlined' ? 'bg-transparent border border-line-strong rounded-lg' : 'panel',
   'transition-colors duration-120 ease-out',
   hoverable && 'hover:bg-plate-2',
   className
  )}
  id={cardId}
  role={role || undefined}
  aria-label={ariaLabel || undefined}
  aria-describedby={ariaDescribedby || descriptionId || undefined}
 >
  {@render inner()}
 </div>
{/if}
