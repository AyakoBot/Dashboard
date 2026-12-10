<script lang="ts">
 import clsx from 'clsx';
 import { renderMarkdown } from '$lib/utils/markdown.js';

 interface SwitchProps {
  title?: string;
  /** The name read out for a switch whose visible label sits outside this component. */
  label?: string;
  description?: string;
  name: string;
  checked?: boolean;
  required?: boolean;
  disabled?: boolean;
  size?: 'sm' | 'md' | 'lg';
  onchange?: (checked: boolean) => void;
 }

 let {
  title,
  label,
  description = '',
  name,
  checked = $bindable(false),
  required = false,
  disabled = false,
  size = 'md',
  onchange
 }: SwitchProps = $props();

 const handleToggle = () => {
  if (!disabled) {
   checked = !checked;
   onchange?.(checked);
  }
 };
</script>

<!-- Full width only with a label of its own: a bare switch must not squeeze its neighbours in a row. -->
<div class="flex items-center gap-3" class:w-full={!!(title || description)}>
 {#if title || description}
  <div class="flex-1 min-w-0">
   {#if title}
    <label
     for={name}
     class={clsx(
      'block text-sm font-500 text-paper markdown-content',
      disabled ? 'cursor-not-allowed opacity-45' : 'cursor-pointer'
     )}
    >
     <!-- renderMarkdown sanitizes (strips script/iframe/on*/javascript:) -->
     {@html renderMarkdown(title)}
     {#if required}
      <span class="text-danger ml-1" aria-label="required">*</span>
     {/if}
    </label>
   {/if}
   {#if description}
    <!-- A label as well, so tapping the description toggles the switch. -->
    <label for={name} class="block text-sm text-paper-dim mt-1 markdown-content">
     {@html renderMarkdown(description)}
    </label>
   {/if}
  </div>
 {/if}

 <!-- Hidden checkbox for form submission -->
 <input
  type="checkbox"
  {name}
  {checked}
  {disabled}
  {required}
  style="position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px; overflow: hidden; clip: rect(0,0,0,0); white-space: nowrap; border: 0;"
  tabindex="-1"
  aria-hidden="true"
 />

 <button
  id={name}
  type="button"
  role="switch"
  aria-checked={checked}
  aria-label={title || label || name}
  {disabled}
  onclick={handleToggle}
  class={clsx(
   'relative inline-flex shrink-0 cursor-pointer rounded-full border-2 border-transparent',
   'transition-colors duration-200 focus-ring',
   disabled && 'opacity-45 cursor-not-allowed',
   checked ? 'bg-accent' : 'bg-plate-4',
   size === 'sm' && 'h-6 w-10',
   size === 'md' && 'h-8 w-13',
   size === 'lg' && 'h-9 w-15'
  )}
 >
  <span class="sr-only">{checked ? 'On' : 'Off'}</span>
  <span
   aria-hidden="true"
   class={clsx(
    'pointer-events-none absolute left-0.5 top-0.5 inline-block rounded-full bg-paper',
    'transition-transform duration-180 ease-out',
    size === 'sm' && (checked ? 'translate-x-4 h-4 w-4' : 'translate-x-0 h-4 w-4'),
    size === 'md' && (checked ? 'translate-x-5 h-6 w-6' : 'translate-x-0 h-6 w-6'),
    size === 'lg' && (checked ? 'translate-x-6 h-7 w-7' : 'translate-x-0 h-7 w-7')
   )}
  ></span>
 </button>
</div>

<style>
 /* Override the global coarse-pointer 44px min target so the track keeps its size */
 button {
  -webkit-tap-highlight-color: transparent;
  min-height: unset !important;
  min-width: unset !important;
 }
 /* ...and takes taps on a finger-sized area around it instead. */
 @media (pointer: coarse) {
  button::before {
   content: '';
   position: absolute;
   top: 50%;
   left: 50%;
   width: max(100%, 44px);
   height: 44px;
   transform: translate(-50%, -50%);
  }
 }
 /* Hover tints the track; touch screens skip it so a tap leaves no stuck state. */
 button[role='switch'] {
  transition-timing-function: var(--ease-organic);
 }
 @media (hover: hover) and (pointer: fine) {
  button[role='switch']:not(:disabled):hover {
   background-color: var(--plate-3);
  }
  button[role='switch'][aria-checked='true']:not(:disabled):hover {
   background-color: var(--accent-bright);
  }
 }
</style>
