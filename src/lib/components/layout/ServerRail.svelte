<script lang="ts">
 /**
  * The server picker: the personal area first, then a search seal that opens the full picker
  * (Ctrl K; servers without Ayako, servers the user only belongs to), then one pressed seal per
  * server the user manages and Ayako is on. Vertical on desktop, a horizontal strip on small screens.
  */
 import { goto } from '$app/navigation';
 import { page } from '$app/state';
 import { canManage, getGuildIconUrl, getUserAvatarUrl } from '$lib/utils/discord.js';
 import { ui } from '$lib/stores/ui.svelte.js';
 import ServerSelectionModal from './ServerSelectionModal.svelte';
 import type { LayoutData } from '../../../routes/$types.js';

 const { data }: { data: LayoutData } = $props();

 const guilds = $derived(data.guilds ?? []);
 const user = $derived(data.user);
 const seals = $derived(guilds.filter((g) => g.hasBot && canManage(g)));
 const currentGuild = $derived(page.params.guildId ?? null);
 const inPersonal = $derived(page.url.pathname.startsWith('/@me'));

 let pickerOpen = $state(false);

 const initials = (name: string) =>
  name
   .split(/\s+/)
   .filter(Boolean)
   .slice(0, 2)
   .map((w) => w[0])
   .join('')
   .toUpperCase();

 const onKey = (e: KeyboardEvent) => {
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
   e.preventDefault();
   pickerOpen = true;
  }
 };
</script>

<svelte:window onkeydown={onKey} />

<nav
 aria-label="Servers"
 class="rail flex lg:flex-col items-center gap-3 bg-plate-1 px-3 py-2 lg:px-0 lg:py-5 lg:w-16 shrink-0 overflow-x-auto lg:overflow-x-visible lg:overflow-y-auto hide-scrollbar"
>
 {#if user}
  <a
   href="/@me"
   class="seal focus-ring"
   aria-current={inPersonal ? 'page' : undefined}
   aria-label="Your area, {user.username}"
   title={user.username}
  >
   {#if user.avatar}
    <img
     src={getUserAvatarUrl(user.id, user.avatar)}
     alt=""
     width="34"
     height="34"
     class="rounded-full"
    />
   {:else}
    <span aria-hidden="true">@</span>
   {/if}
  </a>

  <button
   type="button"
   class="seal seal-search focus-ring"
   aria-label="Find a server (Ctrl K)"
   title="Find a server (Ctrl K)"
   aria-haspopup="dialog"
   onclick={() => (pickerOpen = true)}
  >
   <span class="i-tabler-search" aria-hidden="true"></span>
  </button>

  {#each seals as guild (guild.id)}
   {@const icon = getGuildIconUrl(guild.id, guild.icon)}
   <a
    href="/guilds/{guild.id}"
    class="seal focus-ring"
    aria-current={currentGuild === guild.id ? 'page' : undefined}
    aria-label={guild.name}
    title={guild.name}
    data-sveltekit-preload-data="hover"
   >
    {#if icon}
     <img src={icon} alt="" width="34" height="34" class="rounded-full" />
    {:else}
     <span aria-hidden="true">{initials(guild.name)}</span>
    {/if}
   </a>
  {/each}

  <button
   type="button"
   class="seal seal-search lg:mt-auto ml-auto lg:ml-0 focus-ring"
   aria-label="Cookie preferences"
   title="Cookie preferences"
   aria-haspopup="dialog"
   onclick={() => document.getElementById('open_preferences_center')?.click()}
  >
   <span class="i-tabler-cookie" aria-hidden="true"></span>
  </button>
 {:else}
  <button
   type="button"
   class="seal lg:mt-auto ml-auto lg:ml-0 focus-ring"
   aria-label="Sign in"
   title="Sign in"
   onclick={() => (ui.showLogin = true)}
  >
   <span class="i-tabler-login" aria-hidden="true"></span>
  </button>
  <button
   type="button"
   class="seal seal-search focus-ring"
   aria-label="Cookie preferences"
   title="Cookie preferences"
   aria-haspopup="dialog"
   onclick={() => document.getElementById('open_preferences_center')?.click()}
  >
   <span class="i-tabler-cookie" aria-hidden="true"></span>
  </button>
 {/if}
</nav>

<ServerSelectionModal
 isOpen={pickerOpen}
 servers={guilds.map((g) => ({
  id: g.id,
  name: g.name,
  icon: getGuildIconUrl(g.id, g.icon) ?? undefined,
  isOwner: g.owner,
  permissions: g.permissions
 }))}
 onClose={() => (pickerOpen = false)}
 onSelect={(server) => {
  pickerOpen = false;
  goto(`/guilds/${server.id}`);
 }}
/>

<style>
 .seal {
  position: relative;
  flex: none;
  display: grid;
  place-items: center;
  width: 42px;
  height: 42px;
  border-radius: 50%;
  font: 500 12px var(--font-mono);
  letter-spacing: 0.06em;
  color: var(--leaf-soft);
  border: 1.5px solid var(--plate-4);
  box-shadow:
   inset 0 0 0 2px var(--plate-1),
   inset 0 0 0 3px var(--plate-4);
  transition:
   transform 0.3s var(--ease-organic),
   color 0.3s,
   border-color 0.3s;
 }
 .seal img {
  width: 34px;
  height: 34px;
 }
 .seal:hover {
  color: var(--paper);
  transform: rotate(-5deg);
 }
 .seal[aria-current='page'] {
  border-color: var(--paper);
  color: var(--plate-0);
  background: var(--paper);
  box-shadow:
   inset 0 0 0 2px var(--paper),
   inset 0 0 0 3px var(--plate-4);
 }
 /* An ink stroke round the seal that does not quite close: it swings in on hover and stays
    on the current seal. Outside the box, so nothing moves. */
 .seal::after {
  content: '';
  position: absolute;
  inset: -5px;
  border-radius: 50%;
  border: 1px solid var(--leaf-soft);
  border-bottom-color: transparent;
  opacity: 0;
  transform: rotate(-58deg);
  pointer-events: none;
  transition:
   opacity 0.3s var(--ease-organic),
   transform 0.3s var(--ease-organic);
 }
 .seal:hover::after {
  opacity: 0.7;
  transform: rotate(-14deg);
 }
 .seal[aria-current='page']::after {
  border-color: var(--paper-faint);
  border-bottom-color: transparent;
  opacity: 1;
  transform: rotate(-14deg);
 }
 .seal:focus-visible::after {
  opacity: 0;
 }
 .seal-search {
  border-style: dashed;
  box-shadow: none;
  font-size: 18px;
 }
</style>
