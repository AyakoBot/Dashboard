<script lang="ts">
 import { type Snippet } from 'svelte';
 import { onMount } from 'svelte';
 import { pushState } from '$app/navigation';
 import { page } from '$app/state';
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
 let rootElement = $state<HTMLDivElement>();
 let modalElement = $state<HTMLDivElement>();
 let previousFocus = $state<HTMLElement | null>(null);

 // Back closes the modal: it owns a shallow history entry while open.
 const historyId = Date.now();
 const ownsEntry = () => (page.state as { modal?: number }).modal === historyId;
 let pushed = $state(false);
 $effect(() => {
  if (pushed && !ownsEntry()) close();
 });

 let touchStartY = 0;
 let swipeCloses = false;

 // Swipe down closes only from the grab handle or when nothing under the finger is scrolled,
 // so swiping back up through a scrolled sheet scrolls instead of discarding it.
 const handleTouchStart = (e: TouchEvent) => {
  touchStartY = e.touches[0].clientY;
  const target = e.target as HTMLElement;
  swipeCloses = !!target.closest('[data-grab-handle]');
  if (swipeCloses) return;
  swipeCloses = true;
  for (let el: HTMLElement | null = target; el && el !== modalElement?.parentElement; el = el.parentElement) {
   if (el.scrollTop > 0) swipeCloses = false;
  }
 };

 const handleTouchEnd = (e: TouchEvent) => {
  if (swipeCloses && e.changedTouches[0].clientY - touchStartY > 50) close();
 };

 const handleEscape = (e: KeyboardEvent) => {
  if (e.key !== 'Escape') return;
  // Marks the key as used, so the toast region does not close a toast with the same press.
  e.preventDefault();
  close();
 };

 const handleBackdropClick = () => {
  if (closeOnBackdrop) close();
 };

 onMount(() => {
  previousFocus = document.activeElement as HTMLElement;

  // Hide everything outside the dialog: the siblings of each ancestor up to <body>.
  const hidden: Element[] = [];
  for (let el: HTMLElement | null | undefined = rootElement; el && el !== document.body; el = el.parentElement) {
   for (const sibling of Array.from(el.parentElement?.children ?? [])) {
    if (sibling !== el && !sibling.hasAttribute('aria-hidden') && !sibling.hasAttribute('inert')) {
     sibling.setAttribute('aria-hidden', 'true');
     sibling.setAttribute('inert', '');
     hidden.push(sibling);
    }
   }
  }

  pushState('', { ...page.state, modal: historyId });
  pushed = true;

  requestAnimationFrame(() => {
   isVisible = true;
   setTimeout(() => {
    if (modalElement && autoFocus) {
     const focusableElements = modalElement.querySelectorAll(
      'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
     );
     const firstFocusable = focusableElements[0] as HTMLElement;
     // A field the content marks for it comes first; otherwise the first control, usually Close.
     const preferred = modalElement.querySelector<HTMLElement>('[autofocus], [data-autofocus]');
     (preferred ?? firstFocusable ?? modalElement).focus();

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
   hidden.forEach((el) => {
    el.removeAttribute('aria-hidden');
    el.removeAttribute('inert');
   });
   // Closed by a button or Escape: drop the entry the modal pushed.
   if (ownsEntry()) history.back();
   if (previousFocus) {
    previousFocus.focus();
   }
  };
 });

</script>

<!-- svelte-scoped UnoCSS: class literals must stay inline in the attribute expression.
     From lg the dialog hangs from a fixed top offset, so content opening inside it only grows down. -->
<div
 bind:this={rootElement}
 class={clsx(
  'fixed inset-0 z-[9999] flex items-end md:items-center lg:items-start justify-center md:p-4 lg:pt-[12vh]',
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
   'relative w-full max-h-[90vh] lg:max-h-[84vh] overflow-auto',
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
  <div data-grab-handle class="md:hidden pt-3 pb-2" aria-hidden="true">
   <div class="w-10 h-1 rounded-full bg-plate-4 mx-auto"></div>
  </div>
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
