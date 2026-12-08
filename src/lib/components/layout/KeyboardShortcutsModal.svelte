<script lang="ts">
 import { fade, fly } from 'svelte/transition';
 import { prefersReducedMotion } from 'svelte/motion';

 interface Props {
  isOpen: boolean;
  onClose: () => void;
  /** Accepted for API compatibility with the layout; the displayed list below is curated. */
  shortcuts?: unknown;
 }

 let { isOpen, onClose }: Props = $props();

 const sections = [
  {
   category: 'Navigation',
   items: [
    { keys: ['G', 'D'], description: 'Go to Dashboard' },
    { keys: ['G', 'R'], description: 'Go to Reminders' },
    { keys: ['⌘', 'K'], description: 'Find a server' },
    { keys: ['⌘', 'B'], description: 'Toggle Sidebar' }
   ]
  },
  {
   category: 'Search & Help',
   items: [
    { keys: ['/'], description: 'Focus Search' },
    { keys: ['?'], description: 'Toggle Help' }
   ]
  },
  {
   category: 'Modal Navigation',
   items: [
    { keys: ['↑', '↓'], description: 'Navigate Items' },
    { keys: ['Enter'], description: 'Select Item' },
    { keys: ['Esc'], description: 'Close Modal' }
   ]
  }
 ];

 const handleKeyDown = (e: KeyboardEvent) => {
  if (!isOpen) return;
  if (e.key === 'Escape') {
   e.preventDefault();
   onClose();
  }
  // Don't handle '?' here - let the parent layout handle it for toggling
 };
</script>

<svelte:window onkeydown={handleKeyDown} />

{#if isOpen}
 <button
  class="fixed inset-0 bg-black/60 z-50"
  onclick={onClose}
  transition:fade={{ duration: prefersReducedMotion.current ? 0 : 180 }}
  aria-label="Close modal"
 ></button>

 <div class="fixed inset-0 z-50 flex items-center justify-center p-4 pointer-events-none">
  <div
   class="bg-plate-1 border border-line rounded-lg shadow-overlay w-full max-w-2xl max-h-[80vh] flex flex-col pointer-events-auto overflow-hidden"
   onclick={(e) => e.stopPropagation()}
   onkeydown={(e) => e.stopPropagation()}
   role="dialog"
   aria-modal="true"
   aria-labelledby="shortcuts-modal-title"
   tabindex="-1"
   transition:fly={{ y: 4, duration: prefersReducedMotion.current ? 0 : 180 }}
  >
   <div class="p-5 border-b border-line flex items-start justify-between gap-4">
    <div>
     <h2 id="shortcuts-modal-title" class="text-lg font-600 text-paper flex items-center gap-2">
      <span class="i-tabler-keyboard text-accent" aria-hidden="true"></span>
      Keyboard Shortcuts
     </h2>
    </div>
    <button onclick={onClose} class="btn-ghost p-2" aria-label="Close">
     <span class="i-tabler-x text-xl" aria-hidden="true"></span>
    </button>
   </div>

   <div class="flex-1 overflow-y-auto p-5 space-y-6">
    {#each sections as section (section.category)}
     <section>
      <h3 class="section-label mb-1">{section.category}</h3>
      <div class="divide-y divide-line">
       {#each section.items as shortcut (shortcut.description)}
        <div class="flex items-center justify-between gap-4 py-2.5">
         <span class="text-sm text-paper">{shortcut.description}</span>
         <span class="flex items-center gap-1">
          {#each shortcut.keys as key, i (key)}
           {#if i > 0}
            <span class="text-xs text-paper-faint" aria-hidden="true">+</span>
           {/if}
           <kbd class="kbd-key">{key}</kbd>
          {/each}
         </span>
        </div>
       {/each}
      </div>
     </section>
    {/each}

    <p class="border-t border-line pt-4 text-sm text-paper-dim">
     Tip: press <kbd class="kbd-key">?</kbd> at any time to toggle this help.
    </p>
   </div>

   <div class="p-4 border-t border-line flex items-center justify-between text-xs text-paper-faint">
    <span>
     Press <kbd class="kbd-key">Esc</kbd> or <kbd class="kbd-key">?</kbd> to close
    </span>
    <span class="flex items-center gap-1.5">
     <span class="i-tabler-command text-sm" aria-hidden="true"></span>
     <span>Command/Ctrl key</span>
    </span>
   </div>
  </div>
 </div>
{/if}
