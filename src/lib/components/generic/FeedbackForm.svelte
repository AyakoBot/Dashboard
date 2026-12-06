<script lang="ts">
 import clsx from 'clsx';
 import { fade, fly } from 'svelte/transition';

 interface FeedbackFormProps {
  isOpen?: boolean;
  onClose?: () => void;
  onSubmit?: (feedback: FeedbackData) => void;
 }

 interface FeedbackData {
  type: 'bug' | 'feature' | 'improvement' | 'other';
  rating?: number;
  message: string;
  email?: string;
 }

 const { isOpen = false, onClose, onSubmit }: FeedbackFormProps = $props();

 let feedbackType = $state<FeedbackData['type']>('improvement');
 let rating = $state(0);
 let message = $state('');
 let email = $state('');
 let isSubmitting = $state(false);
 let isMinimized = $state(false);

 const feedbackTypes = [
  { value: 'bug', label: 'Bug Report' },
  { value: 'feature', label: 'Feature Request' },
  { value: 'improvement', label: 'Improvement' },
  { value: 'other', label: 'Other' }
 ];

 const handleSubmit = async () => {
  if (!message.trim()) return;

  isSubmitting = true;

  const feedbackData: FeedbackData = {
   type: feedbackType,
   rating: rating || undefined,
   message: message.trim(),
   email: email.trim() || undefined
  };

  // Simulate submission
  await new Promise((resolve) => setTimeout(resolve, 1000));

  if (onSubmit) onSubmit(feedbackData);

  // Reset form
  feedbackType = 'improvement';
  rating = 0;
  message = '';
  email = '';
  isSubmitting = false;

  if (onClose) onClose();
 };

 const handleKeydown = (e: KeyboardEvent) => {
  if (e.key === 'Escape' && onClose) onClose();
 };
</script>

<svelte:window onkeydown={handleKeydown} />

{#if isOpen}
 <div class="fixed bottom-6 right-6 z-50" transition:fly={{ y: 4, duration: 180 }}>
  {#if isMinimized}
   <!-- Minimized state -->
   <button
    onclick={() => (isMinimized = false)}
    class="btn-secondary h-11 w-11 rounded-full"
    aria-label="Expand feedback form"
   >
    <span class="i-tabler-message-circle text-lg" aria-hidden="true"></span>
   </button>
  {:else}
   <!-- Expanded form -->
   <div class="panel shadow-overlay w-80 overflow-hidden" transition:fade={{ duration: 180 }}>
    <!-- Header -->
    <div class="flex items-center justify-between border-b border-line px-4 py-3">
     <h3 class="flex items-center gap-2 text-sm font-600 text-paper">
      <span class="i-tabler-message-report text-accent" aria-hidden="true"></span>
      Send Feedback
     </h3>
     <div class="flex items-center gap-1">
      <button
       onclick={() => (isMinimized = true)}
       class="btn-ghost h-8 w-8 rounded-sm"
       aria-label="Minimize"
      >
       <span class="i-tabler-minus" aria-hidden="true"></span>
      </button>
      {#if onClose}
       <button onclick={onClose} class="btn-ghost h-8 w-8 rounded-sm" aria-label="Close">
        <span class="i-tabler-x" aria-hidden="true"></span>
       </button>
      {/if}
     </div>
    </div>

    <!-- Form content -->
    <form
     onsubmit={(e) => {
      e.preventDefault();
      handleSubmit();
     }}
     class="space-y-4 p-4"
    >
     <!-- Feedback type -->
     <fieldset>
      <legend class="mb-2 text-sm font-500 text-paper">What's this about?</legend>
      <div class="grid grid-cols-2 gap-2">
       {#each feedbackTypes as type (type.value)}
        <button
         type="button"
         onclick={() => (feedbackType = type.value as FeedbackData['type'])}
         aria-pressed={feedbackType === type.value}
         class={clsx(
          'btn-secondary justify-start gap-1.5 px-2.5 py-2 text-xs',
          feedbackType === type.value && 'border-accent text-accent'
         )}
        >
         <!-- Icon classes stay static literals so svelte-scoped UnoCSS compiles them. -->
         <span
          class={clsx(
           'shrink-0',
           type.value === 'bug' && 'i-tabler-bug',
           type.value === 'feature' && 'i-tabler-bulb',
           type.value === 'improvement' && 'i-tabler-trending-up',
           type.value === 'other' && 'i-tabler-message'
          )}
          aria-hidden="true"
         ></span>
         {type.label}
        </button>
       {/each}
      </div>
     </fieldset>

     <!-- Rating -->
     <fieldset>
      <legend class="mb-2 text-sm font-500 text-paper">How would you rate your experience?</legend>
      <div class="flex gap-1">
       {#each [1, 2, 3, 4, 5] as star (star)}
        <button
         type="button"
         onclick={() => (rating = star)}
         aria-label={`Rate ${star} star${star > 1 ? 's' : ''}`}
         class={clsx(
          'focus-ring flex h-8 w-8 items-center justify-center rounded-sm text-lg transition-colors duration-120 ease-out',
          rating >= star ? 'text-warning' : 'text-paper-faint hover:text-paper-dim'
         )}
        >
         <span
          class={rating >= star ? 'i-tabler-star-filled' : 'i-tabler-star'}
          aria-hidden="true"
         ></span>
        </button>
       {/each}
      </div>
     </fieldset>

     <!-- Message -->
     <div>
      <label for="feedback-message" class="mb-2 block text-sm font-500 text-paper">
       Tell us more
      </label>
      <textarea
       id="feedback-message"
       bind:value={message}
       required
       rows="3"
       placeholder="Share your thoughts, report an issue, or suggest an improvement..."
       class="input-base resize-none text-sm"
      ></textarea>
     </div>

     <!-- Email (optional) -->
     <div>
      <label for="feedback-email" class="mb-2 block text-sm font-500 text-paper">
       Email (optional)
       <span class="font-400 text-paper-faint">for follow-up</span>
      </label>
      <input
       id="feedback-email"
       type="email"
       bind:value={email}
       placeholder="your@email.com"
       class="input-base text-sm"
      />
     </div>

     <!-- Submit -->
     <button
      type="submit"
      disabled={isSubmitting || !message.trim()}
      class="btn-primary w-full px-4 py-2 text-sm"
     >
      {#if isSubmitting}
       <span class="i-tabler-loader-2 animate-spin" aria-hidden="true"></span>
       Sending...
      {:else}
       <span class="i-tabler-send" aria-hidden="true"></span>
       Send Feedback
      {/if}
     </button>
    </form>

    <!-- Footer -->
    <div class="border-t border-line bg-plate-2 px-4 py-2 text-center">
     <p class="text-xs text-paper-faint">Your feedback helps us improve</p>
    </div>
   </div>
  {/if}
 </div>
{/if}
