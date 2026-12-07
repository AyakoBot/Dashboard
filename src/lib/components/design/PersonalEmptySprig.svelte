<script lang="ts">
 /**
  * A small ink sprig that closes an empty-state sentence, like a printer's leaf at the end of
  * a line. Put it inside the sentence's element, which needs `relative w-fit`. It is taken out
  * of the flow, so the sentence stays where it was, and it is hidden where the line may wrap.
  */
 import Sprig from '$lib/components/design/Sprig.svelte';

 const { flip = false }: { flip?: boolean } = $props();
</script>

<span aria-hidden="true" class={['sprig', { flip }]}><Sprig size={40} /></span>

<style>
 .sprig {
  position: absolute;
  left: 100%;
  top: 50%;
  margin: -20px 0 0 0.75rem;
  display: none;
  pointer-events: none;
  opacity: 0.75;
  transform: rotate(12deg);
 }
 .flip {
  transform: scaleX(-1) rotate(12deg);
 }
 @media (min-width: 640px) {
  .sprig {
   display: flex;
  }
 }
 @media (min-width: 640px) and (prefers-reduced-motion: no-preference) {
  .sprig {
   animation: sprig-in 300ms var(--ease-organic) backwards;
  }
 }
 @keyframes sprig-in {
  from {
   opacity: 0;
   translate: 0 4px;
  }
 }
</style>
