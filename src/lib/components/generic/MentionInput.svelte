<script lang="ts">
 import clsx from 'clsx';

 interface User {
  id: string;
  username: string;
  avatar: string | null;
 }

 interface Channel {
  id: string;
  name: string;
 }

 interface Role {
  id: string;
  name: string;
  color: number | null;
  colors: {
   primary_color: number;
   secondary_color: number | null;
   tertiary_color: number | null;
  } | null;
  icon_url: string | null;
  unicode_emoji: string | null;
 }

 type MentionType = 'user' | 'channel' | 'role' | 'mentionable';

 interface Mention {
  type: MentionType;
  data: User | Channel | Role;
 }

 interface Props {
  required?: boolean;
  maxLen?: number;
  minLen?: number;
  label: string;
  placeholder?: string;
  id?: string;
  size?: 'short' | 'paragraph';
  /** Legacy visual prop — accepted but inert; every variant renders input-base. */
  variant?: 'default' | 'glass' | 'outlined';
  helpText?: string;
  error?: string;
  disabled?: boolean;
  onupdate?: (v: string) => void;
  class?: string;
  value?: string;
  mentions?: Mention[];
 }

 let {
  required = false,
  maxLen,
  minLen,
  label,
  placeholder = '',
  id = Math.random().toString(36).substring(7),
  size,
  variant = 'default',
  helpText = '',
  error = '',
  disabled = false,
  onupdate,
  class: className,
  value = $bindable(''),
  mentions = []
 }: Props = $props();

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

 const intToHex = (num: number): string => '#' + num.toString(16).padStart(6, '0');

 // ponytail: gradients are banned (DESIGN.md §7) — Discord enhanced tri-color
 // roles collapse to a SOLID fill of the primary color, deliberately replacing
 // the old animated gradient.
 const getRoleFill = (role: Role): string => {
  if (role.colors) return intToHex(role.colors.primary_color);
  if (role.color) return intToHex(role.color);
  return '#5865f2';
 };

 // Role colors are runtime user data, not theme — the one sanctioned
 // inline-style color case. Text picks plate-0/paper for contrast.
 const getRoleText = (hex: string): string => {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return r * 0.299 + g * 0.587 + b * 0.114 > 150 ? 'var(--plate-0)' : 'var(--paper)';
 };

 const getUserAvatar = (user: User): string => user.avatar ?? '/favicon.png';

</script>

<div class={clsx(className)}>
 {#if label || maxLen}
  <div class="mb-1.5 flex items-baseline gap-2">
   {#if label}
    <label for={id} class="text-sm font-500 text-paper select-none">
     {label}
     {#if required}
      <span class="text-danger ml-0.5" aria-label="required">*</span>
     {/if}
    </label>
   {/if}
   {#if maxLen}
    <span
     class={clsx(
      'ml-auto text-xs font-mono transition-colors duration-120',
      String(value ?? '').length > maxLen ? 'text-danger' : 'text-paper-faint'
     )}
     aria-live="polite"
     aria-atomic="true"
    >
     <span class="sr-only">Character count:</span>
     {String(value ?? '').length}/{maxLen}
    </span>
   {/if}
  </div>
 {/if}

 {#if mentions.length > 0}
  <!-- Chips are focusable with descriptive aria-labels but deliberately inert
       (display-only today) — do not remove focusability without a decision. -->
  <div class="mb-1.5 flex flex-wrap gap-1.5">
   {#each mentions as mention, i (i)}
    {#if mention.type === 'user'}
     {@const user = mention.data as User}
     <span class="inline-flex items-center gap-1.5 rounded-sm bg-plate-3 border border-line px-1.5 py-0.5 text-xs font-mono text-paper-dim transition-colors duration-120 hover:bg-plate-4 focus-ring" role="button" tabindex="0" aria-label={`User mention: ${user.username}`}>
      <img src={getUserAvatar(user)} alt="" class="w-4 h-4 rounded-full" aria-hidden="true" />
      <span>@{user.username}</span>
     </span>
    {:else if mention.type === 'channel'}
     {@const channel = mention.data as Channel}
     <span class="inline-flex items-center gap-1.5 rounded-sm bg-plate-3 border border-line px-1.5 py-0.5 text-xs font-mono text-paper-dim transition-colors duration-120 hover:bg-plate-4 focus-ring" role="button" tabindex="0" aria-label={`Channel mention: ${channel.name}`}>
      <span class="i-tabler-hash w-4 h-4" aria-hidden="true"></span>
      <span>{channel.name}</span>
     </span>
    {:else if mention.type === 'role'}
     {@const role = mention.data as Role}
     {@const fill = getRoleFill(role)}
     <span
      class="inline-flex items-center gap-1.5 rounded-sm border border-line px-1.5 py-0.5 text-xs font-mono focus-ring"
      style:background-color={fill}
      style:color={getRoleText(fill)}
      role="button"
      tabindex="0"
      aria-label={`Role mention: ${role.name}`}
     >
      {#if role.icon_url}
       <img src={role.icon_url} alt="" class="w-4 h-4 rounded-full" aria-hidden="true" />
      {:else if role.unicode_emoji}
       <span aria-hidden="true">{role.unicode_emoji}</span>
      {/if}
      <span>@{role.name}</span>
     </span>
    {:else if mention.type === 'mentionable'}
     <span class="inline-flex items-center gap-1.5 rounded-sm bg-plate-3 border border-line px-1.5 py-0.5 text-xs font-mono text-paper-dim transition-colors duration-120 hover:bg-plate-4 focus-ring" role="button" tabindex="0" aria-label="Mentionable">
      <span class="i-tabler-at w-4 h-4" aria-hidden="true"></span>
      <span>mentionable</span>
     </span>
    {/if}
   {/each}
  </div>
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
    size === 'paragraph' && 'min-h-24 resize-y',
    hasError && 'border-danger focus:border-danger focus:ring-danger'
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
   type="text"
   maxlength={maxLen}
   minlength={minLen}
   {required}
   {disabled}
   {placeholder}
   bind:value
   class={clsx(
    'input-base',
    size === 'paragraph' && 'min-h-24 resize-y',
    hasError && 'border-danger focus:border-danger focus:ring-danger'
   )}
   aria-required={required ? 'true' : undefined}
   aria-invalid={hasError ? 'true' : undefined}
   aria-describedby={ariaDescribedby}
   aria-label={!label ? placeholder : undefined}
   onblur={() => (touched = true)}
   oninput={update}
  />
 {/if}

 {#if helpText && !hasError}
  <p id={helpTextId} class="mt-1.5 text-xs text-paper-dim">
   {helpText}
  </p>
 {/if}

 {#if hasError}
  <div id={errorId} class="mt-1.5 space-y-1" role="alert" aria-live="polite">
   {#each validationErrors as validationError, i (i)}
    <p class="flex items-center gap-1 text-xs text-danger">
     <span class="i-tabler-alert-circle text-sm" aria-hidden="true"></span>
     {validationError}
    </p>
   {/each}
  </div>
 {/if}
</div>
