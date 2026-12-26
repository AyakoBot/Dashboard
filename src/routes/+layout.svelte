<script lang="ts">
 import '$lib/scripts/index.js';
 import './main.css';

 import { afterNavigate, beforeNavigate, goto } from '$app/navigation';
 import { resolve } from '$app/paths';
 import { navigating, page } from '$app/state';
 import Login from '$lib/components/generic/Login.svelte';
 import Modal from '$lib/components/generic/Modal.svelte';
 import KeyboardShortcutsModal from '$lib/components/layout/KeyboardShortcutsModal.svelte';
 import NotificationToast, { addNotification } from '$lib/components/layout/NotificationToast.svelte';
 import ServerRail from '$lib/components/layout/ServerRail.svelte';
 import { reportView, startReporting } from '$lib/metrics/browser.js';
 import { ui } from '$lib/stores/ui.svelte.js';
 import { handleKeyboardShortcut, type KeyboardShortcuts } from '$lib/utils/keyboardShortcuts.js';
 import { onMount, type Snippet } from 'svelte';
 import { fade } from 'svelte/transition';
 import { prefersReducedMotion } from 'svelte/motion';
 import type { LayoutData } from './$types';

 const { data, children }: { data: LayoutData; children: Snippet } = $props();
 const isSignIn = $derived(page.url.pathname === '/');

 let showKeyboardShortcuts = $state(false);

 // The OAuth return lands here via a redirect chain started on discord.com, so the browser
 // withholds the new SameSite=Strict cookies; a same-site reload sends them.
 onMount(() => {
  if (page.url.searchParams.has('reload')) location.replace('/');
 });

 // <main> scrolls, not the window, so SvelteKit's scroll handling misses it: a new page opens at
 // the top, Back and Forward return to the offset the page was left at.
 let mainElement = $state<HTMLElement>();
 const offsets = new Map<string, number>();

 // Offline, the page data cannot load and the browser would show its own error page instead.
 // The tap's preload has already tried the page's code and failed, and the browser keeps that
 // failure for the life of the document, so the first navigation once online loads afresh.
 let offlineCancelled = false;
 beforeNavigate(({ cancel, willUnload, from, to, type }) => {
  if (!willUnload && !navigator.onLine) {
   cancel();
   offlineCancelled = true;
   addNotification({ type: 'warning', title: 'You are offline', message: 'Reconnect to open this page.' });
   return;
  }
  if (offlineCancelled && to && (type === 'link' || type === 'goto')) {
   offlineCancelled = false;
   cancel();
   location.assign(to.url.href);
   return;
  }
  if (from && mainElement) offsets.set(from.url.href, mainElement.scrollTop);
 });

 afterNavigate(({ from, to, type }) => {
  // The return from a sign-in reloads at once (above) and counts after that. The page's own state
  // is used because the first call comes without a route.
  if (!page.url.searchParams.has('reload') && from?.url.pathname !== to?.url.pathname) {
   reportView(page.route.id, page.error ? undefined : page.params.setting);
   // The first call is for the page that was opened, whose loading is measured.
   if (type === 'enter') startReporting();
  }
  if (!mainElement || !to || from?.url.pathname === to.url.pathname) return;
  mainElement.scrollTop = type === 'popstate' ? (offsets.get(to.url.href) ?? 0) : 0;
 });

 // The keys the dashboard answers to, and the list behind '?'. Entries without an action are
 // handled by the component that owns them.
 const globalShortcuts: KeyboardShortcuts = {
  'mod+k': { description: 'Find a server' },
  '/': { description: 'Filter features (server pages)' },
  'g d': { description: 'Your area', action: () => goto(resolve('/@me')) },
  'g r': { description: 'Reminders', action: () => goto(resolve('/@me/reminders')) },
  'g s': { description: 'API access', action: () => goto(resolve('/@me/bot')) },
  '?': { description: 'Show or hide this list', action: () => (showKeyboardShortcuts = !showKeyboardShortcuts) },
  escape: { description: 'Close a dialog' }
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
  in:fade={{ duration: prefersReducedMotion.current ? 0 : 120, delay: 250 }}
  out:fade={{ duration: prefersReducedMotion.current ? 0 : 120 }}
 >
  <div class="nav-line h-full bg-accent"></div>
 </div>
{/if}

<div class="flex flex-col lg:flex-row h-[100dvh] bg-plate-0">
 {#if !isSignIn}
  <ServerRail {data} />
 {/if}
 <main
  bind:this={mainElement}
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
