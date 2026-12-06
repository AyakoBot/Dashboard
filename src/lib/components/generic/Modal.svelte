<script lang="ts">
 import { type Snippet } from 'svelte';
 import { onMount } from 'svelte';
 import clsx from 'clsx';

 interface ModalProps {
  children: Snippet;
  authorImg?: string;
  author?: string;
  title?: string;
  description?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl' | 'full';
  /** Legacy visual prop — accepted but inert; every modal renders the Folio panel. */
  variant?: 'default' | 'glass' | 'minimal';
  showClose?: boolean;
  closeOnBackdrop?: boolean;
  animate?: boolean;
  autoFocus?: boolean;
  close: () => void;
 }

 const {
  children,
  authorImg = '',
  author = '',
  title = '',
  description = '',
  size = 'md',
  showClose = true,
  closeOnBackdrop = true,
  animate = true,
  autoFocus = true,
  close
 }: ModalProps = $props();

 let isVisible = $state(false);
 let modalElement = $state<HTMLDivElement>();
 let previousFocus = $state<HTMLElement | null>(null);

 let touchStartY = $state(0);
 let touchEndY = $state(0);

 const handleTouchStart = (e: TouchEvent) => {
  touchStartY = e.touches[0].clientY;
 };

 const handleTouchEnd = (e: TouchEvent) => {
  touchEndY = e.changedTouches[0].clientY;
  if (touchEndY - touchStartY > 50) {
   close();
  }
 };

 const handleEscape = (e: KeyboardEvent) => {
  if (e.key === 'Escape') close();
 };

 const handleBackdropClick = () => {
  if (closeOnBackdrop) close();
 };

 onMount(() => {
  previousFocus = document.activeElement as HTMLElement;

  const mainContent = document.querySelectorAll('body > *:not([data-modal-root])');
  mainContent.forEach((el) => el.setAttribute('aria-hidden', 'true'));

  requestAnimationFrame(() => {
   isVisible = true;
   setTimeout(() => {
    if (modalElement && autoFocus) {
     const focusableElements = modalElement.querySelectorAll(
      'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
     );
     const firstFocusable = focusableElements[0] as HTMLElement;
     if (firstFocusable) {
      firstFocusable.focus();
     } else {
      modalElement.focus();
     }

     const lastFocusable = focusableElements[focusableElements.length - 1] as HTMLElement;

     const handleTab = (e: KeyboardEvent) => {
      if (e.key !== 'Tab') return;

      if (e.shiftKey) {
       if (document.activeElement === firstFocusable) {
        e.preventDefault();
        lastFocusable?.focus();
       }
      } else {
       if (document.activeElement === lastFocusable) {
        e.preventDefault();
        firstFocusable?.focus();
       }
      }
     };

     modalElement.addEventListener('keydown', handleTab);
    }
   }, 100);
  });

  document.addEventListener('keydown', handleEscape);
  document.body.style.overflow = 'hidden';

  return () => {
   document.removeEventListener('keydown', handleEscape);
   document.body.style.overflow = '';
   mainContent.forEach((el) => el.removeAttribute('aria-hidden'));
   if (previousFocus) {
    previousFocus.focus();
   }
  };
 });

</script>

<!-- svelte-scoped UnoCSS: class literals must stay inline in the attribute expression -->
<div
 class={clsx(
  'fixed inset-0 z-[9999] flex items-end md:items-center justify-center md:p-4',
  'bg-plate-0/60',
  animate && 'transition-opacity duration-180 ease-out',
  isVisible ? 'opacity-100' : 'opacity-0'
 )}
 onclick={handleBackdropClick}
 role="presentation"
 data-modal-root
>
 <div
  bind:this={modalElement}
  class={clsx(
   'relative w-full max-h-[90vh] overflow-auto',
   'bg-plate-1 border border-line rounded-t-lg md:rounded-lg shadow-overlay',
   size === 'sm' && 'max-w-md',
   size === 'md' && 'max-w-2xl',
   size === 'lg' && 'max-w-4xl',
   size === 'xl' && 'max-w-6xl',
   size === 'full' && 'max-w-[95vw]',
   animate && 'transition-all duration-180 ease-out',
   isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-2'
  )}
  onclick={(e) => e.stopPropagation()}
  onkeydown={(e) => {
   if (e.key !== 'Escape') e.stopPropagation();
  }}
  ontouchstart={handleTouchStart}
  ontouchend={handleTouchEnd}
  role="dialog"
  tabindex="-1"
  aria-modal="true"
  aria-labelledby={title || author ? 'modal-title' : undefined}
  aria-describedby={description ? 'modal-description' : undefined}
  aria-live="polite"
 >
  <div class="md:hidden w-10 h-1 rounded-full bg-plate-4 mx-auto mt-3 mb-2" aria-hidden="true"></div>
  {#if showClose}
   <button
    aria-label="Close modal"
    class="btn-ghost absolute top-4 right-4 p-2 z-10"
    onclick={close}
    type="button"
   >
    <span class="i-tabler-x text-xl block" aria-hidden="true"></span>
   </button>
  {/if}

  <div class="p-5 md:p-6">
   {#if author || authorImg || title}
    <div class="mb-6">
     {#if author || authorImg}
      <div class="flex items-center gap-3 mb-4">
       {#if authorImg}
        <img
         src={authorImg}
         width="40"
         height="40"
         alt={author || 'Author'}
         class="rounded-full border border-line"
        />
       {/if}
       {#if author}
        <div>
         <div id="modal-title" class="text-lg font-600 text-paper">{author}</div>
         {#if description}
          <div id="modal-description" class="text-sm text-paper-dim">{description}</div>
         {/if}
        </div>
       {/if}
      </div>
     {/if}

     {#if title && !author}
      <h2 id="modal-title" class="text-lg font-600 text-paper mb-1">
       {title}
      </h2>
      {#if description}
       <p id="modal-description" class="text-sm text-paper-dim">
        {description}
       </p>
      {/if}
     {/if}

     <div class="mt-4 border-t border-line" role="separator" aria-hidden="true"></div>
    </div>
   {/if}

   {@render children()}
  </div>
 </div>
</div>
