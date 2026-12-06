<script lang="ts">
 import clsx from 'clsx';
 import { type Snippet } from 'svelte';

 interface Tab {
  id: string;
  label: string;
  icon?: string;
  badge?: number;
  content: Snippet;
 }

 interface TabsProps {
  tabs: Tab[];
  defaultTab?: string;
  /** Legacy variants: default/pills/glass all render the segmented control. */
  variant?: 'default' | 'pills' | 'underline' | 'glass';
  fullWidth?: boolean;
  class?: string;
 }

 const {
  tabs,
  defaultTab,
  variant = 'default',
  fullWidth = false,
  class: className = ''
 }: TabsProps = $props();

 // Seeds the initial tab only, by design (uncontrolled component).
 // svelte-ignore state_referenced_locally
 let activeTab = $state(defaultTab || tabs[0]?.id || '');
 let tabButtons: HTMLButtonElement[] = [];

 const segmented = $derived(variant !== 'underline');

 const handleKeydown = (event: KeyboardEvent) => {
  const current = tabs.findIndex((tab) => tab.id === activeTab);
  let next: number;

  switch (event.key) {
   case 'ArrowRight':
    next = (current + 1) % tabs.length;
    break;
   case 'ArrowLeft':
    next = (current - 1 + tabs.length) % tabs.length;
    break;
   case 'Home':
    next = 0;
    break;
   case 'End':
    next = tabs.length - 1;
    break;
   default:
    return;
  }

  event.preventDefault();
  activeTab = tabs[next].id;
  tabButtons[next]?.focus();
 };
</script>

<div class="w-full">
 <!-- Class literals inlined into the attribute: @unocss/svelte-scoped only extracts
      string literals that appear inside the class attribute expression itself. -->
 <div
  class={clsx(
   'mb-6',
   segmented
    ? [
      'gap-0.5 bg-plate-2 border border-line rounded-md p-0.5',
      fullWidth ? 'flex w-full' : 'inline-flex'
     ]
    : ['flex gap-1 border-b border-line', fullWidth && 'w-full'],
   className
  )}
  role="tablist"
 >
  {#each tabs as tab, i (tab.id)}
   <button
    bind:this={tabButtons[i]}
    type="button"
    id={tab.id}
    role="tab"
    aria-selected={activeTab === tab.id}
    aria-controls={`panel-${tab.id}`}
    tabindex={activeTab === tab.id ? 0 : -1}
    class={clsx(
     'flex items-center gap-2 text-sm font-500 select-none',
     'transition-colors duration-120 ease-out focus-ring active:translate-y-[0.5px]',
     fullWidth && 'flex-1 justify-center',
     segmented && [
      'px-3 py-1.5 rounded-sm',
      activeTab === tab.id ? 'bg-plate-3 text-paper' : 'text-paper-dim hover:text-paper'
     ],
     !segmented && [
      'px-3 py-2 -mb-px border-b-2',
      activeTab === tab.id
       ? 'border-accent text-paper'
       : 'border-transparent text-paper-dim hover:text-paper'
     ]
    )}
    onclick={() => (activeTab = tab.id)}
    onkeydown={handleKeydown}
   >
    {#if tab.icon}
     <span class={clsx(tab.icon, 'text-lg')} aria-hidden="true"></span>
    {/if}

    {tab.label}

    {#if tab.badge}
     <span class="px-1.5 py-0.5 text-xs rounded-full bg-plate-3 text-paper-dim">
      {tab.badge}
     </span>
    {/if}
   </button>
  {/each}
 </div>

 <div>
  {#each tabs as tab (tab.id)}
   <div
    id={`panel-${tab.id}`}
    role="tabpanel"
    aria-labelledby={tab.id}
    hidden={activeTab !== tab.id}
   >
    {@render tab.content()}
   </div>
  {/each}
 </div>
</div>
