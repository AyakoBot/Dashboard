<script lang="ts">
 import type { Snippet } from 'svelte';

 const {
  headline,
  text,
  children,
  class: className
 }: { headline: string; text: string; children?: Snippet; class?: string } = $props();
</script>

<div class={className}>
 <div class="panel-2 p-4 flex items-start gap-3">
  <span class="i-tabler-info-circle text-info mt-0.5 shrink-0" aria-hidden="true"></span>
  <div class="min-w-0">
   <h4 class="text-sm font-600 text-paper">{headline}</h4>
   <div class="mt-1 text-sm text-paper-dim">{text}</div>

   {#if children}
    {@render children()}
   {/if}
  </div>
 </div>
</div>
