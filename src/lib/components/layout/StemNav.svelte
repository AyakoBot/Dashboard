<script lang="ts" module>
 export type StemItem = {
  href: string;
  label: string;
  state?: 'grown' | 'bud' | 'out' | 'node';
  tag?: string;
 };
 export type StemGroup = { label: string; items: StemItem[] };
</script>

<script lang="ts">
 /**
  * A navigation list drawn as one stem per group with a mark per item, the dashboard's
  * sidebar pattern. Used by the feature sidebar (server pages) and the personal sidebar.
  */
 import Leaf from '$lib/components/design/Leaf.svelte';

 const { groups, current }: { groups: StemGroup[]; current: string } = $props();
 const stateText = { grown: 'running', bud: 'unfinished', out: 'off' } as const;
</script>

{#each groups as group (group.label)}
 <div class="mt-4">
  <h2 class="section-label ml-2 mb-1">{group.label}</h2>
  <ul class="stem">
   {#each group.items as item (item.href)}
    <li class="relative">
     <span class="mark"><Leaf state={item.state ?? 'node'} /></span>
     <!-- flex centres the label in a link grown to 44 px on touch, level with its mark. -->
     <a
      href={item.href}
      aria-current={current === item.href ? 'page' : undefined}
      class="flex items-center py-1 px-2 text-[0.95rem] leading-snug text-paper-dim rounded-[0.3rem_0.8rem_0.3rem_0.8rem] transition-colors duration-200 hover:bg-plate-3 hover:text-paper aria-[current=page]:bg-plate-3 aria-[current=page]:text-paper focus-ring"
     >
      <span>
       {item.label}{#if item.tag}{' '}<span class="font-mono text-[0.625rem] uppercase tracking-[0.1em] text-paper-faint ml-1.5 whitespace-nowrap"
         >{item.tag}</span
        >
       {/if}<!-- The mark is hidden from assistive tech, so its state is said here. -->{#if item.state && item.state !== 'node'}<span
         class="sr-only">, {stateText[item.state]}</span
        >{/if}
      </span>
     </a>
    </li>
   {/each}
  </ul>
 </div>
{/each}

<style>
 .stem {
  position: relative;
  list-style: none;
  margin: 0;
  padding: 0 0 0 20px;
 }
 .stem::before {
  content: '';
  position: absolute;
  left: 6px;
  top: 8px;
  bottom: 8px;
  width: 1.5px;
  border-radius: 2px;
  background: var(--plate-4);
 }
 .mark {
  position: absolute;
  left: -20px;
  top: 50%;
  display: flex;
  width: 14px;
  justify-content: center;
  transform: translateY(-50%);
 }
 /* The current page's mark opens like a bud: two petals part behind it. Closed, they are unseen. */
 .mark::before,
 .mark::after {
  content: '';
  position: absolute;
  z-index: -1;
  right: 50%;
  bottom: calc(50% + 2px);
  width: 6px;
  height: 6px;
  border-radius: 0 100% 0 100%;
  background: var(--accent);
  opacity: 0;
  pointer-events: none;
  transform-origin: 100% 100%;
  transform: rotate(45deg);
  transition:
   transform 300ms var(--ease-organic),
   opacity 300ms var(--ease-organic);
 }
 li:has(> a[aria-current='page']) > .mark::before {
  opacity: 1;
  transform: rotate(3deg);
 }
 li:has(> a[aria-current='page']) > .mark::after {
  opacity: 1;
  transform: rotate(80deg);
 }
</style>
