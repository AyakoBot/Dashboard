<script lang="ts">
 import clsx from 'clsx';

 interface BadgeProps {
  text: string;
  variant?: 'primary' | 'success' | 'danger' | 'warning' | 'info' | 'neutral';
  size?: 'xs' | 'sm' | 'md' | 'lg';
  rounded?: boolean;
  /** Legacy prop, accepted but visually inert (gradients are banned). */
  gradient?: boolean;
  icon?: string;
  iconPosition?: 'left' | 'right';
  /** Legacy prop, accepted but visually inert (decorative pulse is banned). */
  animated?: boolean;
  class?: string;
 }

 const {
  text,
  variant = 'primary',
  size = 'sm',
  rounded = false,
  icon = '',
  iconPosition = 'left',
  class: className = ''
 }: BadgeProps = $props();

</script>

<!--
 svelte-scoped: all class strings must be literals INSIDE this the clsx call in the class attribute
 expression (string args + object-literal keys). Script-block compositions are
 invisible to the compiler and produce zero CSS.
-->
<span
 class={clsx(
  'inline-flex items-center gap-1 border font-500',
  {
   'px-1.5 py-px text-xs': size === 'xs',
   'px-1.5 py-0.5 text-xs': size === 'sm',
   'px-2 py-0.5 text-sm': size === 'md',
   'px-2.5 py-1 text-sm': size === 'lg',
   'bg-accent/15 text-accent border-accent/30': variant === 'primary',
   'bg-success/15 text-success border-success/30': variant === 'success',
   'bg-danger/15 text-danger border-danger/30': variant === 'danger',
   'bg-warning/15 text-warning border-warning/30': variant === 'warning',
   'bg-info/15 text-info border-info/30': variant === 'info',
   'bg-plate-3 text-paper-dim border-line': variant === 'neutral',
   'rounded-full': rounded,
   'rounded-sm': !rounded
  },
  className
 )}
>
 {#if icon && iconPosition === 'left'}
  <span class={clsx(icon, 'inline-block')} aria-hidden="true"></span>
 {/if}

 <span>{text}</span>

 {#if icon && iconPosition === 'right'}
  <span class={clsx(icon, 'inline-block')} aria-hidden="true"></span>
 {/if}
</span>
