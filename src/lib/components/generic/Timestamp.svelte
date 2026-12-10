<script module lang="ts">
 // Discord's "R" style, also used by summaries that must word a time exactly as the row beside it.
 // Relative time is computed ONCE at render and does not live-tick: deliberate,
 // matching the original behavior (Discord-style snapshot, no interval).
 export const relativeTime = (time: number) => {
  const diff = time - Date.now();
  const seconds = Math.abs(Math.floor(diff / 1000));
  const minutes = Math.abs(Math.floor(seconds / 60));
  const hours = Math.abs(Math.floor(minutes / 60));
  const days = Math.abs(Math.floor(hours / 24));
  const months = Math.abs(Math.floor(days / 30));
  const years = Math.abs(Math.floor(months / 12));

  if (diff > 0) {
   if (years) return `In ${years} year${years > 1 ? 's' : ''}`;
   if (months) return `In ${months} month${months > 1 ? 's' : ''}`;
   if (days) return `In ${days} day${days > 1 ? 's' : ''}`;
   if (hours) return `In ${hours} hour${hours > 1 ? 's' : ''}`;
   if (minutes) return `In ${minutes} minute${minutes > 1 ? 's' : ''}`;
   if (seconds) return `In ${seconds} second${seconds > 1 ? 's' : ''}`;
   return 'Just now';
  }
  if (years) return `${years} year${years > 1 ? 's' : ''} ago`;
  if (months) return `${months} month${months > 1 ? 's' : ''} ago`;
  if (days) return `${days} day${days > 1 ? 's' : ''} ago`;
  if (hours) return `${hours} hour${hours > 1 ? 's' : ''} ago`;
  if (minutes) return `${minutes} minute${minutes > 1 ? 's' : ''} ago`;
  if (seconds) return `${seconds} second${seconds > 1 ? 's' : ''} ago`;
  return 'Just now';
 };
</script>

<script lang="ts">
 const { time, type = 'F' }: { time: number; type?: 'd' | 'D' | 't' | 'T' | 'f' | 'F' | 'R' } =
  $props();
 const date = $derived(new Date(time));

 const get = {
  d: () =>
   date.toLocaleDateString(undefined, {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric'
   }),
  D: () =>
   `${date.getDate()} ${date.toLocaleDateString(undefined, { month: 'long' })} ${date.getFullYear()}`,
  t: () => date.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' }),
  T: () =>
   date.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
  f: () =>
   `${date.getDate()} ${date.toLocaleDateString(undefined, { month: 'long' })} ${date.getFullYear()} ${date.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })}`,
  F: () =>
   `${date.toLocaleDateString(undefined, { weekday: 'long' })}, ${date.getDate()} ${date.toLocaleDateString(undefined, { month: 'long' })} ${date.getFullYear()} ${date.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })}`,
  R: () => relativeTime(time)
 };
</script>

<span
 class="inline-block bg-plate-3 border border-line rounded-sm px-1.5 text-xs font-mono text-paper-dim whitespace-nowrap"
>
 {get[type]()}
</span>
