<script lang="ts">
 import Badge from '$lib/components/generic/Badge.svelte';
 import Button from '$lib/components/generic/Button.svelte';
 import EmptyState from '$lib/components/generic/EmptyState.svelte';
 import ColorSwatch from '$lib/components/generic/ColorSwatch.svelte';
 import FormField from '$lib/components/generic/FormField.svelte';
 import LiveRegion from '$lib/components/generic/LiveRegion.svelte';
 import LoadingSpinner from '$lib/components/generic/LoadingSpinner.svelte';
 import Modal from '$lib/components/generic/Modal.svelte';
 import ProgressIndicator from '$lib/components/generic/ProgressIndicator.svelte';
 import Select from '$lib/components/generic/Select.svelte';
 import Skeleton from '$lib/components/generic/Skeleton.svelte';
 import Switch from '$lib/components/generic/Switch.svelte';
 import Tabs from '$lib/components/generic/Tabs.svelte';
 import TextInput from '$lib/components/generic/TextInput.svelte';
 import Timestamp from '$lib/components/generic/Timestamp.svelte';
 import Toast from '$lib/components/generic/Toast.svelte';
 import { ERROR_DEFINITIONS } from '$lib/scripts/errorDefinitions.js';
 import ChatSheet from '$lib/components/chat/ChatSheet.svelte';
 import type { ChatItem } from '$lib/components/chat/types.js';
 import Bloom from '$lib/components/design/Bloom.svelte';
 import Flourish from '$lib/components/design/Flourish.svelte';
 import Sprig from '$lib/components/design/Sprig.svelte';
 import ShellWilt from '$lib/components/design/ShellWilt.svelte';
 import Tape from '$lib/components/design/Tape.svelte';
 import StemNav, { type StemGroup } from '$lib/components/layout/StemNav.svelte';

 // ---- clipboard with feedback -------------------------------------------
 let copiedKey = $state('');
 let copyTimer: ReturnType<typeof setTimeout> | undefined;
 const copy = (key: string, value: string) => {
  navigator.clipboard.writeText(value);
  copiedKey = key;
  clearTimeout(copyTimer);
  copyTimer = setTimeout(() => (copiedKey = ''), 1500);
 };

 // ---- demo state ---------------------------------------------------------
 let colorValue = $state('');
 let switchOn = $state(true);
 let switchSmall = $state(false);
 let switchDisabled = $state(true);
 let textValue = $state('');
 let limitedValue = $state('');
 let emailError = $state('');
 let showModal = $state(false);
 let toastMessage = $state('');
 let toastType = $state<'success' | 'error' | 'info'>('info');
 let liveMessage = $state('');
 let selectSingle = $state<unknown[]>([]);
 let selectMulti = $state<unknown[]>([]);
 // Typing narrows a searchable list by name.
 const specimenRoles = [
  { id: '100000000000000001', name: 'Kuro Neko', color: 0xe67e22 },
  { id: '100000000000000002', name: 'Moderator', color: 0x2ecc71 },
  { id: '100000000000000003', name: 'Shiro', color: 0 },
  { id: '100000000000000004', name: 'kuroi kaze', color: 0x3498db }
 ] as never[];
 let selectRoles = $state<never[]>([]);
 let progressDemo = $state(64);
 let motionKey = $state(0);

 const announce = () => {
  liveMessage = `Update announced at ${new Date().toLocaleTimeString()}`;
  setTimeout(() => (liveMessage = ''), 3000);
 };

 const showToast = (type: 'success' | 'error' | 'info', message: string) => {
  toastType = type;
  toastMessage = message;
 };

 // ---- token data (mirrors uno.config.ts; keep in sync via change protocol)
 const tokenGroups = [
  {
   label: 'Plate (surfaces)',
   tokens: [
    { name: 'plate-0', hex: '#22372b', note: 'page' },
    { name: 'plate-1', hex: '#1b2d23', note: 'raised: rail, sidebars, bars' },
    { name: 'plate-2', hex: '#2a4335', note: 'panel / input' },
    { name: 'plate-3', hex: '#33503e', note: 'hover' },
    { name: 'plate-4', hex: '#4a6a52', note: 'pressed / hairline base' }
   ]
  },
  {
   label: 'Structure',
   tokens: [
    { name: 'line', hex: '#4a6a52b3', note: 'hairlines' },
    { name: 'line-strong', hex: '#7d9a7f', note: 'input borders · 4.1:1' }
   ]
  },
  {
   label: 'Text on plate',
   tokens: [
    { name: 'paper', hex: '#f6efdf', note: '11.1:1' },
    { name: 'paper-dim', hex: '#cfcdbb', note: '7.9:1' },
    { name: 'paper-faint', hex: '#a3b48c', note: '5.7:1' }
   ]
  },
  {
   label: 'Accent on plate',
   tokens: [
    { name: 'accent', hex: '#e0a48f', note: '6.0:1 · petal, lightened' },
    { name: 'accent-bright', hex: '#ecbcab', note: 'hover' },
    { name: 'accent-deep', hex: '#c98a74', note: 'pressed' }
   ]
  },
  {
   label: 'Sheet (chat, slips, cards)',
   tokens: [
    { name: 'sheet', hex: '#f6efdf', note: 'paper' },
    { name: 'sheet-warm', hex: '#f0e5cc', note: 'cards, slips' },
    { name: 'sheet-deep', hex: '#e6d7b4', note: 'chips, user turns' },
    { name: 'quill', hex: '#2c2618', note: 'text · 13.1:1 on sheet' },
    { name: 'quill-soft', hex: '#6b5f45', note: 'secondary · 5.5:1' },
    { name: 'petal-ink', hex: '#a04534', note: 'primary on sheet · 5.4:1' },
    { name: 'moss', hex: '#2f4a33', note: 'focus on sheet, stamps · 8.5:1' },
    { name: 'leaf-soft', hex: '#93a877', note: 'grown leaf, stems' },
    { name: 'gold-soft', hex: '#cfa955', note: 'bud: unfinished' }
   ]
  },
  {
   label: 'Semantic + brand',
   tokens: [
    { name: 'success', hex: '#a9c98c', note: '6.9:1' },
    { name: 'warning', hex: '#dcb860', note: '6.7:1' },
    { name: 'danger', hex: '#f2937f', note: '5.6:1' },
    { name: 'info', hex: '#9cc5cf', note: '6.9:1' },
    { name: 'blurple', hex: '#5865f2', note: 'OAuth button only' }
   ]
  }
 ];

 // ---- Folio specimens: the chat as it will look once connected
 let chatItems = $state<ChatItem[]>([
  { kind: 'user', id: 'u1', text: 'Tickets should log to #ticket-logs and close after 3 days without a reply' },
  {
   kind: 'steps',
   id: 's1',
   seconds: 2.1,
   steps: [
    { at: '23:04:02', label: 'Read Ticketing settings' },
    { at: '23:04:02', label: 'Looked up channel #ticket-logs' },
    { at: '23:04:03', label: 'Checked permissions in #ticket-logs' },
    { at: '23:04:04', label: 'Validated with Ayako | Ticketing' }
   ]
  },
  {
   kind: 'assistant',
   id: 'a1',
   at: '23:04',
   text: 'Three days is 72 hours of silence. Check what I filled in, then review the change.'
  },
  {
   kind: 'form',
   id: 'f1',
   title: 'Ticketing · Support',
   fields: [
    { name: 'log', label: 'Log channel', value: '#ticket-logs', prefilled: true },
    { name: 'close', label: 'Close after', value: '3 days', prefilled: true },
    { name: 'role', label: 'Staff role', value: '@Mods', hint: 'Unchanged.' },
    { name: 'max', label: 'Open per member', value: '1', hint: 'Unchanged.' }
   ]
  },
  {
   kind: 'confirm',
   id: 'c1',
   title: 'Update ticket system "Support"',
   rows: [
    { label: 'Log channel', from: 'None', to: '#ticket-logs' },
    { label: 'Close after', from: 'Never', to: '3 days without a reply' }
   ],
   consequences: [
    'Ayako | Ticketing posts a transcript in #ticket-logs whenever a ticket closes.',
    'Tickets without a reply for 3 days are closed.'
   ],
   confirmLabel: 'Save changes',
   state: 'pending'
  },
  {
   kind: 'confirm',
   id: 'c2',
   title: 'Update welcome message',
   rows: [{ label: 'Channel', from: '#general', to: '#welcome' }],
   consequences: ['New members are greeted in #welcome.'],
   confirmLabel: 'Save changes',
   state: 'failed',
   stamp: 'Ayako cannot send messages in #welcome.'
  },
  {
   kind: 'preview',
   id: 'p1',
   channel: '#support',
   bot: 'Ayako | Ticketing',
   title: 'Need help?',
   body: 'Open a ticket and the Mods will be with you.',
   button: 'Open ticket',
   posted: false
  }
 ]);

 const setConfirm = (id: string, state: 'done' | 'dismissed') => {
  const item = chatItems.find((i) => i.id === id);
  if (item?.kind === 'confirm') {
   item.state = state;
   item.stamp = 'Saved · 23:06';
  }
 };

 const revert = (id: string) => {
  const item = chatItems.find((i) => i.id === id);
  if (item?.kind !== 'confirm') return;
  chatItems.push({
   ...item,
   id: `${id}-back`,
   title: `Change back: ${item.title}`,
   rows: item.rows.map((r) => ({ ...r, from: r.to, to: r.from })),
   consequences: ['The previous values apply again.'],
   confirmLabel: 'Change it back',
   state: 'pending'
  });
 };

 const stemDemo: StemGroup[] = [
  {
   label: 'Leaf states',
   items: [
    { href: '#folio-grown', label: 'Running', state: 'grown' },
    { href: '#folio-bud', label: 'Unfinished', state: 'bud' },
    { href: '#folio-out', label: 'Not set up', state: 'out' },
    { href: '#folio-node', label: 'State unknown', state: 'node', tag: 'classic' }
   ]
  }
 ];

 const typeScale = [
  { cls: 'text-xs', px: '12px', use: 'micro-labels, captions' },
  { cls: 'text-sm', px: '14px', use: 'UI default, labels, rows' },
  { cls: 'text-base', px: '16px', use: 'body copy' },
  { cls: 'text-lg', px: '20px', use: 'section headings' },
  { cls: 'text-xl', px: '25px', use: 'rare emphasis' },
  { cls: 'text-2xl', px: '31px', use: 'page h1 (font-display)' }
 ];

 const radii = [
  { cls: 'rounded-sm', px: '4px', use: 'chips, kbd, swatches' },
  { cls: 'rounded-md', px: '6px', use: 'buttons, inputs, rows' },
  { cls: 'rounded-lg', px: '10px', use: 'panels, overlays' },
  { cls: 'rounded-full', px: '∞', use: 'avatars, ticks' }
 ];

 const spacingScale = [1, 2, 3, 4, 5, 6, 7, 8, 10, 12, 14, 16];

 const iconList = [
  'i-tabler-layout-dashboard',
  'i-tabler-bell',
  'i-tabler-terminal-2',
  'i-tabler-link',
  'i-tabler-palette',
  'i-tabler-settings',
  'i-tabler-search',
  'i-tabler-menu-2',
  'i-tabler-x',
  'i-tabler-grid-dots',
  'i-tabler-logout',
  'i-tabler-login',
  'i-tabler-home',
  'i-tabler-key',
  'i-tabler-crown',
  'i-tabler-shield-check',
  'i-tabler-users',
  'i-tabler-star',
  'i-tabler-clipboard',
  'i-tabler-lock',
  'i-tabler-ghost-2',
  'i-tabler-bug',
  'i-tabler-alert-triangle',
  'i-tabler-info-circle',
  'i-tabler-gavel',
  'i-tabler-server-2',
  'i-tabler-chevron-down',
  'i-tabler-heart',
  'i-tabler-code',
  'i-tabler-check',
  'i-tabler-swords',
  'i-tabler-device-floppy',
  'i-tabler-loader-2',
  'i-tabler-circle-check',
  'i-tabler-ban',
  'i-tabler-trophy',
  'i-tabler-ticket',
  'i-tabler-clock',
  'i-tabler-bulb',
  'i-tabler-hash',
  'i-tabler-award',
  'i-tabler-rocket',
  'i-tabler-gift'
 ];

 const shortcuts = [
  { keys: ['?'], what: 'Keyboard shortcuts overlay' },
  { keys: ['Ctrl', 'K'], what: 'Search settings (server pages)' },
  { keys: ['Ctrl', 'K'], what: 'Server picker' },
  { keys: ['g', 'd'], what: 'Go to your area' },
  { keys: ['g', 'r'], what: 'Go to reminders' },
  { keys: ['g', 's'], what: 'Go to bot settings' },
  { keys: ['Esc'], what: 'Close any overlay' }
 ];

 const toc = [
  { id: 'folio', label: 'Folio pieces' },
  { id: 'tokens', label: 'Tokens' },
  { id: 'typography', label: 'Typography' },
  { id: 'space-radius', label: 'Space and radius' },
  { id: 'buttons', label: 'Buttons' },
  { id: 'badges', label: 'Badges' },
  { id: 'forms', label: 'Forms' },
  { id: 'select', label: 'Select' },
  { id: 'feedback', label: 'Feedback' },
  { id: 'overlay', label: 'Overlay and tabs' },
  { id: 'patterns', label: 'Patterns' },
  { id: 'errors', label: 'Error catalogue' },
  { id: 'icons', label: 'Icons' },
  { id: 'motion', label: 'Motion' }
 ];
</script>

{#snippet tabA()}
 <div class="p-4 space-y-3">
  <p class="text-sm text-paper-dim">Panels stay mounted; type here, switch away, come back.</p>
  <!-- Rendered in both Tabs specimens, so it is named by aria-label instead of an id. -->
  <input type="text" class="input-base max-w-xs text-sm" aria-label="Tab panel text" placeholder="Type here" />
 </div>
{/snippet}
{#snippet tabB()}
 <p class="text-sm text-paper-dim p-4">Second panel with a numeric badge on its tab.</p>
{/snippet}
{#snippet tabC()}
 <p class="text-sm text-paper-dim p-4">Third panel. Arrow keys move between tabs.</p>
{/snippet}

<svelte:head>
 <title>Design Check · Ayako Dashboard</title>
</svelte:head>

<div class="p-6 lg:pl-6 lg:pr-14 lg:pt-8 lg:pb-16">
 <div class="max-w-4xl">
  <p class="section-label mb-2">Dev · Design check</p>
  <h1 class="font-display text-[2.25rem] font-600 leading-tight tracking-[-0.015em] text-paper">
   Folio, exercised end to end
  </h1>
  <p class="font-display italic text-lg text-paper-dim mt-2 max-w-prose">
   Every token, component, state and pattern of the design system, live on one page. If a change
   breaks something visual, it breaks here first. The rules behind it live in DESIGN.md at the
   root of this app.
  </p>

  <nav aria-label="Page contents" class="mt-8 panel p-5">
   <h2 class="section-label mb-3">Contents</h2>
   <ol class="grid grid-cols-2 sm:grid-cols-3 gap-x-6 gap-y-1.5">
    {#each toc as item (item.id)}
     <li>
      <a
       href={`#${item.id}`}
       class="inline-flex items-center font-mono text-sm text-paper-dim hover:text-accent transition-colors duration-120 focus-ring rounded-sm"
      >
       {item.label}
      </a>
     </li>
    {/each}
   </ol>
  </nav>

  <div class="space-y-14 mt-14">
   <!-- FOLIO PIECES -->
   <section id="folio" class="scroll-mt-6">
    <h2 class="section-label mb-1">Folio pieces</h2>
    <h3 class="text-lg font-600 text-paper">Ornaments, slips, stems and the chat sheet</h3>
    <p class="mt-1 text-sm text-paper-dim max-w-prose">
     The ornaments are the Website's drawings. The chat below runs on sample payloads with its
     composer disabled, exactly as it ships until the assistant backend exists.
    </p>

    <div class="mt-6 flex flex-wrap items-end gap-8 text-paper-faint">
     <figure class="m-0 grid justify-items-center gap-1"><Bloom size={96} color="var(--accent)" /><figcaption class="section-label">Bloom</figcaption></figure>
     <figure class="m-0 grid justify-items-center gap-1"><Sprig size={96} /><figcaption class="section-label">Sprig</figcaption></figure>
     <figure class="m-0 grid justify-items-center gap-1"><ShellWilt size={96} color="var(--paper-faint)" /><figcaption class="section-label">Wilt</figcaption></figure>
     <figure class="m-0 grid justify-items-center gap-1"><Flourish width={180} color="var(--paper-faint)" /><figcaption class="section-label">Flourish</figcaption></figure>
     <div class="w-60"><StemNav groups={stemDemo} current="#folio-bud" /></div>
    </div>

    <div class="mt-8 max-w-lg space-y-[-7px]">
     <div class="slip relative -rotate-[0.55deg] flex items-center gap-4 px-4 py-3.5">
      <Tape class="-top-2.5 left-9" angle={-4} />
      <span class="font-display text-lg font-600 w-24">Ticketing</span>
      <span class="flex-1 text-[0.95rem] text-quill-soft">A slip: unfinished work pinned to the plate.</span>
      <button type="button" class="btn-quill min-h-8.5 px-3.5 text-sm on-sheet">Open</button>
     </div>
     <div class="slip relative rotate-[0.5deg] translate-x-2 flex items-center gap-4 px-4 py-3.5 bg-sheet">
      <span class="font-display text-lg font-600 w-24">Giveaways</span>
      <span class="flex-1 text-[0.95rem] text-quill-soft">Slips overlap and alternate their tilt.</span>
      <button type="button" class="btn-petal min-h-8.5 px-3.5 text-sm on-sheet">Primary</button>
     </div>
    </div>

    <div class="mt-10 h-[44rem] w-full max-w-md lg:ml-6 border border-line">
     <ChatSheet
      title="Specimen server"
      items={chatItems}
      onconfirm={(id) => setConfirm(id, 'done')}
      ondismiss={(id) => setConfirm(id, 'dismissed')}
      onrevert={revert}
     />
    </div>
   </section>

   <!-- TOKENS -->
   <section id="tokens" class="scroll-mt-6">
    <h2 class="section-label mb-1">Tokens</h2>
    <h3 class="text-lg font-600 text-paper">Color</h3>
    <p class="mt-1 text-sm text-paper-dim max-w-prose">
     Click a swatch to copy its hex value. Contrast ratios are against plate-0.
    </p>
    {#each tokenGroups as group (group.label)}
     <div class="mt-5">
      <h4 class="section-label mb-2">{group.label}</h4>
      <ul class="panel divide-y divide-line">
       {#each group.tokens as token (token.name)}
        <li>
         <button
          onclick={() => copy(token.name, token.hex)}
          class="w-full flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-2.5 hover:bg-plate-3 transition-colors duration-120 focus-ring text-left"
          aria-label={`Copy ${token.name} (${token.hex})`}
         >
          <span
           class="w-8 h-8 rounded-sm border border-line shrink-0"
           style={`background:${token.hex}`}
           aria-hidden="true"
          ></span>
          <code class="font-mono text-sm text-paper w-32 shrink-0">{token.name}</code>
          <code class="font-mono text-xs text-paper-faint w-24 shrink-0">{token.hex}</code>
          <span class="text-sm text-paper-dim flex-1">{token.note}</span>
          <span
           class="font-mono text-xs shrink-0 transition-colors duration-120"
           class:text-success={copiedKey === token.name}
           class:text-paper-faint={copiedKey !== token.name}
           aria-live="polite"
          >
           {copiedKey === token.name ? 'copied' : 'copy'}
          </span>
         </button>
        </li>
       {/each}
      </ul>
     </div>
    {/each}
   </section>

   <!-- TYPOGRAPHY -->
   <section id="typography" class="scroll-mt-6">
    <h2 class="section-label mb-1">Typography</h2>
    <h3 class="text-lg font-600 text-paper">Three faces, three jobs</h3>
    <div class="mt-5 panel divide-y divide-line">
     <div class="px-5 py-4">
      <p class="font-display font-600 text-2xl tracking-tight text-paper">Fraunces 600</p>
      <p class="mt-1 font-mono text-xs text-paper-faint">
       font-display · headings, names, buttons. Italic for the state sentence
      </p>
     </div>
     <div class="px-5 py-4">
      <p class="text-base text-paper">
       Spectral carries every sentence and label, as on the Website.
      </p>
      <p class="mt-1 font-mono text-xs text-paper-faint">
       font-sans · 400 body, 500 labels, 600 headings
      </p>
     </div>
     <div class="px-5 py-4">
      <p class="font-mono text-sm text-paper">IBM Plex Mono · IDs, tokens, 2026-11-30T21:14Z, kbd</p>
      <p class="mt-1 font-mono text-xs text-paper-faint">
       font-mono · plus the uppercase section-label signature
      </p>
     </div>
    </div>

    <div class="mt-5 panel divide-y divide-line">
     {#each typeScale as step (step.cls)}
      <div class="flex items-baseline gap-5 px-5 py-3">
       <code class="font-mono text-xs text-paper-faint w-20 shrink-0">{step.cls}</code>
       <code class="font-mono text-xs text-paper-faint w-12 shrink-0">{step.px}</code>
       <span class={[step.cls, 'text-paper truncate']}>Pressed, not printed</span>
       <span class="text-xs text-paper-faint ml-auto shrink-0 hidden sm:block">{step.use}</span>
      </div>
     {/each}
    </div>
   </section>

   <!-- SPACE / RADIUS -->
   <section id="space-radius" class="scroll-mt-6">
    <h2 class="section-label mb-1">Space and radius</h2>
    <h3 class="text-lg font-600 text-paper">The scale</h3>
    <div class="mt-5 panel p-5">
     <ul class="space-y-1.5">
      {#each spacingScale as n (n)}
       <li class="flex items-center gap-4">
        <code class="font-mono text-xs text-paper-faint w-16 shrink-0">{n} · {n * 4}px</code>
        <span class="h-2 bg-accent/40 rounded-sm" style={`width:${n * 4}px`} aria-hidden="true"
        ></span>
       </li>
      {/each}
     </ul>
     <p class="mt-4 font-mono text-xs text-paper-faint">1 unit = 4px = 0.25rem</p>
    </div>
    <div class="mt-5 grid grid-cols-2 sm:grid-cols-4 gap-4">
     {#each radii as r (r.cls)}
      <div class="panel-2 p-4 flex flex-col items-start gap-2.5">
       <span class={['w-12 h-12 bg-plate-4 border border-line-strong', r.cls]} aria-hidden="true"
       ></span>
       <div>
        <code class="font-mono text-xs text-paper">{r.cls}</code>
        <p class="text-xs text-paper-faint mt-0.5">{r.px} · {r.use}</p>
       </div>
      </div>
     {/each}
    </div>
   </section>

   <!-- BUTTONS -->
   <section id="buttons" class="scroll-mt-6">
    <h2 class="section-label mb-1">Buttons</h2>
    <h3 class="text-lg font-600 text-paper">One primary per region</h3>
    <div class="mt-5 panel p-5 space-y-6">
     <div>
      <h4 class="section-label mb-3">Shortcut classes</h4>
      <div class="flex flex-wrap items-center gap-3">
       <button class="btn-primary h-9 px-4 text-sm">btn-primary</button>
       <button class="btn-secondary h-9 px-4 text-sm">btn-secondary</button>
       <button class="btn-ghost h-9 px-4 text-sm">btn-ghost</button>
       <button class="btn-danger-quiet h-9 px-4 text-sm">btn-danger-quiet</button>
       <button class="btn-danger-solid h-9 px-4 text-sm">btn-danger-solid</button>
       <button class="btn-link text-sm">btn-link</button>
      </div>
     </div>
     <div>
      <h4 class="section-label mb-3">Component sizes</h4>
      <div class="flex flex-wrap items-center gap-3">
       <Button size="xs">Extra small</Button>
       <Button size="sm">Small</Button>
       <Button size="md">Medium</Button>
       <Button size="lg">Large</Button>
      </div>
     </div>
     <div>
      <h4 class="section-label mb-3">States</h4>
      <div class="flex flex-wrap items-center gap-3">
       <Button loading>Saving</Button>
       <Button disabled>Disabled</Button>
       <Button variant="secondary" iconLeft="i-tabler-device-floppy">With icon</Button>
       <Button variant="danger" outlined>Delete instance</Button>
      </div>
     </div>
    </div>
   </section>

   <!-- BADGES -->
   <section id="badges" class="scroll-mt-6">
    <h2 class="section-label mb-1">Badges</h2>
    <h3 class="text-lg font-600 text-paper">Status, never decoration</h3>
    <div class="mt-5 panel p-5 flex flex-wrap items-center gap-3">
     <Badge text="primary" variant="primary" />
     <Badge text="success" variant="success" />
     <Badge text="danger" variant="danger" />
     <Badge text="warning" variant="warning" />
     <Badge text="info" variant="info" />
     <Badge text="neutral" variant="neutral" />
     <Badge text="with icon" variant="primary" icon="i-tabler-star" />
     <Badge text="pill" variant="neutral" rounded />
    </div>
   </section>

   <!-- FORMS -->
   <section id="forms" class="scroll-mt-6">
    <h2 class="section-label mb-1">Forms</h2>
    <h3 class="text-lg font-600 text-paper">Labels above, validation below</h3>
    <div class="mt-5 panel p-5 space-y-7 max-w-lg">
     <TextInput label="Plain text" id="dc-text" bind:value={textValue} />
     <TextInput label="With a limit" id="dc-limited" maxLen={40} bind:value={limitedValue} />
     <FormField
      label="Email"
      id="dc-email"
      error={emailError}
      required
      description="Blur with an invalid address to trigger the error."
     >
      <input
       id="dc-email"
       type="email"
       class="input-base"
       onblur={(e) => {
        const v = (e.target as HTMLInputElement).value;
        emailError = v && !v.includes('@') ? 'That does not look like an email address.' : '';
       }}
      />
     </FormField>
     <div class="flex items-center gap-3">
      <ColorSwatch label="Colour" value={colorValue} oninput={(color) => (colorValue = color)} />
      <span class="font-mono text-sm text-paper-dim">{colorValue || 'Not set'}</span>
     </div>
     <div class="space-y-4">
      <Switch name="dc-switch-md" title="Default switch" bind:checked={switchOn} />
      <Switch name="dc-switch-sm" title="Small switch" size="sm" bind:checked={switchSmall} />
      <Switch name="dc-switch-dis" title="Disabled switch" disabled bind:checked={switchDisabled} />
     </div>
    </div>
   </section>

   <!-- SELECT -->
   <section id="select" class="scroll-mt-6">
    <h2 class="section-label mb-1">Select</h2>
    <h3 class="text-lg font-600 text-paper">Batch commit on close</h3>
    <div class="mt-5 panel p-5 grid grid-cols-1 sm:grid-cols-2 gap-6">
     <div>
      <h4 class="section-label mb-2">Single</h4>
      <Select
       type="string"
       id="dc-select-single"
       label="Pick one"
       options={['Warn', 'Timeout', 'Kick', 'Ban']}
       maxOpts={1}
       minOpts={0}
       bind:selectedOptions={selectSingle}
      />
     </div>
     <div>
      <h4 class="section-label mb-2">Multi + display encoding</h4>
      <Select
       type="string"
       id="dc-select-multi"
       label="Pick several"
       options={['1|||Monday', '2|||Tuesday', '3|||Wednesday', '4|||Thursday', '5|||Friday']}
       maxOpts={5}
       minOpts={0}
       bind:selectedOptions={selectMulti}
      />
     </div>
     <div>
      <h4 class="section-label mb-2">Searchable roles</h4>
      <Select
       type="Role"
       id="dc-select-roles"
       label="Pick roles"
       options={specimenRoles}
       maxOpts={25}
       minOpts={0}
       required={false}
       searchable
       bind:selectedOptions={selectRoles}
      />
     </div>
    </div>
   </section>

   <!-- FEEDBACK -->
   <section id="feedback" class="scroll-mt-6">
    <h2 class="section-label mb-1">Feedback</h2>
    <h3 class="text-lg font-600 text-paper">Nothing ends silently</h3>
    <div class="mt-5 panel p-5 space-y-6">
     <div>
      <h4 class="section-label mb-3">Toasts</h4>
      <div class="flex flex-wrap gap-3">
       <Button variant="secondary" size="sm" onclick={() => showToast('success', 'Settings saved.')}>
        Success toast
       </Button>
       <Button
        variant="secondary"
        size="sm"
        onclick={() => showToast('error', 'Could not reach the API.')}
       >
        Error toast
       </Button>
       <Button variant="secondary" size="sm" onclick={() => showToast('info', 'Sync scheduled.')}>
        Info toast
       </Button>
      </div>
     </div>
     <div>
      <h4 class="section-label mb-3">Live region (screen readers)</h4>
      <div class="flex items-center gap-4">
       <Button variant="secondary" size="sm" onclick={announce}>Trigger announcement</Button>
       {#if liveMessage}
        <span class="font-mono text-xs text-paper-faint">{liveMessage}</span>
       {/if}
      </div>
      <LiveRegion message={liveMessage} />
     </div>
     <div>
      <h4 class="section-label mb-3">Spinners</h4>
      <div class="flex items-center gap-6">
       <LoadingSpinner size="sm" label="Loading content" />
       <LoadingSpinner size="md" variant="ring" label="Processing" />
       <LoadingSpinner size="lg" variant="dots" label="Please wait" />
      </div>
     </div>
     <div>
      <h4 class="section-label mb-3">Progress</h4>
      <div class="space-y-4 max-w-sm">
       <ProgressIndicator value={progressDemo} showLabel label="Determinate" />
       <ProgressIndicator indeterminate label="Indeterminate" />
       <div class="flex gap-2">
        <Button
         variant="ghost"
         size="xs"
         onclick={() => (progressDemo = Math.max(0, progressDemo - 12))}
        >
         Less
        </Button>
        <Button
         variant="ghost"
         size="xs"
         onclick={() => (progressDemo = Math.min(100, progressDemo + 12))}
        >
         More
        </Button>
       </div>
      </div>
     </div>
     <div>
      <h4 class="section-label mb-3">Skeletons</h4>
      <div class="space-y-2 max-w-sm">
       <Skeleton variant="text" lines={3} />
       <div class="flex items-center gap-3">
        <Skeleton variant="circular" width="36px" />
        <Skeleton variant="rectangular" width="100%" height="36px" />
       </div>
      </div>
     </div>
     <div>
      <h4 class="section-label mb-3">Empty state</h4>
      <EmptyState
       icon="i-tabler-bell"
       title="No reminders yet"
       description="Reminders you create appear here."
       actionLabel="Create reminder"
       onAction={() => showToast('info', 'This is where the action would run.')}
      />
     </div>
    </div>
   </section>

   <!-- OVERLAY + TABS -->
   <section id="overlay" class="scroll-mt-6">
    <h2 class="section-label mb-1">Overlay and tabs</h2>
    <h3 class="text-lg font-600 text-paper">Transient surfaces</h3>
    <div class="mt-5 panel p-5 space-y-6">
     <div>
      <h4 class="section-label mb-3">Modal (last resort)</h4>
      <Button variant="secondary" size="sm" onclick={() => (showModal = true)}>Open modal</Button>
     </div>
     <div>
      <h4 class="section-label mb-3">Tabs · segmented</h4>
      <Tabs
       tabs={[
        { id: 'tab-a', label: 'Overview', content: tabA },
        { id: 'tab-b', label: 'Details', badge: 3, content: tabB },
        { id: 'tab-c', label: 'History', content: tabC }
       ]}
      />
     </div>
     <div>
      <h4 class="section-label mb-3">Tabs · underline</h4>
      <Tabs
       variant="underline"
       tabs={[
        { id: 'utab-a', label: 'Overview', content: tabA },
        { id: 'utab-b', label: 'Details', badge: 3, content: tabB },
        { id: 'utab-c', label: 'History', content: tabC }
       ]}
      />
     </div>
     <div>
      <h4 class="section-label mb-3">Timestamps</h4>
      <div class="flex flex-wrap gap-2.5">
       <Timestamp time={Date.now()} type="t" />
       <Timestamp time={Date.now()} type="D" />
       <Timestamp time={Date.now() + 86_400_000} type="R" />
      </div>
     </div>
    </div>
   </section>

   <!-- PATTERNS -->
   <section id="patterns" class="scroll-mt-6">
    <h2 class="section-label mb-1">Patterns</h2>
    <h3 class="text-lg font-600 text-paper">The recurring shapes</h3>

    <div class="mt-5 space-y-5">
     <div class="panel p-5">
      <h4 class="section-label mb-3">The save bar ("selvage")</h4>
      <div class="relative overflow-hidden rounded-lg border border-line bg-plate-1 max-w-md">
       <span class="absolute top-0 left-0 right-0 h-0.5 bg-accent" aria-hidden="true"></span>
       <div class="flex items-center justify-between gap-4 px-4 py-3">
        <p class="text-sm text-paper-dim">Unsaved changes</p>
        <div class="flex gap-2">
         <button class="btn-ghost h-8 px-3 text-sm">Cancel</button>
         <button class="btn-primary h-8 px-3 text-sm">Save changes</button>
        </div>
       </div>
      </div>
      <p class="mt-2.5 text-xs text-paper-faint">
       Docks bottom-center on dirty forms · role=status aria-live=polite · the accent thread is
       its signature.
      </p>
     </div>

     <div class="panel p-5">
      <h4 class="section-label mb-3">Navigation row + active tick</h4>
      <div class="max-w-xs space-y-0.5">
       <span
        class="relative flex items-center gap-2.5 h-9 rounded-md px-2.5 text-sm bg-plate-3 text-paper font-500"
       >
        <span
         class="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-4 rounded-full bg-accent"
         aria-hidden="true"
        ></span>
        <span class="i-tabler-bell text-lg" aria-hidden="true"></span>
        Active row
       </span>
       <span class="relative flex items-center gap-2.5 h-9 rounded-md px-2.5 text-sm text-paper-dim">
        <span class="i-tabler-link text-lg" aria-hidden="true"></span>
        Inactive row
       </span>
      </div>
     </div>

     <div class="panel p-5">
      <h4 class="section-label mb-3">Markdown content</h4>
      <div class="markdown-content text-sm text-paper-dim max-w-prose">
       <p>
        Settings descriptions render <strong>bold</strong>, <em>emphasis</em>,
        <code>inline code</code>, and <a href="/@me/designs">links</a> through one global
        stylesheet.
       </p>
      </div>
     </div>

     <div class="panel p-5">
      <h4 class="section-label mb-3">Keyboard shortcuts</h4>
      <ul class="grid grid-cols-1 sm:grid-cols-2 gap-y-2 gap-x-8">
       {#each shortcuts as s (s.what)}
        <li class="flex items-center justify-between gap-4 text-sm text-paper-dim">
         <span>{s.what}</span>
         <span class="flex gap-1">
          {#each s.keys as k, ki (ki)}
           <kbd class="kbd-key">{k}</kbd>
          {/each}
         </span>
        </li>
       {/each}
      </ul>
     </div>
    </div>
   </section>

   <!-- ERROR CATALOGUE -->
   <section id="errors" class="scroll-mt-6">
    <h2 class="section-label mb-1">Error catalogue</h2>
    <h3 class="text-lg font-600 text-paper">Shared with the real error pages</h3>
    <ul class="mt-5 panel divide-y divide-line">
     {#each ERROR_DEFINITIONS as def (def.code)}
      <li class="px-5 py-3.5 flex items-baseline gap-4">
       <code class="font-mono text-sm text-accent w-10 shrink-0">{def.code}</code>
       <span
        class={[def.icon, 'text-base text-paper-dim relative top-0.5 shrink-0']}
        aria-hidden="true"
       ></span>
       <div>
        <h4 class="text-sm font-600 text-paper">{def.title}</h4>
        <p class="text-sm text-paper-dim mt-0.5">{def.description}</p>
       </div>
      </li>
     {/each}
    </ul>
   </section>

   <!-- ICONS -->
   <section id="icons" class="scroll-mt-6">
    <h2 class="section-label mb-1">Icons</h2>
    <h3 class="text-lg font-600 text-paper">Tabler, safelisted</h3>
    <p class="mt-1 text-sm text-paper-dim max-w-prose">Click to copy the class name.</p>
    <div class="mt-5 panel p-5 grid grid-cols-4 sm:grid-cols-6 md:grid-cols-8 gap-1">
     {#each iconList as icon (icon)}
      <button
       onclick={() => copy(icon, icon)}
       title={icon}
       class="flex flex-col items-center gap-1.5 rounded-md p-2.5 hover:bg-plate-3 transition-colors duration-120 focus-ring"
       aria-label={`Copy ${icon}`}
      >
       <span
        class={[icon, 'text-xl', copiedKey === icon ? 'text-success' : 'text-paper-dim']}
        aria-hidden="true"
       ></span>
       <span class="font-mono text-xs text-paper-faint truncate w-full text-center">
        {copiedKey === icon ? 'copied' : icon.split('-').slice(2).join('-')}
       </span>
      </button>
     {/each}
    </div>
   </section>

   <!-- MOTION -->
   <section id="motion" class="scroll-mt-6">
    <h2 class="section-label mb-1">Motion</h2>
    <h3 class="text-lg font-600 text-paper">120 · 180 · 240, ease-out</h3>
    <div class="mt-5 panel p-5">
     <div class="flex items-center gap-4">
      <Button variant="secondary" size="sm" onclick={() => (motionKey += 1)}>Replay enter</Button>
      <p class="text-xs text-paper-faint">fade + 4px rise, 180ms, the standard entrance</p>
     </div>
     {#key motionKey}
      <div class="mt-4 panel-2 p-4 max-w-sm motion-demo">
       <p class="text-sm text-paper">A row entering the way everything enters.</p>
      </div>
     {/key}
     <p class="mt-4 text-xs text-paper-faint">
      Hover any button or row on this page for the 120ms fill shift; press for the half-pixel
      sink. Nothing scales, nothing bounces.
     </p>
    </div>
   </section>
  </div>

  <footer class="mt-14 border-t border-line pt-5 pb-2">
   <p class="font-mono text-xs text-paper-faint">
    Living documentation · reflects the current system · rules in apps/Dashboard/DESIGN.md
   </p>
  </footer>
 </div>
</div>

{#if showModal}
 <Modal
  title="A transient surface"
  description="Escape, backdrop click, and swipe-down all close it. Focus is trapped inside."
  close={() => (showModal = false)}
 >
  <p class="text-sm text-paper-dim">
   Modals are the last resort; this one exists so the focus trap, scroll lock, and mobile bottom
   sheet stay testable.
  </p>
  <div class="mt-5 flex justify-end gap-2">
   <button class="btn-ghost h-9 px-4 text-sm" onclick={() => (showModal = false)}>Close</button>
   <button class="btn-primary h-9 px-4 text-sm" onclick={() => (showModal = false)}>Confirm</button>
  </div>
 </Modal>
{/if}

{#if toastMessage}
 <Toast message={toastMessage} type={toastType} onClose={() => (toastMessage = '')} />
{/if}

<style>
 @keyframes motion-demo-enter {
  from {
   opacity: 0;
   transform: translateY(4px);
  }
  to {
   opacity: 1;
   transform: translateY(0);
  }
 }
 .motion-demo {
  animation: motion-demo-enter 180ms cubic-bezier(0.22, 1, 0.36, 1);
 }
</style>
