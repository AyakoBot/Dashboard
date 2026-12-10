<script lang="ts">
 /**
  * A form the assistant prefilled. What it filled in is pencilled in the margin and the mark
  * disappears once the admin edits the field. "Review change" hands the values back; without
  * `onreview` there is nowhere to send them, so the form offers no way to submit.
  */
 import { SvelteSet } from 'svelte/reactivity';
 import type { ChatItem } from './types.js';

 type Form = Extract<ChatItem, { kind: 'form' }>;
 const {
  item,
  onreview
 }: { item: Form; onreview?: (values: Record<string, string>) => void } = $props();

 // svelte-ignore state_referenced_locally
 const values = $state(Object.fromEntries(item.fields.map((f) => [f.name, f.value])));
 const touched = new SvelteSet<string>();
 let sent = $state(false);
</script>

<form
 class="card-sheet"
 aria-label={item.title}
 onsubmit={(e) => {
  e.preventDefault();
  // Enter in a single field submits even without a button.
  if (!onreview || sent) return;
  onreview({ ...values });
  sent = true;
 }}
>
 <header class="flex items-baseline justify-between gap-3 px-5 pt-3.5 pb-2.5 border-b border-quill/15">
  <h3 class="font-display text-lg font-600 leading-tight">{item.title}</h3>
  <span class="label-sheet">Form</span>
 </header>
 <div class="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-3.5 px-5 py-4">
  {#each item.fields as field (field.name)}
   <div>
    <label class="label-sheet block mb-1" for="{item.id}-{field.name}">{field.label}</label>
    <input
     id="{item.id}-{field.name}"
     class="input-sheet"
     bind:value={values[field.name]}
     disabled={sent}
     oninput={() => touched.add(field.name)}
    />
    {#if field.prefilled && !touched.has(field.name)}
     <small class="block mt-0.5 font-hand text-lg leading-none text-moss -rotate-1 origin-left"
      >filled in for you</small
     >
    {:else if field.hint}
     <small class="block mt-0.5 text-[0.8125rem] text-quill-soft">{field.hint}</small>
    {/if}
   </div>
  {/each}
 </div>
 {#if onreview}
  <footer class="flex flex-wrap items-center gap-4 px-5 pt-3 pb-3.5 border-t border-quill/15">
   {#if sent}
    <span class="font-mono text-xs text-quill-soft">Sent for review.</span>
   {:else}
    <button type="submit" class="btn-quill min-h-8.5 px-3.5 text-sm">Review change</button>
   {/if}
  </footer>
 {/if}
</form>
