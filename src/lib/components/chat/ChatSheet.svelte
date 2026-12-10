<script lang="ts">
 /**
  * The setup chat: the one paper sheet laid on the plate, torn along its left edge and taped
  * down. With no backend connected (`connected` false) it says so plainly and keeps the
  * composer disabled; it never shows canned replies. While a request runs (`busy`) the
  * composer is read-only, so it keeps focus and the phone keyboard; `error` is the API's
  * message for the last failed request.
  */
 import Bloom from '$lib/components/design/Bloom.svelte';
 import Leaf from '$lib/components/design/Leaf.svelte';
 import Sprig from '$lib/components/design/Sprig.svelte';
 import Tape from '$lib/components/design/Tape.svelte';
 import TornEdge from '$lib/components/design/TornEdge.svelte';
 import { page } from '$app/state';
 import type { GETGuildPlugins } from '$lib/scripts/index.js';
 import { setContext, tick } from 'svelte';
 import ChatItemView from './ChatItem.svelte';
 import ChatPrivacy from './ChatPrivacy.svelte';
 import { memberNames, mentionNames, parseMentions, type MentionNames } from './mentions.js';
 import type { ChatItem } from './types.js';

 const {
  title,
  plugins = null,
  baseURL = '',
  items = [],
  connected = false,
  busy = false,
  error = '',
  onsend,
  onconfirm,
  ondismiss,
  onrevert,
  onreview
 }: {
  title: string;
  /** The server's features and the path of its pages, for <s:setting> mentions. */
  plugins?: GETGuildPlugins | null;
  baseURL?: string;
  items?: ChatItem[];
  connected?: boolean;
  busy?: boolean;
  error?: string;
  /** Resolving false means the message was not sent; the text goes back into the composer. */
  onsend?: (text: string) => Promise<boolean> | void;
  onconfirm?: (id: string) => void;
  ondismiss?: (id: string) => void;
  onrevert?: (id: string) => void;
  onreview?: (id: string, values: Record<string, string>) => void;
 } = $props();

 // ---- the privacy notice: agreed once per browser; a new version of the notice asks again
 const NOTICE = 'ayako-chat-notice';
 const NOTICE_VERSION = '2';
 // null until the browser has been asked, so a returning user never sees the notice flash by.
 let agreed = $state<boolean | null>(null);
 $effect(() => {
  try {
   agreed = localStorage.getItem(NOTICE) === NOTICE_VERSION;
  } catch {
   agreed = false;
  }
 });
 const agree = async () => {
  agreed = true;
  try {
   localStorage.setItem(NOTICE, NOTICE_VERSION);
  } catch {
   // Storage is blocked: the notice is asked again on the next visit.
  }
  // The notice leaves; from lg up the composer takes focus. Below lg it would raise the keyboard.
  await tick();
  if (matchMedia('(min-width: 1024px)').matches) composer?.focus();
 };
 const locked = $derived(connected && agreed !== true);

 let draft = $state('');
 let composer = $state<HTMLTextAreaElement>();
 let sheet = $state<HTMLElement>();
 let log = $state<HTMLDivElement>();

 // ---- the log follows its newest line while the reader is at (or near) the end
 let stick = true;
 const toEnd = () => {
  if (stick && log) log.scrollTop = log.scrollHeight;
 };
 $effect(() => {
  void items;
  void busy;
  toEnd();
 });
 // Also when the log first gets a size (the Chat view opens) or changes it (phone keyboard).
 $effect(() => {
  if (!log) return;
  const ro = new ResizeObserver(toEnd);
  ro.observe(log);
  return () => ro.disconnect();
 });

 // ---- # channels · @ roles: a menu above the composer, filtered by what follows the trigger
 type Pick = { id: string; name: string; type?: number; color?: number };
 let lists = $state<{ channels: Pick[]; roles: Pick[] } | null | 'failed'>(null);
 let loading = false;
 let mention = $state<{ trigger: '#' | '@'; query: string; start: number; end: number } | null>(null);
 let active = $state(0);
 let dismissed = -1;
 // The menu never reaches past the top of the sheet: 16rem at most, less on a short screen.
 let menuMax = $state(256);

 const get = (path: string) =>
  fetch('/api', {
   method: 'POST',
   headers: { 'Content-Type': 'application/json' },
   body: JSON.stringify({ method: 'GET', path: `/guilds/${page.params.guildId}${path}` })
  }).then((r) => (r.ok ? (r.json() as Promise<Pick[]>) : Promise.reject(r.status)));

 // Loaded on the first # or @, once per server (the layout keys this sheet by server).
 const load = async () => {
  if (lists || loading) return;
  loading = true;
  lists = await Promise.all([get('/channels'), get('/roles')])
   .then(([channels, roles]) => ({ channels, roles }))
   .catch(() => 'failed' as const);
  loading = false;
 };

 const detect = () => {
  const el = composer;
  if (!el || el.selectionStart !== el.selectionEnd) return (mention = null);
  const end = el.selectionStart;
  const m = /(^|\s)([#@])([^\s#@]*)$/.exec(draft.slice(0, end));
  const start = m ? end - m[3].length - 1 : -1;
  if (!m || start === dismissed) return (mention = null);
  dismissed = -1;
  if (mention?.start !== start || mention.query !== m[3]) active = 0;
  mention = { trigger: m[2] as '#' | '@', query: m[3], start, end };
  if (sheet) menuMax = Math.max(88, Math.min(256, el.getBoundingClientRect().top - sheet.getBoundingClientRect().top - 16));
  void load();
 };

 const squash = (s: string) => s.toLowerCase().replace(/[\s_-]+/g, '');
 const matches = $derived.by(() => {
  if (!mention || !lists || lists === 'failed') return [];
  const q = squash(mention.query);
  // Threads (10, 11, 12) are not settings targets; @everyone shares the server's id.
  const pool =
   mention.trigger === '#'
    ? lists.channels.filter((c) => ![10, 11, 12].includes(c.type ?? 0))
    : lists.roles.filter((r) => r.id !== page.params.guildId);
  const hits = pool.filter((p) => squash(p.name).includes(q));
  return [...hits.filter((p) => squash(p.name).startsWith(q)), ...hits.filter((p) => !squash(p.name).startsWith(q))].slice(0, 8);
 });

 const choose = async (pick: Pick) => {
  if (!mention) return;
  const text = `${mention.trigger}${pick.name} `;
  const caret = mention.start + text.length;
  draft = draft.slice(0, mention.start) + text + draft.slice(mention.end);
  mention = null;
  await tick();
  composer?.setSelectionRange(caret, caret);
  composer?.focus();
 };

 /** Keys the open menu takes; true when the key was used. */
 const navigate = (e: KeyboardEvent) => {
  if (!mention) return false;
  if (e.key === 'Escape') {
   dismissed = mention.start;
   mention = null;
   return true;
  }
  if (!matches.length) return false;
  if (e.key === 'ArrowDown') active = (active + 1) % matches.length;
  else if (e.key === 'ArrowUp') active = (active - 1 + matches.length) % matches.length;
  else if (e.key === 'Enter' || e.key === 'Tab') {
   void choose(matches[active]);
   return true;
  } else return false;
  // Arrow keys only: hovering sets `active` too, and the list must not move under the pointer.
  void tick().then(() => document.getElementById(`chat-mention-${active}`)?.scrollIntoView({ block: 'nearest' }));
  return true;
 };

 const hex = (n: number) => `#${n.toString(16).padStart(6, '0')}`;

 // ---- mentions in the chat text, shown by name (see ChatText)
 const mentioned = $derived(
  items.flatMap((i) => (i.kind === 'user' || i.kind === 'assistant' ? parseMentions(i.text) : []))
 );
 let users = $state<Record<string, string>>({});
 // Plain Set on purpose: bookkeeping only, nothing renders from it.
 const asked = new Set<string>();
 $effect(() => {
  if (mentioned.some((m) => m.kind === 'channel' || m.kind === 'role')) void load();
  const missing = [...new Set(mentioned.flatMap((m) => (m.kind === 'user' ? [m.id] : [])))].filter(
   (id) => !asked.has(id)
  );
  if (!missing.length) return;
  missing.forEach((id) => asked.add(id));
  void memberNames(page.params.guildId ?? '', missing).then((found) => Object.assign(users, found));
 });

 // While the lists load a name reads "…"; when they cannot be loaded the id stands in.
 const named = (pool: 'channels' | 'roles', id: string, gone: string): Pick =>
  !lists
   ? { id, name: '…' }
   : lists === 'failed'
     ? { id, name: id }
     : (lists[pool].find((p) => p.id === id) ?? { id, name: gone });

 setContext<MentionNames>(mentionNames, {
  channel: (id) => named('channels', id, 'deleted-channel').name,
  role: (id) => named('roles', id, 'deleted-role'),
  user: (id) => users[id] ?? id,
  setting: (setting, row) => {
   for (const p of plugins ?? []) {
    const hit = p.setting.toLowerCase() === setting ? p : p.extras.find((e) => e.setting.toLowerCase() === setting);
    if (hit) return { href: `${baseURL}/${hit.setting}${row ? `?row=${encodeURIComponent(row)}` : ''}`, title: hit.title };
   }
   return null;
  }
 });

 // ---- a new item settles onto the paper once. Every reply replaces the whole list, so the
 // sheet remembers what already lay on it. Null until the first render: a loaded conversation
 // never moves. A plain variable on purpose, nothing renders from a change to it.
 let laid: { ids: Set<string>; said: (string | null)[] } | null = null;
 $effect(() => {
  laid = { ids: new Set(items.map((i) => i.id)), said: items.map((i) => (i.kind === 'user' ? i.text : null)) };
 });
 // The user's own turn comes back from the server under a new id: same place, same words.
 // ponytail: matched by position, so it settles a second time if the server ever trims old turns.
 const fresh = (item: ChatItem, i: number) =>
  !!laid && !laid.ids.has(item.id) && !(item.kind === 'user' && laid.said[i] === item.text);

 // From lg up the composer grows with its text up to 10rem, then scrolls; it shrinks again after
 // a send. Below lg it keeps its fixed height.
 $effect(() => {
  void draft;
  if (!composer) return;
  if (!matchMedia('(min-width: 1024px)').matches) return void composer.style.removeProperty('height');
  composer.style.height = 'auto';
  composer.style.height = `${Math.min(composer.scrollHeight + composer.offsetHeight - composer.clientHeight, 160)}px`;
 });

 const send = () => {
  const text = draft.trim();
  if (!text || !connected || busy) return;
  const sent = onsend?.(text);
  draft = '';
  stick = true;
  // After Tab and Enter on Send the composer takes the next message.
  composer?.focus();
  // The composer is read-only while busy, so nothing typed since can be overwritten.
  sent?.then((ok) => {
   if (!ok) draft = text;
  });
 };
</script>

<aside bind:this={sheet} aria-label="Setup chat" class="on-sheet sheet relative flex flex-col min-h-0 h-full bg-sheet text-quill">
 <TornEdge side="left" class="torn" />
 <Tape class="-left-11 top-2.5 hidden lg:block" angle={-36} width={74} />

 <header class="flex items-baseline justify-between gap-3 px-6 pt-4.5 pb-2.5">
  <span class="label-sheet truncate">Setup chat · {title}</span>
  {#if connected}<span class="label-sheet shrink-0">Kept 1 day</span>{/if}
 </header>

 {#if connected && agreed === false}<ChatPrivacy onagree={agree} />{/if}

 <div
  inert={locked}
  class="relative flex-1 min-h-0 overflow-y-auto flex flex-col gap-4 px-6 pt-2 pb-6"
  role="log"
  aria-label="Conversation"
  aria-live="polite"
  bind:this={log}
  onscroll={() => {
   if (log) stick = log.scrollHeight - log.clientHeight - log.scrollTop < 48;
  }}
 >
  {#if items.length === 0}
   <div class="empty-ink" aria-hidden="true">
    <span class="empty-sprig"><Sprig size={128} color="var(--quill-faint)" /></span>
    <span class="empty-bloom"><Bloom size={58} color="var(--quill-faint)" /></span>
   </div>
  {/if}
  {#if !connected && items.length === 0}
   <div class="card-sheet relative mt-2 px-5 py-4">
    <Tape class="-top-2.5 left-8" angle={-4} />
    <p class="font-display text-lg font-600 leading-snug">The setup assistant is not connected yet.</p>
    <p class="mt-1.5 text-[0.95rem] leading-normal text-quill-soft">
     Once it is, you describe here what the server should do. Until then every feature can be read from the feature list and changed with
     <span class="chip-sheet">/settings</span> in Discord.
    </p>
   </div>
  {/if}
  {#each items as item, i (item.id)}
   <div class="flex flex-col" class:settle={fresh(item, i)}>
    <ChatItemView {item} {busy} {onconfirm} {ondismiss} {onrevert} {onreview} />
   </div>
  {/each}
  {#if busy}
   <p class="label-sheet flex items-center gap-2"><span class="working-mark" aria-hidden="true"><Leaf state="grown" /></span>Working</p>
  {/if}
 </div>

 <form
  inert={locked}
  class="px-6 pt-2.5 pb-3.5 border-t border-quill/15"
  onsubmit={(e) => {
   e.preventDefault();
   send();
  }}
 >
  <div class="composer-row relative flex items-end gap-2.5">
   {#if mention}
    <div class="card-sheet absolute bottom-full left-0 right-0 mb-2 py-1.5 overflow-y-auto" style:max-height="{menuMax}px">
     {#if lists === 'failed'}
      <p class="px-3 py-1.5 text-sm text-quill-soft">{mention.trigger === '#' ? 'Channels' : 'Roles'} could not be loaded.</p>
     {:else if !lists}
      <p class="px-3 py-1.5 text-sm text-quill-soft">Loading</p>
     {:else if !matches.length}
      <p class="px-3 py-1.5 text-sm text-quill-soft">No {mention.trigger === '#' ? 'channel' : 'role'} matches "{mention.query}".</p>
     {:else}
      <ul id="chat-mentions" role="listbox" aria-label={mention.trigger === '#' ? 'Channels' : 'Roles'}>
       {#each matches as pick, i (pick.id)}
        <li
         id="chat-mention-{i}"
         role="option"
         aria-selected={i === active}
         class="tap flex items-center gap-2 px-3 py-1.5 text-sm cursor-pointer aria-selected:bg-quill/10"
         onmousedown={(e) => {
          e.preventDefault();
          void choose(pick);
         }}
         onmouseenter={() => (active = i)}
        >
         {#if mention.trigger === '@'}
          <span class="size-2.5 shrink-0 rounded-full bg-quill-soft" style:background-color={pick.color ? hex(pick.color) : undefined} aria-hidden="true"></span>
          <span class="truncate">@{pick.name}</span>
         {:else}
          <span class="w-3 shrink-0 font-mono text-quill-soft" aria-hidden="true">#</span>
          <span class="truncate">{pick.name}</span>
          {#if pick.type === 2 || pick.type === 13}<span class="ml-auto label-sheet">Voice</span>
          {:else if pick.type === 4}<span class="ml-auto label-sheet">Category</span>
          {:else if pick.type === 15}<span class="ml-auto label-sheet">Forum</span>{/if}
         {/if}
        </li>
       {/each}
      </ul>
     {/if}
    </div>
   {/if}
   <label class="sr-only" for="chat-composer">Message</label>
   <textarea
    id="chat-composer"
    rows="1"
    maxlength="2000"
    class="composer input-sheet min-w-0 min-h-11 resize-none"
    placeholder={connected ? 'What do you want set up?' : 'Not connected yet'}
    disabled={!connected}
    readonly={busy}
    aria-disabled={busy}
    enterkeyhint="send"
    role="combobox"
    aria-autocomplete="list"
    aria-expanded={!!mention && matches.length > 0}
    aria-controls={mention && matches.length ? 'chat-mentions' : undefined}
    aria-activedescendant={mention && matches.length ? `chat-mention-${active}` : undefined}
    bind:this={composer}
    bind:value={draft}
    oninput={detect}
    onclick={detect}
    onkeyup={(e) => {
     if (e.key === 'ArrowLeft' || e.key === 'ArrowRight' || e.key === 'Home' || e.key === 'End') detect();
    }}
    onblur={() => (mention = null)}
    onkeydown={(e) => {
     if (navigate(e)) return e.preventDefault();
     if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      send();
     }
    }}
   ></textarea>
   <!-- Focus stays in the composer: the phone keyboard stays up and nothing shifts under the finger. -->
   <button type="submit" class="tap btn-quill min-h-9.5 px-4 text-sm" disabled={!connected || busy} aria-label="Send message" onmousedown={(e) => e.preventDefault()}>Send</button>
  </div>
  {#if error}<p class="mt-2 text-sm leading-normal text-petal-ink" role="alert">{error}</p>{/if}
  {#if connected}
   <p class="hints flex flex-wrap justify-between gap-x-3 mt-2 font-mono text-[0.6875rem] text-quill-soft">
    <span><span class="hidden lg:inline">Enter&nbsp;send · Shift&nbsp;Enter&nbsp;new&nbsp;line ·</span> #&nbsp;channels · @&nbsp;roles</span><span>Processed by DeepSeek in China</span>
   </p>
  {/if}
 </form>
</aside>

<style>
 /* The placeholder stays on the composer's one row; in a narrow composer (a 320px phone, the
    20rem chat pane from 1024px) it is a little smaller to fit. */
 .composer-row {
  container-type: inline-size;
 }
 .composer::placeholder {
  white-space: nowrap;
 }
 .composer {
  overflow-y: auto;
 }
 /* From lg up the composer shows keyboard focus like every control on paper: a moss ring. */
 @media (min-width: 1024px) {
  .composer:focus-visible {
   outline: 2px solid var(--moss);
   outline-offset: 2px;
  }
 }
 @container (max-width: 289.98px) {
  .composer::placeholder {
   font-size: 0.875rem;
  }
 }
 .sheet {
  filter: drop-shadow(-10px 0 16px rgba(0, 0, 0, 0.32));
 }
 .sheet :global(.torn) {
  position: absolute;
  left: -15px;
  top: 0;
 }
 /* A new item settles onto the paper. Fill is backwards only, so nothing keeps a transform. */
 .settle {
  animation: settle 200ms var(--ease-organic) backwards;
 }
 @keyframes settle {
  from {
   opacity: 0;
   transform: translateY(6px);
  }
 }
 /* The running mark blooms once beside "Working" and then stays still. */
 .working-mark {
  display: inline-flex;
  animation: bloom 450ms var(--ease-organic) backwards;
 }
 /* A pencilled specimen in the corner of the sheet while nothing is written on it. */
 .empty-ink {
  position: absolute;
  right: 1.25rem;
  bottom: 1rem;
  width: 128px;
  height: 136px;
  opacity: 0.55;
  pointer-events: none;
 }
 .empty-ink :global(svg) {
  display: block;
 }
 .empty-sprig,
 .empty-bloom {
  position: absolute;
  bottom: 0;
 }
 .empty-sprig {
  right: 0;
  transform: rotate(8deg);
  transform-origin: 50% 100%;
 }
 .empty-bloom {
  left: 0;
  bottom: 10px;
  transform: rotate(-14deg);
 }
 @media (max-width: 1023.98px) {
  .sheet {
   filter: none;
  }
  .sheet :global(.torn) {
   display: none;
  }
  /* While typing on a phone the keyboard takes the room; the hint lines give it back. */
  form:focus-within .hints {
   display: none;
  }
 }
 /* Touch targets: 44px on coarse pointers, desktop keeps its density. */
 @media (pointer: coarse) {
  .tap {
   min-height: 44px;
  }
 }
</style>
