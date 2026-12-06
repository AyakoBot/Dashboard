<script lang="ts">
 import { enhance } from '$app/forms';
 import EmptyState from '$lib/components/generic/EmptyState.svelte';
 import Modal from '$lib/components/generic/Modal.svelte';
 import Reminder from '$lib/components/layout/@me/reminder/Reminder.svelte';
 import { addNotification } from '$lib/components/layout/NotificationToast.svelte';
 import { fly } from 'svelte/transition';
 import type { PageServerData } from './$types';

 const { data }: { data: PageServerData } = $props();
 // Deliberate local copy: optimistic mutations must not touch the load data.
 // svelte-ignore state_referenced_locally
 let reminders = $state(data.reminders || []);
 let open = $state<boolean>(false);
 let searchQuery = $state('');
 let filterType = $state<'all' | 'upcoming'>('all');

 const filteredReminders = $derived(
  reminders.filter((reminder) => {
   const matchesSearch = reminder.reason.toLowerCase().includes(searchQuery.toLowerCase());
   const now = Date.now();

   if (filterType === 'upcoming') return matchesSearch && reminder.endTime > now;
   return matchesSearch;
  })
 );

 const groupedReminders: Record<string, typeof reminders> = $derived(
  (() => {
   const groups: Record<string, typeof reminders> = {};
   for (const reminder of filteredReminders) {
    const date = new Date(reminder.endTime);
    const key = date.toDateString();
    if (!groups[key]) groups[key] = [];
    groups[key].push(reminder);
   }
   return groups;
  })()
 );

 const ondelete = (id: number) => {
  if (!reminders) return;

  const temp = reminders.filter((r) => r.id !== id);
  reminders = temp;

  addNotification({
   type: 'success',
   title: 'Reminder deleted',
   message: 'The reminder has been successfully removed.'
  });
 };

 const upcomingReminders = $derived(reminders.filter((reminder) => reminder.endTime > Date.now()));
 const upcomingCount = $derived(upcomingReminders.length);
 const totalReminders = $derived(reminders.length);
 const nextReminderLabel = $derived(() => {
  const next = upcomingReminders.toSorted((a, b) => a.endTime - b.endTime)[0];
  if (!next) return 'None scheduled';
  const diffMs = next.endTime - Date.now();
  if (diffMs <= 0) return 'Due now';
  const diffMinutes = Math.ceil(diffMs / (1000 * 60));
  if (diffMinutes < 60) return `${diffMinutes} min`;
  const diffHours = Math.ceil(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours} hr${diffHours === 1 ? '' : 's'}`;
  const diffDays = Math.ceil(diffHours / 24);
  return `${diffDays} day${diffDays === 1 ? '' : 's'}`;
 });

 const filterOptions = [
  { id: 'all', label: 'All' },
  { id: 'upcoming', label: 'Upcoming' }
 ] as const;

 const pad = (value: number) => value.toString().padStart(2, '0');
 const formatLocalDate = (date: Date) =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
 const formatLocalTime = (date: Date) => `${pad(date.getHours())}:${pad(date.getMinutes())}`;

 const quickSelections = [
  {
   label: 'In 1 hour',
   getTarget: () => {
    const target = new Date();
    target.setHours(target.getHours() + 1);
    return target;
   }
  },
  {
   label: 'Tomorrow morning',
   getTarget: () => {
    const target = new Date();
    target.setDate(target.getDate() + 1);
    target.setHours(9, 0, 0, 0);
    return target;
   }
  },
  {
   label: 'Next week',
   getTarget: () => {
    const target = new Date();
    target.setDate(target.getDate() + 7);
    target.setHours(9, 0, 0, 0);
    return target;
   }
  }
 ];

 let dateInput = $state<HTMLInputElement | null>(null);
 let timeInput = $state<HTMLInputElement | null>(null);

 const applyQuickSelection = (getTarget: () => Date) => {
  const targetDateInput = $state.snapshot(dateInput);
  const targetTimeInput = $state.snapshot(timeInput);
  if (!targetDateInput || !targetTimeInput) return;
  const target = getTarget();
  const dateValue = formatLocalDate(target);
  const timeValue = formatLocalTime(target);
  targetDateInput.value = dateValue;
  targetTimeInput.value = timeValue;
  targetDateInput.dispatchEvent(new Event('input', { bubbles: true }));
  targetTimeInput.dispatchEvent(new Event('input', { bubbles: true }));
  targetDateInput.dispatchEvent(new Event('change', { bubbles: true }));
  targetTimeInput.dispatchEvent(new Event('change', { bubbles: true }));
 };
</script>

<svelte:head>
 <title>Reminders · Ayako Dashboard</title>
</svelte:head>

<div class="p-6 lg:p-10">
 <div class="mx-auto max-w-4xl space-y-10">
  <header>
   <p class="font-mono text-xs uppercase tracking-wide text-accent">Personal · Reminders</p>
   <div class="mt-2 flex flex-wrap items-start justify-between gap-4">
    <div>
     <h1 class="font-display text-2xl font-700 tracking-tight text-paper">Reminders</h1>
     <p class="text-paper-dim mt-2 max-w-prose">
      Schedule a note and Ayako will deliver it straight to your DMs right on time.
     </p>
    </div>
    <!-- One primary per region: while the list is empty, the EmptyState carries the CTA -->
    {#if reminders.length > 0}
     <button type="button" class="btn-primary px-4 py-2 text-sm" onclick={() => (open = true)}>
      <span class="i-tabler-plus" aria-hidden="true"></span>
      Create Reminder
     </button>
    {/if}
   </div>
  </header>

  <section class="flex flex-wrap gap-x-10 gap-y-3" aria-label="Reminder summary">
   <div>
    <p class="section-label">Total</p>
    <p class="mt-1 font-mono text-lg text-paper">{totalReminders}</p>
   </div>
   <div>
    <p class="section-label">Upcoming</p>
    <p class="mt-1 font-mono text-lg text-paper">{upcomingCount}</p>
   </div>
   <div>
    <p class="section-label">Next Reminder</p>
    <p class="mt-1 font-mono text-lg text-paper">{nextReminderLabel()}</p>
   </div>
  </section>

  <section class="space-y-3">
   <div class="relative">
    <input
     type="text"
     class="input-base pl-9 pr-9 text-sm"
     placeholder="Search reminders by note"
     bind:value={searchQuery}
    />
    <span
     class="i-tabler-search pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-paper-faint"
     aria-hidden="true"
    ></span>
    {#if searchQuery}
     <button
      type="button"
      class="absolute right-2 top-1/2 -translate-y-1/2 rounded-sm p-1 text-paper-faint transition-colors duration-120 hover:text-paper focus-ring"
      aria-label="Clear search"
      onclick={() => (searchQuery = '')}
     >
      <span class="i-tabler-x block" aria-hidden="true"></span>
     </button>
    {/if}
   </div>

   <div class="flex flex-wrap items-center gap-2">
    {#each filterOptions as option (option.id)}
     <button
      type="button"
      class={[
       filterType === option.id
        ? 'btn-secondary px-3 py-1.5 text-sm'
        : 'btn-ghost px-3 py-1.5 text-sm'
      ]}
      onclick={() => (filterType = option.id)}
     >
      {option.label}
     </button>
    {/each}
   </div>

   <p class="text-xs text-paper-faint">
    Showing {filteredReminders.length} of {totalReminders} reminder{totalReminders === 1
     ? ''
     : 's'}
   </p>

   {#if filteredReminders.length === 0}
    {#if reminders.length === 0}
     <EmptyState
      illustration="empty"
      title="No reminders yet"
      description="Create your first reminder and Ayako will notify you when it's time."
      actionLabel="Create your first reminder"
      actionIcon="i-tabler-bell-plus"
      onAction={() => (open = true)}
     />
    {:else}
     <EmptyState
      illustration="search"
      title="No reminders match your filters"
      description="Try clearing your search or switch back to all reminders."
      actionLabel="Clear filters"
      onAction={() => {
       searchQuery = '';
       filterType = 'all';
      }}
     />
    {/if}
   {:else}
    <div class="space-y-6 pt-3">
     {#each Object.entries(groupedReminders) as [date, dateReminders], index (date)}
      <section transition:fly={{ y: 4, duration: 180, delay: index * 50 }}>
       <h2 class="section-label">{date}</h2>
       <div class="panel mt-2 overflow-hidden divide-y divide-line">
        {#each dateReminders.toSorted((a, b) => a.endTime - b.endTime) as reminder (reminder.id)}
         <Reminder {reminder} {ondelete} />
        {/each}
       </div>
      </section>
     {/each}
    </div>
   {/if}
  </section>

  <section class="border-t border-line pt-6">
   <h2 class="text-lg font-600 text-paper">Helpful hints</h2>
   <ul class="mt-3 space-y-2 text-sm text-paper-dim">
    <li class="flex items-start gap-3">
     <span class="i-tabler-calendar-event mt-0.5 shrink-0 text-info" aria-hidden="true"></span>
     <span>Group reminders by day to scan what is coming up at a glance.</span>
    </li>
    <li class="flex items-start gap-3">
     <span class="i-tabler-check mt-0.5 shrink-0 text-success" aria-hidden="true"></span>
     <span>Use filters to focus on upcoming notifications when triaging.</span>
    </li>
    <li class="flex items-start gap-3">
     <span class="i-tabler-alert-triangle mt-0.5 shrink-0 text-warning" aria-hidden="true"></span>
     <span>Remember: deleting a reminder removes it permanently.</span>
    </li>
   </ul>
  </section>
 </div>
</div>

{#if open}
 <Modal
  author="Create New Reminder"
  description="Set a reminder and Ayako will notify you at the specified time"
  close={() => (open = false)}
 >
  <form
   use:enhance={({ formData }) => {
    // Local date and time in the user's own timezone.
    const endTime = new Date(`${formData.get('date')}T${formData.get('time')}`).getTime();
    formData.set('endTime', String(endTime));

    return async ({ result }) => {
     if (result.type === 'success' && result.data?.reminder) {
      reminders = [...reminders, result.data.reminder as (typeof reminders)[number]];
      open = false;
      addNotification({ type: 'success', title: 'Reminder created', message: 'Your reminder is set.' });
      return;
     }
     addNotification({
      type: 'error',
      title: 'Reminder not created',
      message:
       (result.type === 'failure' && (result.data?.message as string)) ||
       'The reminder could not be created. Try again later.'
     });
    };
   }}
   action="?/reminder"
   method="post"
   class="space-y-6"
  >
   <div class="space-y-4">
    <div>
     <label for="reason" class="mb-2 block text-sm font-500 text-paper">
      What would you like to be reminded about?
     </label>
     <textarea
      id="reason"
      name="reason"
      required
      maxlength="2000"
      minlength="1"
      rows="4"
      placeholder="e.g., Team meeting, Birthday party, Project deadline..."
      class="input-base resize-none"
     ></textarea>
     <div class="mt-1 text-right text-xs text-paper-faint">Max 2000 characters</div>
    </div>

    <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
     <div>
      <label for="date" class="mb-2 block text-sm font-500 text-paper">Reminder Date</label>
      <input
       type="date"
       id="date"
       name="date"
       required
       min={new Date().toISOString().split('T')[0]}
       class="input-base"
       bind:this={dateInput}
      />
     </div>

     <div>
      <label for="time" class="mb-2 block text-sm font-500 text-paper">Reminder Time</label>
      <input type="time" id="time" name="time" required class="input-base" bind:this={timeInput} />
     </div>
    </div>

    <div>
     <p class="mb-2 text-sm font-500 text-paper">Quick select:</p>
     <div class="flex flex-wrap gap-2">
      {#each quickSelections as option (option.label)}
       <button
        type="button"
        class="btn-secondary px-3 py-1.5 text-sm"
        onclick={() => applyQuickSelection(option.getTarget)}
       >
        {option.label}
       </button>
      {/each}
     </div>
    </div>
   </div>


   <div class="flex justify-end gap-3 border-t border-line pt-4">
    <button type="button" onclick={() => (open = false)} class="btn-ghost px-4 py-2 text-sm">
     Cancel
    </button>
    <button type="submit" class="btn-primary px-4 py-2 text-sm">Create Reminder</button>
   </div>
  </form>
 </Modal>
{/if}
