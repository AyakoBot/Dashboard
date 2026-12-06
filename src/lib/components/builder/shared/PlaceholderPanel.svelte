<script lang="ts">
 /**
  * "This message is for": the feature that will send the design, and the placeholders that
  * feature fills in. The list comes from the API; when it did not load, the panel says so.
  * A placeholder button keeps the focus where it is, so the caret of the text field stays put.
  */
 import type { PlaceholderGroup } from './placeholders.js';

 let {
  groups,
  selected = $bindable(),
  oninsert
 }: {
  groups: PlaceholderGroup[] | null;
  /** A feature's setting name. */
  selected: string | null;
  oninsert: (token: string) => void;
 } = $props();

 const uid = $props.id();
 const group = $derived(groups?.find((g) => g.setting === selected) ?? null);
 const tokenOf = (name: string) => `{{${name}}}`;
</script>

<section class="panel p-4" aria-labelledby="{uid}-title">
 <h2 id="{uid}-title" class="section-label">Placeholders</h2>

 {#if groups === null}
  <p class="mt-2 text-sm text-paper-dim">The list of placeholders could not be loaded.</p>
 {:else if !groups.length}
  <p class="mt-2 text-sm text-paper-dim">No feature of this server fills in placeholders.</p>
 {:else}
  <label for="{uid}-for" class="block mt-2 font-500 text-paper">This message is for</label>
  <select
   id="{uid}-for"
   class="input-base mt-1.5"
   value={group?.setting ?? ''}
   onchange={(e) => (selected = e.currentTarget.value || null)}
  >
   <option value="">Choose a feature</option>
   {#each groups as g (g.setting)}
    <option value={g.setting}>{g.name}</option>
   {/each}
  </select>

  {#if group}
   <p class="mt-3 text-sm text-paper-dim">
    {group.name} replaces these when it sends the message. Choose one to insert it where you last typed.
   </p>
   <div class="mt-2 flex flex-wrap gap-1.5">
    {#each group.placeholders as name (name)}
     <button
      type="button"
      class="rounded-[0.35rem_0.8rem_0.35rem_0.8rem] border border-line bg-plate-2 px-2 py-1 font-mono text-xs text-paper hover:bg-plate-3 transition-colors duration-200 focus-ring"
      onmousedown={(e) => e.preventDefault()}
      onclick={() => oninsert(tokenOf(name))}
     >
      {tokenOf(name)}
     </button>
    {/each}
   </div>
  {:else if selected}
   <p class="mt-3 text-sm text-paper-dim">The feature this message was opened for fills in no placeholders.</p>
  {:else}
   <p class="mt-3 text-sm text-paper-dim">Choose the feature that will send this message to see its placeholders.</p>
  {/if}
 {/if}
</section>
