<script lang="ts">
 /**
  * Editor for the 'message' kind: a role picker's target message (link in, id stored) or a free
  * text snippet. Service validates and transforms; its reason arrives through `error`, which
  * PluginField prints.
  */
 import type { GETGuildPlugin } from '$lib/scripts/index.js';
 import type { RChannel, RRole } from '@ayako/utility';

 type Field = GETGuildPlugin['groups'][number]['fields'][number];

 const {
  field,
  value,
  saving = false,
  error = '',
  onsave
 }: {
  field: Field;
  value: unknown;
  roles: RRole[];
  channels: RChannel[];
  saving?: boolean;
  error?: string;
  onsave: (value: unknown) => void;
 } = $props();

 const id = $derived(`f-${field.column}`);
 const initial = $derived(value === null || value === undefined ? '' : String(value));
 // Writable derived: follows the saved value, holds the admin's draft in between.
 let draft = $derived(initial);
 let localError = $state('');

 // ponytail: no client-side link check, the kind is shared with free-text snippets
 const commit = () => {
  if (draft === initial) return;
  localError = '';
  if (draft === '') {
   if (field.required) return (localError = 'Required.');
   return onsave(null);
  }
  onsave(draft);
 };
</script>

{#if field.multiline}
 <textarea
  {id}
  class="input-base min-h-24"
  placeholder={field.required ? 'Message link' : undefined}
  aria-invalid={Boolean(localError || error)}
  aria-busy={saving}
  value={draft}
  oninput={(e) => (draft = e.currentTarget.value)}
  onchange={commit}
 ></textarea>
{:else}
 <input
  {id}
  class="input-base"
  placeholder={field.required ? 'Message link' : undefined}
  aria-invalid={Boolean(localError || error)}
  aria-busy={saving}
  value={draft}
  oninput={(e) => (draft = e.currentTarget.value)}
  onchange={commit}
 />
{/if}
{#if localError}
 <p class="mt-1.5 text-sm text-danger" role="alert">{localError}</p>
{/if}
