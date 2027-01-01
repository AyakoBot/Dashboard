<script lang="ts">
 /**
  * A swatch that opens the browser's colour picker. Without a colour it shows a palette icon,
  * because the browser itself paints a missing value black. `oninput` follows every move in the
  * picker; `onchange` runs once, when the picker closes on another colour.
  */
 const {
  value,
  label,
  id,
  oninput,
  onchange
 }: {
  /** '#rrggbb', or empty when no colour is set. */
  value: string;
  label: string;
  id?: string;
  /** Gets an empty text when Escape takes the picker back to no colour. */
  oninput: (color: string) => void;
  onchange?: (color: string) => void;
 } = $props();

 // Where the picker opens without a colour. Choosing the colour it opened on fires no event,
 // so this is a colour few would choose, unlike black.
 const start = '#e0a48f';
 // No colour was set when the picker opened. Escape sends the start colour as a last input
 // event and fires no change event.
 let fresh = false;
</script>

<span class="swatch">
 <input
  {id}
  type="color"
  class="border border-line-strong bg-plate-2 focus-ring"
  class:unset={!value}
  aria-label={value ? label : `${label} (not set)`}
  value={value || start}
  onclick={() => (fresh = !value)}
  oninput={({ currentTarget: { value: color } }) => oninput(fresh && color === start ? '' : color)}
  onchange={(e) => onchange?.(e.currentTarget.value)}
 />
 {#if !value}
  <span class="icon i-tabler-palette text-paper-faint" aria-hidden="true"></span>
 {/if}
</span>

<style>
 .swatch {
  position: relative;
  display: inline-grid;
  flex: none;
  place-items: center;
 }
 input {
  width: 2.5rem;
  height: 2.5rem;
  padding: 0.2rem;
  border-radius: 0.35rem 0.8rem 0.35rem 0.8rem;
  cursor: pointer;
  transition:
   background-color 200ms var(--ease-organic),
   border-color 200ms var(--ease-organic);
 }
 .icon {
  position: absolute;
  width: 1.25rem;
  height: 1.25rem;
  pointer-events: none;
 }
 .unset::-webkit-color-swatch {
  visibility: hidden;
 }
 .unset::-moz-color-swatch {
  visibility: hidden;
 }
 @media (hover: hover) {
  input:hover {
   background-color: var(--plate-3);
   border-color: var(--paper-faint);
  }
 }
</style>
