<script lang="ts">
 import clsx from 'clsx';

 interface Props {
  message: string;
  type?: 'success' | 'error' | 'info' | 'warning';
  onClose: () => void;
  duration?: number;
 }

 const { message, type = 'info', onClose, duration = 5000 }: Props = $props();

 $effect(() => {
  if (duration > 0) {
   const timer = setTimeout(onClose, duration);
   return () => clearTimeout(timer);
  }
 });

 const iconMap = {
  success: 'i-tabler-circle-check',
  error: 'i-tabler-circle-x',
  warning: 'i-tabler-alert-triangle',
  info: 'i-tabler-info-circle'
 };

 const getAriaLabel = () => {
  const labels = {
   success: 'Success notification',
   error: 'Error notification',
   warning: 'Warning notification',
   info: 'Information notification'
  };
  return labels[type];
 };
</script>

<div
 role="status"
 aria-live="polite"
 aria-atomic="true"
 aria-label={getAriaLabel()}
 class="flex items-center gap-3 p-4 min-w-[300px] max-w-[500px] panel-2 shadow-overlay toast-enter"
>
 <span
  class={clsx(
   iconMap[type],
   type === 'success' && 'text-success',
   type === 'error' && 'text-danger',
   type === 'warning' && 'text-warning',
   type === 'info' && 'text-info',
   'text-xl flex-shrink-0'
  )}
  aria-hidden="true"
 ></span>
 <p class="flex-1 text-sm text-paper m-0">{message}</p>
 <button
  type="button"
  onclick={onClose}
  aria-label="Dismiss notification"
  class="btn-ghost flex-shrink-0 p-1"
 >
  <span class="i-tabler-x text-base" aria-hidden="true"></span>
 </button>
</div>

<style>
 @keyframes toast-slide-in {
  from {
   transform: translateX(100%);
   opacity: 0;
  }
  to {
   transform: translateX(0);
   opacity: 1;
  }
 }

 .toast-enter {
  animation: toast-slide-in 180ms var(--ease-out);
 }

 @media (prefers-reduced-motion: reduce) {
  .toast-enter {
   animation: none;
  }
 }
</style>
