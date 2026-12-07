<script lang="ts">
 /**
  * A server Ayako is not on: one taped slip with the invite, in the sign-in sheet's
  * composition. Coming back from Discord's tab re-checks on its own.
  */
 import { PUBLIC_ID } from '$env/static/public';
 import { invalidateAll } from '$app/navigation';
 import Bloom from '$lib/components/design/Bloom.svelte';
 import Sprig from '$lib/components/design/Sprig.svelte';
 import Tape from '$lib/components/design/Tape.svelte';
 import { getGuildIconUrl } from '$lib/utils/discord.js';

 const { guild }: { guild: { id: string; name: string; icon: string | null } } = $props();

 const icon = $derived(getGuildIconUrl(guild.id, guild.icon));
 // The main bot's own permission set, as used by invite.ayakobot.com, with this server preselected.
 const invite = $derived(
  `https://discord.com/oauth2/authorize?client_id=${PUBLIC_ID}&permissions=1642787630327&scope=bot+applications.commands&guild_id=${guild.id}&disable_guild_select=true`
 );

 let invited = $state(false);
 let checking = $state(false);

 const check = async () => {
  if (checking) return;
  checking = true;
  await invalidateAll();
  checking = false;
 };
</script>

<svelte:window onfocus={() => invited && check()} />

<div class="relative min-h-full grid place-items-center px-5 py-16 overflow-hidden">
 <div class="engraving" aria-hidden="true"><Bloom size={420} color="var(--plate-4)" /></div>
 <div class="sprig" aria-hidden="true"><Sprig size={120} /></div>

 <section class="on-sheet slip settle relative w-full max-w-md px-7 pt-9 pb-7 -rotate-[0.6deg]" aria-labelledby="notjoined-title">
  <span class="pressed" aria-hidden="true"><Bloom size={112} color="var(--petal-soft)" /></span>
  <Tape class="-top-2.5 left-1/2 -ml-9" angle={-3} />
  <p class="label-sheet">Server · Without Ayako</p>
  <div class="mt-3 flex items-center gap-3.5">
   {#if icon}
    <img src={icon} alt="" width="52" height="52" class="seal shrink-0 rounded-full" />
   {/if}
   <h1 id="notjoined-title" class="min-w-0 break-words font-display text-[2rem] font-600 leading-tight">
    {guild.name}
   </h1>
  </div>
  <p class="mt-3 font-display italic text-xl text-quill-soft">Ayako is not on this server yet.</p>
  <p class="mt-2 text-[1.0625rem] leading-relaxed text-quill-soft">Add it in Discord, then come back.</p>

  <div class="mt-6 flex flex-wrap items-center gap-x-5 gap-y-3">
   <a
    href={invite}
    target="_blank"
    rel="noopener noreferrer"
    class="btn-petal min-h-11 px-5"
    onclick={() => (invited = true)}
   >
    Add Ayako
   </a>
   {#if invited}
    <button type="button" class="btn-quill min-h-11 px-5" disabled={checking} onclick={check}>
     {checking ? 'Checking' : 'Check again'}
    </button>
   {/if}
  </div>
  <p class="mt-6 font-mono text-[0.6875rem] text-quill-soft">{guild.id}</p>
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
 .sprig {
  position: absolute;
  right: 8%;
  bottom: 6%;
  opacity: 0.6;
  transform: rotate(-22deg);
  pointer-events: none;
 }
 /* The slip is laid down once: it moves, it never fades, so its text is readable at once. */
 .settle {
  animation: settle 450ms var(--ease-organic) backwards;
 }
 @keyframes settle {
  from {
   transform: translateY(-10px) rotate(0.8deg);
  }
 }
 /* A flower pressed into the slip's empty corner, cut off by the paper's edge. */
 .pressed {
  position: absolute;
  inset: 0;
  z-index: -1;
  overflow: hidden;
  border-radius: inherit;
  pointer-events: none;
 }
 .pressed :global(svg) {
  position: absolute;
  right: -30px;
  bottom: -44px;
  opacity: 0.45;
  transform: rotate(20deg);
 }
 .seal {
  width: 52px;
  height: 52px;
  border: 1.5px solid var(--quill-faint);
  padding: 3px;
 }
</style>
