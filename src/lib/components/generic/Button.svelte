<script lang="ts">
 import { type Snippet } from 'svelte';
 import clsx from 'clsx';

 type EventVar = MouseEvent & {
  currentTarget: EventTarget & HTMLButtonElement;
 };

 type Variant =
  | 'primary'
  | 'secondary'
  | 'danger'
  | 'success'
  | 'warning'
  | 'info'
  | 'ghost'
  | 'glass'
  | 'link';

 type Size = 'xs' | 'sm' | 'md' | 'lg' | 'xl';
 type Width = 'fit' | 'full';

 interface ButtonProps {
  variant?: Variant;
  size?: Size;
  width?: Width;
  outlined?: boolean;
  loading?: boolean;
  disabled?: boolean;
  iconLeft?: string;
  iconRight?: string;
  /** Legacy prop, accepted but visually inert (Folio has no ripple). */
  ripple?: boolean;
  /** Legacy prop, accepted but visually inert (glow shadows are banned). */
  glow?: boolean;
  /** Legacy prop, accepted but visually inert (gradients are banned). */
  gradient?: boolean;
  onclick?: (e: EventVar) => void;
  children?: Snippet;
  ariaLabel?: string;
  ariaPressed?: boolean;
  ariaExpanded?: boolean;
  ariaControls?: string;
  ariaDescribedby?: string;
  type?: 'button' | 'submit' | 'reset';
 }

 const {
  variant = 'primary',
  size = 'md',
  width = 'fit',
  outlined = false,
  loading = false,
  disabled = false,
  iconLeft = '',
  iconRight = '',
  onclick,
  children,
  ariaLabel = '',
  ariaPressed = undefined,
  ariaExpanded = undefined,
  ariaControls = '',
  ariaDescribedby = '',
  type = 'button'
 }: ButtonProps = $props();

 // secondary + legacy glass + any unrecognized runtime value fall back to btn-secondary
 const isSecondary = $derived(
  !(['primary', 'danger', 'success', 'warning', 'info', 'ghost', 'link'] as Variant[]).includes(
   variant
  )
 );
</script>

<!--
 svelte-scoped: all class strings must be literals INSIDE this the clsx call in the class attribute
 expression (string args + object-literal keys). Script-block compositions are
 invisible to the compiler and produce zero CSS.
-->
<button
 class={clsx(
  'relative inline-flex items-center justify-center disabled:opacity-45 disabled:cursor-not-allowed',
  {
   'btn-primary': variant === 'primary' && !outlined,
   'btn-base border border-accent text-accent hover:bg-accent/10':
    variant === 'primary' && outlined,
   'btn-danger-solid': variant === 'danger' && !outlined,
   'btn-danger-quiet': variant === 'danger' && outlined,
   'btn-secondary text-success': variant === 'success',
   'btn-secondary text-warning': variant === 'warning',
   'btn-secondary text-info': variant === 'info',
   'btn-ghost': variant === 'ghost',
   'btn-link': variant === 'link',
   'btn-secondary': isSecondary,
   'h-7 px-2.5 text-xs': size === 'xs',
   'h-8 px-3 text-sm': size === 'sm',
   'h-9 px-4 text-sm': size === 'md',
   'h-11 px-5 text-base': size === 'lg',
   'h-12 px-6 text-base': size === 'xl',
   'w-full': width === 'full'
  }
 )}
 {disabled}
 {type}
 aria-label={ariaLabel || undefined}
 aria-pressed={ariaPressed !== undefined ? (ariaPressed ? 'true' : 'false') : undefined}
 aria-expanded={ariaExpanded !== undefined ? (ariaExpanded ? 'true' : 'false') : undefined}
 aria-controls={ariaControls || undefined}
 aria-describedby={ariaDescribedby || undefined}
 aria-busy={loading ? 'true' : undefined}
 onclick={(e) => {
  if (onclick && !disabled && !loading) onclick(e as EventVar);
 }}
>
 {#if loading}
  <span class="absolute inset-0 flex items-center justify-center" aria-hidden="true">
   <span class="i-tabler-loader-2 animate-spin text-current"></span>
  </span>
  <span class="invisible flex items-center justify-center gap-2" aria-hidden="true">
   {#if children}
    {@render children()}
   {/if}
  </span>
 {:else}
  <span class="flex items-center justify-center gap-2">
   {#if iconLeft}
    <span class={clsx(iconLeft, 'block')} aria-hidden="true"></span>
   {/if}

   {#if children}
    {@render children()}
   {/if}

   {#if iconRight}
    <span class={clsx(iconRight, 'block')} aria-hidden="true"></span>
   {/if}
  </span>
 {/if}
</button>
