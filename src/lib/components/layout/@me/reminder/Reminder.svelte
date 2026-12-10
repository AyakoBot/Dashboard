<script lang="ts">
 import { PUBLIC_FORWARD } from '$env/static/public';
 import Timestamp from '$lib/components/generic/Timestamp.svelte';
 import { addNotification } from '$lib/components/layout/NotificationToast.svelte';
 import type { ReminderItem } from '$lib/scripts/v3.js';

 const { reminder, ondelete }: { reminder: ReminderItem; ondelete: (id: number) => void } =
  $props();

 let busy = $state(false);

 // makeRequest cannot tell a 204 from a failure, so the answer is read here.
 const del = async () => {
  busy = true;
  const res = await fetch(PUBLIC_FORWARD, {
   method: 'POST',
   headers: { 'Content-Type': 'application/json' },
   body: JSON.stringify({ method: 'DELETE', path: `/@me/reminders/${reminder.id}` })
  }).catch(() => null);
  busy = false;

  if (res?.ok) return ondelete(reminder.id);
  const body = (await res?.json().catch(() => null)) as { message?: string } | null;
  addNotification({
   type: 'error',
   title: 'Reminder not deleted',
   message: body?.message || 'The reminder could not be deleted. Try again later.'
  });
 };
</script>

<div class="flex flex-wrap items-center justify-between gap-3 p-3">
 <p class="min-w-0 flex-1 break-words text-sm text-paper">{reminder.reason}</p>

 <div class="flex shrink-0 flex-wrap items-center gap-2">
  <Timestamp time={reminder.endTime} type="R" />
  <!-- The group heading names the day; the row adds only the time. -->
  <Timestamp time={reminder.endTime} type="t" />
  <button
   type="button"
   class="btn-danger-quiet px-2 py-1 text-sm"
   aria-label="Delete reminder: {reminder.reason}"
   title="Delete reminder"
   disabled={busy}
   onclick={del}
  >
   <span class="i-tabler-x block" aria-hidden="true"></span>
  </button>
 </div>
</div>
