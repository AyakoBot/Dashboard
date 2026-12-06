<script lang="ts">
 import clsx from 'clsx';

 interface InputProps {
  required?: boolean;
  maxLen?: number;
  minLen?: number;
  maxVal?: number;
  minVal?: number;
  type?: 'text' | 'number' | 'email' | 'password' | 'url' | 'tel';
  label: string;
  placeholder?: string;
  id?: string;
  size?: 'short' | 'paragraph';
  variant?: 'default' | 'glass' | 'outlined';
  icon?: string;
  helpText?: string;
  error?: string;
  disabled?: boolean;
  onupdate?: (v: string | number | null) => void;
  class?: string;
  value?: string | number;
  autocomplete?: HTMLInputElement['autocomplete'];
 }

 let {
  required = false,
  maxLen,
  minLen,
  maxVal,
  minVal,
  type = 'text',
  label,
  placeholder = '',
  id = Math.random().toString(36).substring(7),
  size,
  // ponytail: variant kept for API compatibility, visually inert (Folio has one input style)
  variant = 'default',
  icon = '',
  helpText = '',
  error = '',
  disabled = false,
  onupdate,
  class: className,
  value = $bindable(''),
  autocomplete
 }: InputProps = $props();

 let touched = $state(false);
 let queued = false;

 const update = () => {
  if (queued) return;
  queued = true;
  touched = true;

  setTimeout(() => {
   queued = false;
   onupdate?.(value);
  }, 300);
 };

 const validationErrors = $derived.by(() => {
  const errors = [];

  if (required && touched && !String(value ?? '').length) {
   errors.push('This field is required');
  }

  if (maxLen && String(value ?? '').length > maxLen) {
   errors.push(`Maximum ${maxLen} characters allowed`);
  }

  if (minLen && touched && String(value ?? '').length < minLen) {
   errors.push(`Minimum ${minLen} characters required`);
  }

  if (type === 'number') {
   const numValue = Number(value);
   if (maxVal !== undefined && numValue > maxVal) {
    errors.push(`Maximum value is ${maxVal}`);
   }
   if (minVal !== undefined && numValue < minVal) {
    errors.push(`Minimum value is ${minVal}`);
   }
  }

  if (error) errors.push(error);

  return errors;
 });

 const hasError = $derived(validationErrors.length > 0);
 const helpTextId = $derived(`${id}-help`);
 const errorId = $derived(`${id}-error`);
 const ariaDescribedby = $derived.by(() => {
  const ids = [];
  if (helpText) ids.push(helpTextId);
  if (hasError) ids.push(errorId);
  return ids.length > 0 ? ids.join(' ') : undefined;
 });

</script>

<div class={clsx(className)}>
 {#if label}
  <label for={id} class="block text-sm font-500 text-paper-dim mb-1.5">
   {label}
   {#if required}
    <span class="text-danger ml-0.5" aria-label="required">*</span>
   {/if}
  </label>
 {/if}

 <div class="relative">
  {#if icon}
   <span
    class={clsx(
     icon,
     'absolute left-3 text-paper-faint pointer-events-none',
     size === 'paragraph' ? 'top-3' : 'top-1/2 -translate-y-1/2'
    )}
    aria-hidden="true"
   ></span>
  {/if}

  {#if size === 'paragraph'}
   <textarea
    name={id}
    {id}
    maxlength={maxLen}
    minlength={minLen}
    {required}
    {disabled}
    {placeholder}
    bind:value
    class={clsx(
     'input-base',
     icon && 'pl-9',
     size === 'paragraph' && 'min-h-24 resize-y',
     hasError && 'border-danger'
    )}
    aria-required={required ? 'true' : undefined}
    aria-invalid={hasError ? 'true' : undefined}
    aria-describedby={ariaDescribedby}
    aria-label={!label ? placeholder : undefined}
    onblur={() => (touched = true)}
    oninput={update}
   ></textarea>
  {:else}
   <input
    name={id}
    {id}
    {type}
    maxlength={maxLen}
    minlength={minLen}
    max={maxVal}
    min={minVal}
    {required}
    {disabled}
    {placeholder}
    {autocomplete}
    bind:value
    class={clsx(
     'input-base',
     icon && 'pl-9',
     size === 'paragraph' && 'min-h-24 resize-y',
     hasError && 'border-danger'
    )}
    aria-required={required ? 'true' : undefined}
    aria-invalid={hasError ? 'true' : undefined}
    aria-describedby={ariaDescribedby}
    aria-label={!label ? placeholder : undefined}
    onblur={() => (touched = true)}
    oninput={update}
   />
  {/if}
 </div>

 {#if maxLen}
  <div
   class={clsx(
    'mt-1 text-right text-xs transition-colors duration-120',
    String(value ?? '').length > maxLen ? 'text-danger' : 'text-paper-faint'
   )}
   aria-live="polite"
   aria-atomic="true"
  >
   <span class="sr-only">Character count:</span>
   {String(value ?? '').length}/{maxLen}
  </div>
 {/if}

 {#if helpText && !hasError}
  <p id={helpTextId} class="mt-1.5 text-xs text-paper-dim">
   {helpText}
  </p>
 {/if}

 {#if hasError}
  <div id={errorId} class="mt-1.5 space-y-1" role="alert" aria-live="polite">
   <!-- keyed by index: the external error prop may duplicate a generated message -->
   {#each validationErrors as validationError, vi (vi)}
    <p class="text-xs text-danger flex items-center gap-1">
     <span class="i-tabler-alert-circle text-sm" aria-hidden="true"></span>
     {validationError}
    </p>
   {/each}
  </div>
 {/if}
</div>
