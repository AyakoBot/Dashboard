<script lang="ts">
 import '$lib/scripts/index.js';
 import './main.css';

 import { goto } from '$app/navigation';
 import { navigating, page } from '$app/state';
 import Login from '$lib/components/generic/Login.svelte';
 import Modal from '$lib/components/generic/Modal.svelte';
 import KeyboardShortcutsModal from '$lib/components/layout/KeyboardShortcutsModal.svelte';
 import NotificationToast from '$lib/components/layout/NotificationToast.svelte';
 import ServerRail from '$lib/components/layout/ServerRail.svelte';
 import { ui } from '$lib/stores/ui.svelte.js';
 import { handleKeyboardShortcut, shortcuts } from '$lib/utils/keyboardShortcuts.js';
 import { onMount, type Snippet } from 'svelte';
 import { fade } from 'svelte/transition';
 import type { LayoutData } from './$types';

 const { data, children }: { data: LayoutData; children: Snippet } = $props();
 const isSignIn = $derived(page.url.pathname === '/');

 let showKeyboardShortcuts = $state(false);

 // The OAuth return lands here via a redirect chain started on discord.com, so the browser
 // withholds the new SameSite=Strict cookies; a same-site reload sends them.
 onMount(() => {
  if (page.url.searchParams.has('reload')) location.replace('/');
 });

 const globalShortcuts = {
  ...shortcuts,
  '?': {
   description: 'Show keyboard shortcuts',
   action: () => (showKeyboardShortcuts = !showKeyboardShortcuts),
   category: 'Help'
  },
  'g d': {
   description: 'Go to your area',
   action: () => goto('/@me'),
   category: 'Navigation'
  },
  'g r': {
   description: 'Go to reminders',
   action: () => goto('/@me/reminders'),
   category: 'Navigation'
  },
  'g s': {
   description: 'Go to bot settings',
   action: () => goto('/@me/bot'),
   category: 'Navigation'
  },
  Escape: {
   description: 'Close modal or dialog',
   action: () => {
    if (showKeyboardShortcuts) showKeyboardShortcuts = false;
    if (ui.showLogin) ui.showLogin = false;
   },
   category: 'General'
  }
 };
</script>

<svelte:window onkeydown={(e) => handleKeyboardShortcut(e, globalShortcuts)} />

{#if ui.showLogin}
 <Modal
  author="Sign in to Ayako"
  description="Choose what the dashboard may access"
  close={() => (ui.showLogin = false)}
 >
  <Login>
   <button class="btn-ghost h-9 px-4 text-sm" type="button" onclick={() => (ui.showLogin = false)}>
    Cancel
   </button>
  </Login>
 </Modal>
{/if}

<KeyboardShortcutsModal
 isOpen={showKeyboardShortcuts}
 onClose={() => (showKeyboardShortcuts = false)}
 shortcuts={globalShortcuts}
/>

<a href="#main-content" class="skip-link">Skip to main content</a>

{#if navigating.to}
 <!-- Slow navigation only: a thin petal line that appears after a short delay -->
 <div
  class="fixed top-0 left-0 right-0 h-0.5 z-50 overflow-hidden pointer-events-none"
  role="progressbar"
  aria-label="Loading page"
  in:fade={{ duration: 120, delay: 250 }}
  out:fade={{ duration: 120 }}
 >
  <div class="nav-line h-full bg-accent"></div>
 </div>
{/if}

<div class="flex flex-col lg:flex-row h-[100dvh] bg-plate-0">
 {#if !isSignIn}
  <ServerRail {data} />
 {/if}
 <main
  id="main-content"
  class="flex-1 min-w-0 min-h-0 relative overflow-y-auto overflow-x-hidden"
  aria-label="Main content"
  tabindex="-1"
 >
  {@render children()}
 </main>
</div>

<NotificationToast />

<style>
 @keyframes nav-line {
  from {
   transform: translateX(-100%);
  }
  to {
   transform: translateX(-10%);
  }
 }
 .nav-line {
  width: 100%;
  animation: nav-line 2.4s var(--ease-organic) forwards;
 }
</style>
