<script lang="ts">
 /**
  * A list whose rows rise 4px into place once, one after the other, when they enter the page.
  * It is the list element itself: give it the list's classes. Rows that are already there do
  * not move again. Not for lists that are filtered while typing.
  */
 import type { Snippet } from 'svelte';

 const { class: className = '', children }: { class?: string; children: Snippet } = $props();
</script>

<div class="rows {className}">{@render children()}</div>

<style>
 /* Declared only where motion is welcome, so a delayed row never pops in late without it. */
 @media (prefers-reduced-motion: no-preference) {
  .rows > :global(*) {
   animation: row-rise 300ms var(--ease-organic) backwards;
  }
  .rows > :global(:nth-child(2)) {
   animation-delay: 40ms;
  }
  .rows > :global(:nth-child(3)) {
   animation-delay: 80ms;
  }
  .rows > :global(:nth-child(4)) {
   animation-delay: 120ms;
  }
  .rows > :global(:nth-child(5)) {
   animation-delay: 160ms;
  }
  .rows > :global(:nth-child(n + 6)) {
   animation-delay: 200ms;
  }
 }
 @keyframes row-rise {
  from {
   opacity: 0;
   transform: translateY(4px);
  }
 }
</style>
