<script lang="ts">
 /** The personal area: what belongs to the user rather than to a server. */
 import { afterNavigate } from '$app/navigation';
 import { page } from '$app/state';
 import StemNav, { type StemGroup } from '$lib/components/layout/StemNav.svelte';
 import type { Snippet } from 'svelte';
 import type { LayoutData } from './$types';

 const { data, children }: { data: LayoutData; children: Snippet } = $props();

 const groups: StemGroup[] = $derived([
  {
   label: 'Yours',
   items: [
    { href: '/@me/reminders', label: 'Reminders' },
    { href: '/@me/embed-builder', label: 'Embed builder' },
    { href: '/@me/component-builder', label: 'Component builder' },
    { href: '/@me/rp-commands', label: 'RP commands' },
    { href: '/@me/rp-stats', label: 'RP stats' },
    { href: '/@me/afk', label: 'AFK status' },
    { href: '/@me/balances', label: 'Balances' },
    { href: '/@me/sign-ins', label: 'Sign-ins' },
    ...(data.shortUrlAccess ? [{ href: '/@me/short-urls', label: 'Short URLs' }] : []),
    { href: '/@me/bot', label: 'API access' }
   ]
  },
  ...(data.isDev
   ? [
      {
       label: 'Developer',
       items: [
        { href: '/@me/designs', label: 'Design system' },
        { href: '/@me/errors', label: 'Error pages' }
       ]
      }
     ]
   : [])
 ]);

 // Below lg the pages fold behind one button so the page's title stays on the first screen.
 let navOpen = $state(false);
 afterNavigate(() => (navOpen = false));
</script>

<div class="flex flex-col lg:flex-row min-h-0 h-full">
 <aside aria-label="Your area" class="lg:w-56 shrink-0 flex flex-col pl-4 pr-3 pt-6 pb-4 lg:h-full lg:overflow-y-auto">
  <div class="flex items-start justify-between gap-3">
   <div class="min-w-0">
    <p class="shrink-0 font-display text-xl font-600 leading-tight text-paper truncate">
     {data.user?.username ?? 'Your area'}
    </p>
    <p class="font-mono text-[0.6875rem] text-paper-faint">{data.user?.id ?? 'Not signed in'}</p>
   </div>
   <button
    type="button"
    class="lg:hidden btn-ghost shrink-0 px-3 py-1.5 text-sm"
    aria-expanded={navOpen}
    aria-controls="personal-nav"
    onclick={() => (navOpen = !navOpen)}
   >
    Pages
    <span class="i-tabler-chevron-down" aria-hidden="true"></span>
   </button>
  </div>
  <div id="personal-nav" class="hidden lg:flex lg:flex-1 flex-col" class:open={navOpen}>
   <a
    href="/@me"
    aria-current={page.url.pathname === '/@me' ? 'page' : undefined}
    class="mt-4 flex items-center py-1.5 px-2 rounded-[0.3rem_0.8rem_0.3rem_0.8rem] text-paper-dim transition-colors duration-200 hover:bg-plate-3 hover:text-paper aria-[current=page]:bg-plate-3 aria-[current=page]:text-paper focus-ring"
    >Overview</a
   >
   <StemNav {groups} current={page.url.pathname} />
   {#if data.user}
    <!-- Loading the page is what signs out, so a hover must not preload it. -->
    <a href="/@me/logout?logout=true" data-sveltekit-preload-data="off" class="link-quiet mt-6 lg:mt-auto self-start ml-2 text-sm">Sign out</a>
   {/if}
  </div>
 </aside>
 <div class="relative flex-1 min-w-0 lg:h-full lg:overflow-y-auto">
  {@render children()}
 </div>
</div>

<style>
 .open {
  display: flex;
 }
</style>
