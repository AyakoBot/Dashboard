<script lang="ts">
 /**
  * Organic torn paper edge. `side="left"` is the chat sheet's vertical edge; `side="top"`
  * and `side="bottom"` are horizontal dividers like the Website's TornEdge.
  */
 const {
  fill = 'var(--sheet)',
  side = 'left',
  class: className = ''
 }: { fill?: string; side?: 'left' | 'top' | 'bottom'; class?: string } = $props();
</script>

{#if side === 'left'}
 <svg
  viewBox="0 0 16 800"
  preserveAspectRatio="none"
  aria-hidden="true"
  class={className}
  style="display:block; width:16px; height:100%;"
 >
  <path
   d="M16 0 L6 0 C 2 30 10 60 7 95 C 4 130 11 160 8 200 C 5 240 12 270 7 310 C 3 350 10 385 6 420 C 3 460 11 490 8 530 C 5 570 12 600 7 640 C 3 680 10 715 6 750 C 4 770 8 785 6 800 L16 800 Z"
   {fill}
  />
 </svg>
{:else}
 <svg
  viewBox="0 0 1440 48"
  preserveAspectRatio="none"
  aria-hidden="true"
  class={className}
  style="display:block; width:100%; height:28px; {side === 'bottom' ? 'transform:scaleY(-1);' : ''}"
 >
  <path
   d="M0 28 C 36 22 72 33 118 29 C 158 25 186 14 232 19 C 274 23 300 34 348 31 C 392 28 422 15 470 17 C 514 19 542 31 590 33 C 636 35 668 22 714 18 C 758 14 790 27 836 30 C 880 33 912 24 958 20 C 1002 16 1034 28 1080 31 C 1124 34 1158 23 1202 19 C 1246 15 1280 27 1324 30 C 1366 33 1404 25 1440 22 L 1440 48 L 0 48 Z"
   {fill}
  />
 </svg>
{/if}
