<script lang="ts">
 /**
  * Washi tape strip that "fixes" a slip, card or photo to the page, as on the Website.
  * The parent needs `position: relative`. Place it with a class from the parent.
  */
 const {
  angle = -4,
  width = 72,
  class: className = ''
 }: { angle?: number; width?: number; class?: string } = $props();
</script>

<span
 aria-hidden="true"
 class="tape {className}"
 style="--tape-angle:{angle}deg; --tape-width:{width}px;"
></span>

<style>
 .tape {
  /* Absolute positioning makes it a block; no display here, so a parent's `hidden` holds. */
  position: absolute;
  z-index: 3;
  height: 22px;
  width: var(--tape-width);
  transform: rotate(var(--tape-angle));
  pointer-events: none;
  background: linear-gradient(
   105deg,
   rgba(233, 218, 175, 0.78),
   rgba(240, 228, 192, 0.92) 40%,
   rgba(228, 211, 164, 0.8)
  );
  box-shadow: 0 1px 3px rgba(44, 38, 24, 0.2);
  clip-path: polygon(0 8%, 4% 0, 96% 2%, 100% 12%, 98% 50%, 100% 88%, 95% 100%, 5% 98%, 0 90%, 2% 50%);
 }
</style>
