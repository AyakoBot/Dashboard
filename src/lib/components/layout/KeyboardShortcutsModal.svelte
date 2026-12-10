<script lang="ts">
 import Modal from '$lib/components/generic/Modal.svelte';
 import { formatShortcut, type KeyboardShortcuts } from '$lib/utils/keyboardShortcuts.js';

 interface Props {
  isOpen: boolean;
  onClose: () => void;
  shortcuts: KeyboardShortcuts;
 }

 let { isOpen, onClose, shortcuts }: Props = $props();

 // Capture phase: the dialog stops every key but Escape from bubbling, so '?' would never close it.
 const handleKeyDown = (e: KeyboardEvent) => {
  if (!isOpen || e.key !== '?') return;
  e.preventDefault();
  e.stopPropagation();
  onClose();
 };
</script>

<svelte:window onkeydowncapture={handleKeyDown} />

{#if isOpen}
 <Modal title="Keyboard shortcuts" close={onClose}>
  <div class="divide-y divide-line">
   {#each Object.entries(shortcuts) as [key, shortcut] (key)}
    <div class="flex items-center justify-between gap-4 py-2.5">
     <span class="text-sm text-paper">{shortcut.description}</span>
     <span class="flex items-center gap-1 shrink-0">
      {#each key.split(' ') as step, i (i)}
       {#if i > 0}
        <span class="text-xs text-paper-faint px-0.5">then</span>
       {/if}
       {#each formatShortcut(step) as part, j (j)}
        {#if j > 0}
         <span class="text-xs text-paper-faint" aria-hidden="true">+</span>
        {/if}
        <kbd class="kbd-key">{part}</kbd>
       {/each}
      {/each}
     </span>
    </div>
   {/each}
  </div>
 </Modal>
{/if}
