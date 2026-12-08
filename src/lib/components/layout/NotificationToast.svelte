<script module lang="ts">
 export { addNotification } from '$lib/stores/notifications.svelte.js';
</script>

<script lang="ts">
 import clsx from 'clsx';
 import { fly } from 'svelte/transition';
 import { flip } from 'svelte/animate';
 import { quintOut } from 'svelte/easing';
 import { prefersReducedMotion } from 'svelte/motion';
 import {
  notificationStore,
  removeNotification,
  type NotificationType
 } from '$lib/stores/notifications.svelte.js';

 const notifications = $derived(notificationStore.notifications);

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

<!-- Notification Container: below lg it keeps both screen edges clear and sits above the Views tab bar. -->
<div
 class="fixed left-4 right-4 bottom-16 sm:left-auto lg:bottom-4 z-50 space-y-2 pointer-events-none max-w-md"
 role="region"
 aria-label="Notifications"
 aria-live="polite"
 aria-relevant="additions text"
>
 {#each notifications as notification (notification.id)}
  <div
   class="panel-2 shadow-overlay p-4 pointer-events-auto"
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
     onclick={() => removeNotification(notification.id)}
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
     <div
      class="h-full bg-paper-faint animate-shrink"
      style="animation-duration: {notification.duration}ms;"
     ></div>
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
</style>
