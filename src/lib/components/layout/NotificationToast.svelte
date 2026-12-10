<script module lang="ts">
 export { addNotification } from '$lib/stores/notifications.svelte.js';
</script>

<script lang="ts">
 import clsx from 'clsx';
 import { fly } from 'svelte/transition';
 import { flip } from 'svelte/animate';
 import { quintOut } from 'svelte/easing';
 import { prefersReducedMotion } from 'svelte/motion';
 import { page } from '$app/state';
 import {
  notificationStore,
  pauseNotification,
  removeNotification,
  resumeNotification,
  type NotificationType
 } from '$lib/stores/notifications.svelte.js';

 const notifications = $derived(notificationStore.notifications);

 // On a server from lg the chat sheet fills the right edge; the toasts sit to its left, off the composer.
 const besideChat = $derived(!!page.params.guildId && !!page.data.guild?.hasBot);

 // Hovered or holding focus, a toast and its bar wait. Deferred so :hover and focus have settled.
 const hold = (id: string, node: HTMLElement) =>
  setTimeout(() =>
   node.matches(':hover, :focus-within') ? pauseNotification(id) : resumeNotification(id)
  );

 // Where focus came from when it entered a toast; a keyboard dismissal hands it back there.
 let region = $state<HTMLElement | null>(null);
 let cameFrom: HTMLElement | null = null;
 const dismiss = (id: string) => {
  const hadFocus = !!region?.contains(document.activeElement);
  removeNotification(id);
  if (hadFocus && cameFrom?.isConnected) cameFrom.focus();
 };
 const onkeydown = (e: KeyboardEvent) => {
  if (e.key !== 'Escape' || e.defaultPrevented || !notifications.length) return;
  // A dialog owns Escape while it is open.
  if (document.querySelector('[aria-modal="true"]')) return;
  dismiss(notifications[notifications.length - 1].id);
 };

 /* Runtime icon-name lookup is sanctioned: these i-tabler-* names
    are in the uno.config.ts safelist. Color classes must stay as
    literal conditionals in the class attribute (see below) so
    svelte-scoped compiles them. */
 const iconMap: Record<NotificationType, string> = {
  success: 'i-tabler-circle-check',
  error: 'i-tabler-exclamation-circle',
  warning: 'i-tabler-alert-triangle',
  info: 'i-tabler-info-circle'
 };

 /* A slip pushed in from the edge: it slides the width of the margin and its tilt settles flat.
    quintOut is --ease-organic. Svelte runs transitions outside the stylesheet, so the global
    reduced-motion rule cannot reach them; the duration is zeroed here. */
 const slipIn = (_node: Element) => ({
  duration: prefersReducedMotion.current ? 0 : 280,
  easing: quintOut,
  css: (t: number, u: number) =>
   `opacity: ${t}; transform: translateX(${u * 14}px) rotate(${u * 1.5}deg);`
 });
</script>

<svelte:window {onkeydown} />

<!-- Notification Container: below lg it keeps both screen edges clear and sits above the Views tab bar. -->
<div
 bind:this={region}
 class={['fixed left-4 right-4 bottom-16 sm:left-auto lg:bottom-4 z-50 space-y-2 pointer-events-none max-w-md', besideChat && 'beside-chat']}
 onfocusin={(e) => {
  if (e.relatedTarget instanceof HTMLElement && !region?.contains(e.relatedTarget)) cameFrom = e.relatedTarget;
 }}
 role="region"
 aria-label="Notifications"
 aria-live="polite"
 aria-relevant="additions text"
>
 {#each notifications as notification (notification.id)}
  <div
   class="toast panel-2 shadow-overlay p-4 pointer-events-auto"
   onmouseenter={(e) => hold(notification.id, e.currentTarget)}
   onmouseleave={(e) => hold(notification.id, e.currentTarget)}
   onfocusin={(e) => hold(notification.id, e.currentTarget)}
   onfocusout={(e) => hold(notification.id, e.currentTarget)}
   role="alert"
   aria-live={notification.type === 'error' ? 'assertive' : 'polite'}
   in:slipIn
   out:fly={{ y: 4, duration: prefersReducedMotion.current ? 0 : 180 }}
   animate:flip={{ duration: prefersReducedMotion.current ? 0 : 200 }}
  >
   <div class="flex items-start gap-3">
    <!-- Icon -->
    <span
     class={clsx(
      iconMap[notification.type],
      notification.type === 'success' && 'text-success',
      notification.type === 'error' && 'text-danger',
      notification.type === 'warning' && 'text-warning',
      notification.type === 'info' && 'text-info',
      'text-xl mt-0.5 flex-shrink-0'
     )}
     aria-hidden="true"
    ></span>

    <!-- Content -->
    <div class="flex-1 min-w-0">
     <h4 class="text-sm font-600 text-paper" id="notification-{notification.id}-title">
      {notification.title}
     </h4>
     {#if notification.message}
      <p class="text-sm text-paper-dim mt-1" id="notification-{notification.id}-message">
       {notification.message}
      </p>
     {/if}

     {#if notification.action}
      <button
       onclick={notification.action.onClick}
       class="btn-link text-sm mt-2"
       aria-describedby="notification-{notification.id}-title notification-{notification.id}-message"
      >
       {notification.action.label}
      </button>
     {/if}
    </div>

    <!-- Close Button -->
    <button
     onclick={() => dismiss(notification.id)}
     class="btn-ghost p-1 flex-shrink-0"
     aria-label="Dismiss notification: {notification.title}"
    >
     <span class="i-tabler-x text-lg" aria-hidden="true"></span>
    </button>
   </div>

   <!-- Progress Bar (cosmetic; the store timer is authoritative) -->
   {#if notification.duration}
    <div
     class="mt-3 h-0.5 bg-plate-4 rounded-full overflow-hidden"
     role="progressbar"
     aria-label="Notification auto-dismiss timer"
     aria-valuemin="0"
     aria-valuemax="100"
     aria-hidden="true"
    >
     {#key notification.repeats}
      <div
       class="h-full bg-paper-faint animate-shrink"
       style="animation-duration: {notification.duration}ms;"
      ></div>
     {/key}
    </div>
   {/if}
  </div>
 {/each}
</div>

<style>
 @keyframes shrink {
  from {
   width: 100%;
  }
  to {
   width: 0%;
  }
 }

 .animate-shrink {
  animation: shrink linear forwards;
 }
 .toast:hover .animate-shrink,
 .toast:focus-within .animate-shrink {
  animation-play-state: paused;
 }

 /* The chat sheet's widths from the guild layout (20, 28, 34rem) plus the usual 1rem margin. */
 @media (min-width: 1024px) {
  .beside-chat {
   right: calc(20rem + 1rem);
  }
 }
 @media (min-width: 1280px) {
  .beside-chat {
   right: calc(28rem + 1rem);
  }
 }
 @media (min-width: 1536px) {
  .beside-chat {
   right: calc(34rem + 1rem);
  }
 }
</style>
