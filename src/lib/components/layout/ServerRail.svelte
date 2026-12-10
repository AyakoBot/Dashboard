<script lang="ts">
 /**
  * The server picker: the personal area first, then a search seal that opens the full picker
  * (Ctrl K; servers without Ayako, servers the user only belongs to), then one pressed seal per
  * server the user manages and Ayako is on. Vertical on desktop, a horizontal strip on small screens.
  */
 import { goto, pushState } from '$app/navigation';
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

 // The picker is a shallow history entry, so Back closes it.
 let pickerOpen = $state(false);
 const openPicker = () => {
  if (pickerOpen) return;
  pushState('', { ...page.state, picker: true });
  pickerOpen = true;
 };
 const closePicker = () => {
  if (!pickerOpen) return;
  pickerOpen = false;
  history.back();
 };

 // Below lg the strip scrolls sideways: keep the current seal in view.
 let strip = $state<HTMLElement | null>(null);
 const reveal = (el: Element | null | undefined) =>
  el?.scrollIntoView({ inline: 'nearest', block: 'nearest' });
 $effect(() => {
  void currentGuild;
  void inPersonal;
  // From lg the rail is vertical; scrolling it there would move the browser's Tab start point.
  if (!matchMedia('(max-width: 1023.98px)').matches) return;
  reveal(strip?.querySelector('[aria-current="page"]'));
 });

 const initials = (name: string) =>
  name
   .split(/\s+/)
   .filter(Boolean)
   .slice(0, 2)
   .map((w) => [...w][0])
   .join('')
   .toUpperCase();

 // The name of the seal under the pointer or the keyboard focus, shown beside it at once: a seal
 // without an icon carries initials only. Fixed, because the strip clips whatever leaves it.
 let named: HTMLElement | null = null;
 let flag = $state<{ name: string; style: string } | null>(null);
 const place = () => {
  if (!named?.isConnected) return void (flag = null);
  // The seal turns on hover, which widens its box: only the centre stays put.
  const box = named.getBoundingClientRect();
  const rail = (named.closest('nav') ?? named).getBoundingClientRect();
  const name = named.dataset.name ?? '';
  // From lg the rail stands on the left; below it is a strip along the top or the bottom.
  if (matchMedia('(min-width: 1024px)').matches)
   flag = { name, style: `left:${rail.right + 8}px;top:${box.top + box.height / 2}px;transform:translateY(-50%)` };
  else {
   const left = Math.max(8, Math.min(box.left + box.width / 2 - 21, innerWidth - 264));
   flag =
    rail.top < innerHeight / 2
     ? { name, style: `left:${left}px;top:${rail.bottom + 6}px` }
     : { name, style: `left:${left}px;top:${rail.top - 6}px;transform:translateY(-100%)` };
  }
 };
 const showFlag = (e: PointerEvent | FocusEvent) => {
  const seal = (e.target as Element).closest<HTMLElement>('[data-name]');
  // A finger has no hover, and a click's focus needs no name.
  const wanted = e instanceof PointerEvent ? e.pointerType !== 'touch' : seal?.matches(':focus-visible');
  named = seal && wanted ? seal : null;
  place();
 };
 const hideFlag = () => {
  named = null;
  flag = null;
 };

 const onKey = (e: KeyboardEvent) => {
  if (e.key === 'Escape') hideFlag();
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
   e.preventDefault();
   openPicker();
  }
 };
</script>

<!-- Deferred: SvelteKit sets page.state for a shallow Back in its own, later listener. -->
<svelte:window
 onkeydown={onKey}
 onpopstate={() =>
  setTimeout(() => {
   if (!page.state.picker) pickerOpen = false;
  })}
/>

<nav
 aria-label="Servers"
 class="rail flex lg:flex-col items-center bg-plate-1 lg:w-16 shrink-0"
 onpointerover={showFlag}
 onpointerout={(e) => {
  if (!(e.relatedTarget instanceof Element && e.relatedTarget.closest('[data-name]'))) hideFlag();
 }}
 onfocusin={showFlag}
 onfocusout={hideFlag}
>
 {#if user}
  <div
   bind:this={strip}
   onfocusin={(e) => reveal(e.target as Element)}
   onscroll={place}
   class="strip flex lg:flex-col items-center gap-3 flex-1 self-stretch min-w-0 min-h-0 px-3 py-2 lg:px-0 lg:py-5 hide-scrollbar"
  >
   <a
    href="/@me"
    class="seal"
    aria-current={inPersonal ? 'page' : undefined}
    aria-label="Your area, {user.username}"
    data-name={user.username}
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
    class="seal seal-search"
    aria-label="Find a server (Ctrl K)"
    data-name="Find a server (Ctrl K)"
    aria-haspopup="dialog"
    onclick={openPicker}
   >
    <span class="i-tabler-search" aria-hidden="true"></span>
   </button>

   {#each seals as guild (guild.id)}
    {@const icon = getGuildIconUrl(guild.id, guild.icon)}
    <a
     href="/guilds/{guild.id}"
     class="seal"
     aria-current={currentGuild === guild.id ? 'page' : undefined}
     aria-label={guild.name}
     data-name={guild.name}
     data-sveltekit-preload-data="hover"
    >
     {#if icon}
      <img src={icon} alt="" width="34" height="34" class="rounded-full" />
     {:else}
      <span aria-hidden="true">{initials(guild.name)}</span>
     {/if}
    </a>
   {/each}
  </div>

  <button
   type="button"
   class="seal seal-search mr-3 lg:mr-0 lg:mb-5"
   aria-label="Cookie preferences"
   data-name="Cookie preferences"
   aria-haspopup="dialog"
   onclick={() => document.getElementById('open_preferences_center')?.click()}
  >
   <span class="i-tabler-cookie" aria-hidden="true"></span>
  </button>
 {:else}
  <div
   class="flex lg:flex-col items-center gap-3 flex-1 self-stretch px-3 py-2 lg:px-0 lg:py-5"
  >
   <button
    type="button"
    class="seal lg:mt-auto ml-auto lg:ml-0"
    aria-label="Sign in"
    data-name="Sign in"
    onclick={() => (ui.showLogin = true)}
   >
    <span class="i-tabler-login" aria-hidden="true"></span>
   </button>
   <button
    type="button"
    class="seal seal-search"
    aria-label="Cookie preferences"
    data-name="Cookie preferences"
    aria-haspopup="dialog"
    onclick={() => document.getElementById('open_preferences_center')?.click()}
   >
    <span class="i-tabler-cookie" aria-hidden="true"></span>
   </button>
  </div>
 {/if}
</nav>

<!-- Outside the rail, and for the eye only: each seal already carries its name for assistive tech. -->
{#if flag}
 <div class="flag" style={flag.style} aria-hidden="true">{flag.name}</div>
{/if}

<ServerSelectionModal
 isOpen={pickerOpen}
 servers={guilds.map((g) => ({
  id: g.id,
  name: g.name,
  icon: getGuildIconUrl(g.id, g.icon) ?? undefined,
  isOwner: g.owner,
  permissions: g.permissions
 }))}
 onClose={closePicker}
 onSelect={(server) => {
  // Replaces the picker's history entry, so Back skips it.
  pickerOpen = false;
  goto(`/guilds/${server.id}`, { replaceState: true });
 }}
/>

<style>
 /* The cookie seal's rotated stroke box would otherwise widen the page on phones. */
 @media (max-width: 1023.98px) {
  .rail {
   overflow: clip;
  }
 }
 .strip {
  overflow-x: auto;
  overflow-y: hidden;
  scroll-padding-inline: 12px;
 }
 @media (min-width: 1024px) {
  .strip {
   overflow-x: hidden;
   overflow-y: auto;
  }
 }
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
 .seal:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 1px;
 }
 /* The name beside a seal: flat and ruled, like a panel on the plate. */
 .flag {
  position: fixed;
  z-index: 40;
  max-width: 16rem;
  padding: 0.3rem 0.7rem;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 0.875rem;
  line-height: 1.3;
  color: var(--paper);
  background: var(--plate-2);
  border: 1px solid var(--line-strong);
  border-radius: 0.35rem 0.8rem 0.35rem 0.8rem;
  pointer-events: none;
 }
 .seal-search {
  border-style: dashed;
  box-shadow: none;
  font-size: 18px;
 }
 /* Short landscape phones: smaller seals leave room for the page. */
 @media (max-width: 1023.98px) and (max-height: 480px) {
  .seal {
   width: 36px;
   height: 36px;
   min-width: 36px;
   min-height: 36px;
  }
  .seal img {
   width: 28px;
   height: 28px;
  }
 }
</style>
