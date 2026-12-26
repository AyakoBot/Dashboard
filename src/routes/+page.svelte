<script lang="ts">
 /** The root is only the sign-in sheet. It describes the sign-in, never the bot. */
 import Bloom from '$lib/components/design/Bloom.svelte';
 import Sprig from '$lib/components/design/Sprig.svelte';
 import Tape from '$lib/components/design/Tape.svelte';
 import LoadingSpinner from '$lib/components/generic/LoadingSpinner.svelte';
 import { ui } from '$lib/stores/ui.svelte.js';
 import { page } from '$app/state';

 // Discord's return lands on /?reload=true without the session cookies; the layout then loads
 // the page again with them. Until that happens the sheet says so, instead of asking to sign in.
 const returning = $derived(page.url.searchParams.has('reload'));
 // Set by /login when the API took no code; the wait is in seconds.
 const failed = $derived.by(() => {
  const why = page.url.searchParams.get('failed');
  if (why === null) return '';
  const minutes = Math.min(10, Math.ceil(Number(page.url.searchParams.get('wait')) / 60));
  if (why === '429' && minutes > 0) {
   return `Too many sign-in attempts. Try again in ${minutes} ${minutes === 1 ? 'minute' : 'minutes'}.`;
  }
  if (why === '503') return 'Too many people are signing in at once. Try again in a few seconds.';
  return 'Discord did not complete the sign-in. Try again.';
 });
</script>

<svelte:head>
 <title>{returning ? 'Signing in' : 'Sign in'} · Ayako Dashboard</title>
</svelte:head>

<div class="relative min-h-full grid place-items-center px-5 py-16 overflow-hidden">
 <div class="engraving" aria-hidden="true"><Bloom size={420} color="var(--plate-4)" /></div>
 <div class="sprig" aria-hidden="true"><Sprig size={120} /></div>

 <section class="laid on-sheet slip relative w-full max-w-md px-7 pt-9 pb-7 -rotate-[0.6deg]" aria-labelledby="signin-title">
  <Tape class="-top-2.5 left-1/2 -ml-9" angle={-3} />
  <p class="label-sheet">Ayako · Dashboard</p>
  {#if returning}
   <h1 id="signin-title" class="mt-2 font-display text-[2rem] font-600 leading-tight">Signing you in</h1>
   <div class="mt-3 flex items-center gap-3 text-[1.0625rem] leading-relaxed text-quill-soft">
    <LoadingSpinner size="sm" color="current" label="Signing in" />
    <p>Loading your servers.</p>
   </div>
  {:else}
  <h1 id="signin-title" class="mt-2 font-display text-[2rem] font-600 leading-tight">Sign in to continue</h1>
  {#if failed}
   <p class="mt-3 font-500 text-petal-ink" role="alert">{failed}</p>
  {/if}
  <p class="mt-3 text-[1.0625rem] leading-relaxed text-quill-soft">
   The dashboard uses your Discord account to find the servers you manage.
  </p>
  <div class="mt-6 flex flex-wrap items-center gap-x-5 gap-y-3">
   <button
    type="button"
    class="discord inline-flex items-center gap-2 min-h-11 px-5 rounded-[1.5rem_0.45rem_1.5rem_0.45rem] text-white font-display font-600 transition-colors duration-300"
    onclick={() => (ui.showLogin = true)}
   >
    <span class="i-tabler-brand-discord" aria-hidden="true"></span>
    Continue with Discord
   </button>
   <a href="https://ayakobot.com/privacy" class="link-quill inline-flex items-center text-sm">Privacy</a>
   <button type="button" class="link-quill inline-flex items-center text-sm" onclick={() => document.getElementById('open_preferences_center')?.click()}>Cookies</button>
  </div>
  {/if}
 </section>
</div>

<style>
 .engraving {
  position: absolute;
  left: -120px;
  top: -140px;
  opacity: 0.4;
  pointer-events: none;
  transform-origin: 50% 100%;
  animation: sway 14s ease-in-out infinite;
 }
 /* Scoped so it outranks the reset's [type='button'] background, which can load later. */
 .discord {
  background: #5865f2;
 }
 .discord:hover {
  background: #4752c4;
 }
 /* The slip is laid on the plate once: visible from the first frame, it only comes to rest. */
 .laid {
  animation: settle 450ms var(--ease-organic) backwards;
 }
 @keyframes settle {
  from {
   transform: translateY(10px) rotate(0.5deg);
  }
 }
 .sprig {
  position: absolute;
  right: 8%;
  bottom: 6%;
  opacity: 0.6;
  transform: rotate(-22deg);
  pointer-events: none;
 }
</style>
