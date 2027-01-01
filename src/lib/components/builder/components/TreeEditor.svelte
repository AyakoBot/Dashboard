<script lang="ts">
 /**
  * The editor of one design: the outline of its components, the controls that add one, and the
  * fields of the selected component. Structure changes go through tree.ts, which keeps the bot's
  * nesting rules and limits; field edits write straight into the bound tree.
  *
  * Fields that may hold a placeholder carry `data-ph`. The page inserts a placeholder into the
  * one that last had focus. Nothing here trims, escapes or cuts what is typed: counters count the
  * raw text and anything over a limit is reported, never removed.
  */
 import Button from '$lib/components/generic/Button.svelte';
 import ColorSwatch from '$lib/components/generic/ColorSwatch.svelte';
 import Switch from '$lib/components/generic/Switch.svelte';
 import clsx from 'clsx';
 import { tick } from 'svelte';
 import { unknownPlaceholders, type PlaceholderGroup } from '../shared/placeholders.js';
 import {
  addableInside,
  addKinds,
  addNode,
  attachmentPrefix,
  bindingChoices,
  bindingOf,
  countComponents,
  countText,
  flatten,
  getNode,
  idPrefix,
  isAccessory,
  isSelect,
  kindNames,
  limits,
  moveNode,
  nextCustomId,
  placements,
  removeNode,
  restyleButton,
  setAccessory,
  style,
  summary,
  T,
  textsOf,
  type Binding,
  type ButtonNode,
  type Issue,
  type Placement,
  type Result,
  type SelectNode,
  type Tree
 } from './tree.js';

 let {
  tree = $bindable(),
  selected = $bindable(),
  problems,
  group,
  bindings,
  attach = null,
  linksOnly = false
 }: {
  tree: Tree;
  /** The path of the open component. */
  selected: string | null;
  /** What `issues` of tree.ts found, from the parent, which counts them too. */
  problems: Issue[];
  /** The feature this message is for, whose placeholders are known. */
  group: PlaceholderGroup | null;
  /** The actions a button can call; null while the API does not list them. */
  bindings: Binding[] | null;
  /**
   * The names of the files that go out with the message: all of them, and those an image can
   * show. null where nothing can be attached, which also keeps the File component off the list.
   */
  attach?: { all: string[]; media: string[] } | null;
  /** A person's own design: link buttons only, no selects, no placeholders. */
  linksOnly?: boolean;
 } = $props();

 const uid = $props.id();
 const entries = $derived(flatten(tree));
 const node = $derived(selected ? getNode(tree, selected) : null);
 const general = $derived(problems.filter((problem) => problem.path === ''));
 const own = $derived(problems.filter((problem) => problem.path === selected));
 /** Components the outline marks: a problem, or a placeholder the chosen feature does not offer. */
 const flagged = $derived(
  new Set([
   ...problems.map((problem) => problem.path),
   ...entries
    .filter((entry) => textsOf(entry.node).some((text) => unknownPlaceholders(text, group).length))
    .map((entry) => entry.path)
  ])
 );

 let notice = $state('');
 const apply = (result: Result | null) => {
  if (!result) return;
  if (!result.ok) {
   notice = result.message;
   return;
  }
  notice = '';
  tree = result.tree;
  selected = result.path || null;
 };

 // Below lg the fields of a component sit under the outline, out of sight; bring them up.
 let editor = $state<HTMLElement>();
 const reveal = async () => {
  if (!matchMedia('(max-width: 1023.98px)').matches) return;
  await tick();
  editor?.scrollIntoView({ block: 'start' });
 };
 // Focus moves only from lg up: below it a focused field would open the on-screen keyboard.
 const desk = () => matchMedia('(min-width: 1024px)').matches;
 let outline = $state<HTMLElement>();
 const focusRow = async (path: string | null) => {
  await tick();
  outline?.querySelector<HTMLElement>(`[data-path="${path}"]`)?.focus();
 };
 /** A new component: its panel comes into view clear of the bar, with its first field focused. */
 const revealNew = async () => {
  if (!desk()) return reveal();
  await tick();
  if (!editor) return;
  const at = editor.getBoundingClientRect();
  if (at.top < 0 || at.top > innerHeight * 0.4) editor.scrollIntoView({ block: 'start' });
  // A kind without a field of its own (a row, a section) focuses its first button.
  (
   editor.querySelector<HTMLElement>('input:not([type=checkbox]), textarea, select, [role=switch]') ??
   editor.querySelector<HTMLElement>('button:not(:disabled)')
  )?.focus({ preventScroll: true });
 };
 // Move and Remove keep the focus in the editor: at an edge on the other arrow, after a removal
 // on the outline row of the component that took its place.
 let tools = $state<HTMLElement>();
 const move = async (result: Result | null, offset: -1 | 1) => {
  apply(result);
  if (!desk() || !result?.ok) return;
  await tick();
  const [first, second] = offset < 0 ? ['Move up', 'Move down'] : ['Move down', 'Move up'];
  const ahead = tools?.querySelector<HTMLButtonElement>(`[aria-label="${first}"]`);
  const back = tools?.querySelector<HTMLButtonElement>(`[aria-label="${second}"]`);
  if (ahead && !ahead.disabled) ahead.focus();
  else if (back && !back.disabled) back.focus();
  else void focusRow(selected);
 };
 const remove = (path: string) => {
  const at = entries.findIndex((entry) => entry.path === path);
  const result = removeNode(tree, path);
  apply(result);
  if (!desk() || !result.ok) return;
  const left = flatten(result.tree);
  selected = left[Math.min(at, left.length - 1)]?.path ?? null;
  void focusRow(selected);
 };
 /** Alt+ArrowUp and Alt+ArrowDown on an outline row move that component. */
 const rowKeys = (event: KeyboardEvent, path: string) => {
  if (!event.altKey || (event.key !== 'ArrowUp' && event.key !== 'ArrowDown')) return;
  event.preventDefault();
  const result = moveNode(tree, path, event.key === 'ArrowUp' ? -1 : 1);
  apply(result);
  if (result.ok) void focusRow(selected);
 };
 /** Arrow keys in a radio group: the value to check next, focused; null for any other key. */
 const radioKeys = <V,>(event: KeyboardEvent, values: V[], at: number) => {
  const step = ({ ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 } as Record<string, number>)[event.key];
  if (!step || event.altKey || event.ctrlKey || event.metaKey) return null;
  event.preventDefault();
  const to = (at + step + values.length) % values.length;
  const group = (event.currentTarget as HTMLElement).parentElement;
  void tick().then(() => group?.querySelectorAll<HTMLElement>('[role=radio]')[to]?.focus());
  return values[to];
 };

 // Where a new component goes. Follows the selection, until the user picks another place.
 const spots = $derived(placements(tree, selected));
 let where = $derived(spots[0].where);
 const spot = $derived(spots.find((candidate) => candidate.where === where) ?? spots[0]);
 const addable = $derived(addableInside(tree, spot.parent, !!attach, linksOnly));
 const spotLabel = (place: Placement) => {
  const anchor = place.anchor ? getNode(tree, place.anchor) : null;
  const name = anchor ? kindNames[anchor.type].toLowerCase() : '';
  if (place.where === 'inside') return `Inside this ${name}`;
  if (place.where === 'after') return `After this ${name}`;
  return 'At the end';
 };

 // ponytail: each of these clones the tree to find out whether the move is possible. Fine at
 // 40 components; ask tree.ts for a cheap canMove if the limit ever grows.
 const up = $derived(selected ? moveNode(tree, selected, -1) : null);
 const down = $derived(selected ? moveNode(tree, selected, 1) : null);

 const styles = [
  { value: style.Primary, label: 'Blurple' },
  { value: style.Secondary, label: 'Grey' },
  { value: style.Success, label: 'Green' },
  { value: style.Danger, label: 'Red' },
  { value: style.Link, label: 'Link' }
 ];
 const mediaHint = $derived(
  linksOnly ? 'A link to an image.' : 'A link to an image, or one placeholder that stands for an image.'
 );
 /** Turns a pasted button that calls the bot into a link button without a link yet. */
 const makeLink = (button: ButtonNode) => {
  delete button.custom_id;
  button.url ??= '';
  button.style = style.Link;
 };

 const addOption = (select: SelectNode) => {
  const options = (select.options ??= []);
  let n = options.length + 1;
  while (options.some((option) => option.value === `option-${n}`)) n += 1;
  options.push({ label: `Option ${n}`, value: `option-${n}` });
 };
 const removeOption = (select: SelectNode, index: number) => {
  const options = select.options ?? [];
  options.splice(index, 1);
  // As the bot does: the allowed number of picks never exceeds the choices left.
  if ((select.max_values ?? 1) > options.length) select.max_values = options.length;
  if ((select.min_values ?? 1) > options.length) select.min_values = options.length;
 };
 const number = (raw: string) => (raw.trim() === '' ? undefined : Number(raw));
</script>

{#snippet counter(length: number, limit: number)}
 <span class={clsx('font-mono text-[0.6875rem]', length > limit ? 'text-danger' : 'text-paper-faint')}>
  {length} / {limit}
 </span>
{/snippet}

{#snippet strangers(text: string)}
 {@const unknown = unknownPlaceholders(text, group)}
 {#if group && unknown.length}
  <p class="mt-1 text-sm text-warning">
   {group.name} does not fill in {unknown.map((name) => `{{${name}}}`).join(', ')}. Members will see it as typed.
  </p>
 {/if}
{/snippet}

{#snippet line(
 id: string,
 label: string,
 value: string,
 set: (value: string) => void,
 limit: number | null,
 tokens: boolean,
 hint: string
)}
 <div class="mt-3">
  <div class="flex items-baseline justify-between gap-3">
   <label for="{uid}-{id}" class="font-500 text-paper">{label}</label>
   {#if limit}{@render counter(value.length, limit)}{/if}
  </div>
  <input
   id="{uid}-{id}"
   class="input-base mt-1.5"
   data-ph={tokens ? '' : undefined}
   {value}
   oninput={(e) => set(e.currentTarget.value)}
  />
  {#if hint}<p class="mt-1 text-xs text-paper-faint">{hint}</p>{/if}
  {#if tokens}{@render strangers(value)}{/if}
 </div>
{/snippet}

{#snippet attached(label: string, names: string[], value: string, set: (value: string) => void)}
 {#if names.length}
  <div class="mt-2 flex flex-wrap items-center gap-2">
   <span class="text-xs text-paper-faint">{label}</span>
   {#each names as name (name)}
    <Button
     variant={value.trim() === `${attachmentPrefix}${name}` ? 'secondary' : 'ghost'}
     size="xs"
     onclick={() => set(`${attachmentPrefix}${name}`)}
    >
     {name}
    </Button>
   {/each}
  </div>
 {/if}
{/snippet}

{#snippet customId(id: string, set: (value: string) => void)}
 <div class="mt-3">
  <div class="flex items-baseline justify-between gap-3">
   <label for="{uid}-id" class="font-500 text-paper">Custom ID</label>
   {@render counter(id.length, limits.customId)}
  </div>
  <div class="mt-1.5 flex items-center gap-2">
   <span class="chip">{idPrefix}</span>
   <input
    id="{uid}-id"
    class="input-base font-mono"
    value={id.startsWith(idPrefix) ? id.slice(idPrefix.length) : id}
    oninput={(e) => set(`${idPrefix}${e.currentTarget.value}`)}
   />
  </div>
  <p class="mt-1 text-xs text-paper-faint">Unique in this message.</p>
 </div>
{/snippet}

<section aria-labelledby="{uid}-outline">
 <div class="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
  <h2 id="{uid}-outline" class="font-display text-xl font-600 text-paper">Components</h2>
  <p class="font-mono text-[0.6875rem] text-paper-faint">
   {countComponents(tree)} / {limits.components} components · {countText(tree)} / {limits.text} characters
  </p>
 </div>
 {#each general as problem, i (i)}
  <p class="mt-2 text-sm text-warning">{problem.message}</p>
 {/each}

 {#if entries.length}
  <ul class="mt-3 border-y border-line" bind:this={outline}>
   {#each entries as entry (entry.path)}
    {@const about = summary(entry.node)}
    <li>
     <button
      type="button"
      data-path={entry.path}
      class="w-full flex items-baseline gap-2 py-1.5 pr-3 text-left text-sm text-paper-dim hover:bg-plate-3 hover:text-paper aria-[current=true]:bg-plate-3 aria-[current=true]:text-paper focus-ring"
      style="padding-left: {0.75 + entry.depth * 1.1}rem"
      aria-current={entry.path === selected}
      onclick={() => {
       selected = entry.path;
       void reveal();
      }}
      onkeydown={(e) => rowKeys(e, entry.path)}
     >
      <span class="shrink-0 font-500 text-paper">{kindNames[entry.node.type]}</span>
      {#if about !== kindNames[entry.node.type]}<span class="truncate">{about}</span>{/if}
      {#if flagged.has(entry.path)}
       <span class="i-tabler-alert-triangle ml-auto shrink-0 self-center text-warning" role="img" aria-label="Needs attention"></span>
      {/if}
     </button>
    </li>
   {/each}
  </ul>
 {:else}
  <p class="mt-3 text-paper-dim">This message has no components yet.</p>
 {/if}

 <div class="mt-4">
  <p id="{uid}-add" class="section-label">Add a component</p>
  {#if spots.length > 1}
   <div class="mt-2 flex flex-wrap gap-2" role="radiogroup" aria-labelledby="{uid}-add">
    {#each spots as place, i (place.where)}
     <button
      type="button"
      role="radio"
      aria-checked={place.where === where}
      tabindex={place.where === where ? 0 : -1}
      class="px-3 py-1 rounded-[0.35rem_1rem_0.35rem_1rem] border border-line text-sm text-paper-dim hover:bg-plate-3 hover:text-paper aria-[checked=true]:bg-plate-3 aria-[checked=true]:text-paper aria-[checked=true]:border-line-strong focus-ring"
      onclick={() => (where = place.where)}
      onkeydown={(e) => {
       const next = radioKeys(e, spots.map((candidate) => candidate.where), i);
       if (next) where = next;
      }}
     >
      {spotLabel(place)}
     </button>
    {/each}
   </div>
  {/if}
  <div class="mt-2 flex flex-wrap gap-2">
   {#each addable as kind (kind)}
    <Button variant="secondary" size="xs" onclick={() => {
      const result = addNode(tree, spot.parent, kind, spot.index, !!attach, linksOnly);
      apply(result);
      if (result.ok) void revealNew();
     }}>
     {addKinds[kind]}
    </Button>
   {:else}
    <p class="text-sm text-paper-dim">
     {countComponents(tree) >= limits.components
      ? 'This message is full. Remove a component first.'
      : 'Nothing more fits there.'}
    </p>
   {/each}
  </div>
  {#if notice}<p class="mt-2 text-sm text-danger" role="alert">{notice}</p>{/if}
 </div>
</section>

{#if node && selected}
 {@const path = selected}
 <section bind:this={editor} class="cb-node mt-6 panel-2 p-4" aria-labelledby="{uid}-node">
  <div class="flex flex-wrap items-center justify-between gap-2">
   <h3 id="{uid}-node" class="font-display text-lg font-600 text-paper">{kindNames[node.type]}</h3>
   <div class="flex gap-1" bind:this={tools}>
    <Button variant="ghost" size="sm" ariaLabel="Move up" disabled={!up?.ok} onclick={() => move(up, -1)}>
     <span class="i-tabler-arrow-up" aria-hidden="true"></span>
    </Button>
    <Button variant="ghost" size="sm" ariaLabel="Move down" disabled={!down?.ok} onclick={() => move(down, 1)}>
     <span class="i-tabler-arrow-down" aria-hidden="true"></span>
    </Button>
    <Button variant="ghost" size="sm" disabled={isAccessory(path)} onclick={() => remove(path)}>
     Remove
    </Button>
   </div>
  </div>
  {#each own as problem, i (i)}
   <p class="mt-2 text-sm text-warning">{problem.message}</p>
  {/each}

  <!-- Fresh fields per component, so a switch never shows the last component's state. -->
  {#key path}
   {#if node.type === T.Text}
    <div class="mt-3">
     <div class="flex items-baseline justify-between gap-3">
      <label for="{uid}-content" class="font-500 text-paper">Content</label>
      {@render counter(node.content.length, limits.text)}
     </div>
     <textarea
      id="{uid}-content"
      class="input-base mt-1.5 min-h-32"
      data-ph
      value={node.content}
      oninput={(e) => (node.content = e.currentTarget.value)}
     ></textarea>
     <p class="mt-1 text-xs text-paper-faint">Discord markdown, mentions and emoji work here.</p>
     {@render strangers(node.content)}
    </div>
   {:else if node.type === T.Container}
    {@const colour =
     typeof node.accent_color === 'number' ? `#${node.accent_color.toString(16).padStart(6, '0')}` : null}
    <div class="mt-3 flex flex-wrap items-center gap-3">
     <label for="{uid}-colour" class="font-500 text-paper">Accent colour</label>
     <ColorSwatch
      id="{uid}-colour"
      label="Accent colour"
      value={colour ?? ''}
      oninput={(hex) => (node.accent_color = hex ? parseInt(hex.slice(1), 16) : undefined)}
     />
     {#if colour}
      <span class="font-mono text-xs text-paper-dim">{colour}</span>
      <Button variant="ghost" size="xs" onclick={() => (node.accent_color = undefined)}>Remove colour</Button>
     {:else}
      <span class="text-sm text-paper-dim">None</span>
     {/if}
    </div>
    <div class="mt-3">
     <Switch name="{uid}-spoiler" title="Spoiler" size="sm" checked={node.spoiler === true} onchange={(on) => (node.spoiler = on || undefined)} />
    </div>
   {:else if node.type === T.Section}
    <p class="mt-3 text-sm text-paper-dim">
     Up to {limits.sectionTexts} texts on the left and one accessory on the right. A new accessory replaces the current one.
    </p>
    <div class="mt-2 flex flex-wrap gap-2">
     <Button variant="secondary" size="sm" onclick={() => apply(setAccessory(tree, path, 'button', linksOnly))}>New button accessory</Button>
     <Button variant="secondary" size="sm" onclick={() => apply(setAccessory(tree, path, 'thumbnail'))}>New thumbnail accessory</Button>
    </div>
   {:else if node.type === T.Row}
    <p class="mt-3 text-sm text-paper-dim">A row holds up to {limits.rowButtons} buttons{linksOnly ? '.' : ', or one select menu.'}</p>
   {:else if node.type === T.Separator}
    <div class="mt-3">
     <Switch name="{uid}-divider" title="Divider line" size="sm" checked={node.divider !== false} onchange={(on) => (node.divider = on)} />
    </div>
    <div class="mt-3">
     <Switch name="{uid}-spacing" title="Large spacing" size="sm" checked={node.spacing === 2} onchange={(on) => (node.spacing = on ? 2 : 1)} />
    </div>
   {:else if node.type === T.Thumbnail}
    {@render line('url', 'Link', node.media.url, (value) => (node.media.url = value), null, true, mediaHint)}
    {@render attached('Or an attached file', attach?.media ?? [], node.media.url, (value) => (node.media.url = value))}
    {@render line('alt', 'Alt text', node.description ?? '', (value) => (node.description = value || undefined), limits.mediaAlt, true, '')}
    <div class="mt-3">
     <Switch name="{uid}-spoiler" title="Spoiler" size="sm" checked={node.spoiler === true} onchange={(on) => (node.spoiler = on || undefined)} />
    </div>
   {:else if node.type === T.Gallery}
    {#each node.items as item, i (i)}
     <div class="mt-4 border-t border-line pt-3" role="group" aria-label="Image {i + 1}">
      <div class="flex items-center justify-between gap-2">
       <span class="section-label">Image {i + 1}</span>
       <Button variant="ghost" size="xs" disabled={node.items.length <= 1} onclick={() => node.items.splice(i, 1)}>Remove</Button>
      </div>
      {@render line(`url-${i}`, 'Link', item.media.url, (value) => (item.media.url = value), null, true, mediaHint)}
      {@render attached('Or an attached file', attach?.media ?? [], item.media.url, (value) => (item.media.url = value))}
      {@render line(`alt-${i}`, 'Alt text', item.description ?? '', (value) => (item.description = value || undefined), limits.mediaAlt, true, '')}
     </div>
    {/each}
    <div class="mt-4">
     <Button
      variant="secondary"
      size="sm"
      disabled={node.items.length >= limits.galleryItems}
      onclick={() => node.items.push({ media: { url: '' } })}
     >
      Add an image
     </Button>
    </div>
   {:else if node.type === T.File}
    <p class="mt-3 text-sm text-paper-dim">
     Shows one of the files attached in the send panel, with its name and size. Discord takes no link here.
    </p>
    {@render attached('Attached files', attach?.all ?? [], node.file.url, (value) => (node.file.url = value))}
    <div class="mt-3">
     <Switch name="{uid}-spoiler" title="Spoiler" size="sm" checked={node.spoiler === true} onchange={(on) => (node.spoiler = on || undefined)} />
    </div>
   {:else if node.type === T.Button}
    {@const id = node.custom_id ?? ''}
    {@const bound = node.style !== style.Link && !id.startsWith(idPrefix)}
    {@render line('label', 'Label', node.label ?? '', (value) => (node.label = value || undefined), limits.buttonLabel, true, '')}
    {#if !linksOnly}
    <div class="mt-3">
     <p id="{uid}-style" class="font-500 text-paper">Style</p>
     <div class="mt-1.5 flex flex-wrap gap-2" role="radiogroup" aria-labelledby="{uid}-style">
      {#each styles as option, i (option.value)}
       <button
        type="button"
        role="radio"
        aria-checked={node.style === option.value}
        tabindex={node.style === option.value ? 0 : -1}
        class="px-3 py-1 rounded-[0.35rem_1rem_0.35rem_1rem] border border-line text-sm text-paper-dim hover:bg-plate-3 hover:text-paper aria-[checked=true]:bg-plate-3 aria-[checked=true]:text-paper aria-[checked=true]:border-line-strong focus-ring"
        onclick={() => restyleButton(tree, node, option.value)}
        onkeydown={(e) => {
         const next = radioKeys(e, styles.map((candidate) => candidate.value), i);
         if (next !== null) restyleButton(tree, node, next);
        }}
       >
        {option.label}
       </button>
      {/each}
     </div>
    </div>
    {/if}
    {#if node.style === style.Link}
     {@render line('url', 'Link', node.url ?? '', (value) => (node.url = value), limits.buttonUrl, true, 'Opens in the browser of the member who presses the button.')}
    {:else if linksOnly}
     <div class="mt-3">
      <Button variant="secondary" size="sm" onclick={() => makeLink(node)}>Make it a link button</Button>
     </div>
    {:else}
     {#if bindings}
      <div class="mt-3">
       <label for="{uid}-calls" class="font-500 text-paper">Calls</label>
       <select
        id="{uid}-calls"
        class="input-base mt-1.5"
        value={bound ? id : ''}
        onchange={(e) => (node.custom_id = e.currentTarget.value || nextCustomId(tree, 'button'))}
       >
        <option value="">Nothing</option>
        {#if bound && !bindingOf(bindings, id)}<option value={id}>{id}</option>{/if}
        {#each bindingChoices(bindings) as system (system.group)}
         <optgroup label={system.group}>
          {#each system.options as option (option.customId)}
           <option value={option.customId}>{option.label}</option>
          {/each}
         </optgroup>
        {/each}
       </select>
      </div>
     {:else if bound}
      <div class="mt-3">
       <p class="font-500 text-paper">Calls a bot action</p>
       <p class="mt-1 text-sm text-paper-dim">
        Custom ID <span class="chip">{id}</span>. The Dashboard cannot read the bot's actions yet, so this binding can only be changed with the builder in Discord.
       </p>
       <div class="mt-2">
        <Button variant="secondary" size="sm" onclick={() => (node.custom_id = nextCustomId(tree, 'button'))}>Unbind</Button>
       </div>
      </div>
     {/if}
     {#if !bound}{@render customId(id, (value) => (node.custom_id = value))}{/if}
    {/if}
    <div class="mt-3">
     <Switch name="{uid}-off" title="Disabled" size="sm" checked={node.disabled === true} onchange={(on) => (node.disabled = on || undefined)} />
    </div>
   {:else if isSelect(node) && !linksOnly}
    {@render customId(node.custom_id, (value) => (node.custom_id = value))}
    {@render line('placeholder', 'Placeholder', node.placeholder ?? '', (value) => (node.placeholder = value || undefined), limits.selectPlaceholder, true, 'Shown while nothing is picked.')}
    <div class="mt-3 grid grid-cols-2 gap-3">
     <div>
      <label for="{uid}-min" class="font-500 text-paper">Minimum picks</label>
      <input
       id="{uid}-min"
       type="number"
       min="0"
       max={limits.selectOptions}
       class="input-base mt-1.5"
       value={node.min_values ?? 1}
       oninput={(e) => (node.min_values = number(e.currentTarget.value))}
      />
     </div>
     <div>
      <label for="{uid}-max" class="font-500 text-paper">Maximum picks</label>
      <input
       id="{uid}-max"
       type="number"
       min="1"
       max={limits.selectOptions}
       class="input-base mt-1.5"
       value={node.max_values ?? 1}
       oninput={(e) => (node.max_values = number(e.currentTarget.value))}
      />
     </div>
    </div>
    <div class="mt-3">
     <Switch name="{uid}-off" title="Disabled" size="sm" checked={node.disabled === true} onchange={(on) => (node.disabled = on || undefined)} />
    </div>
    {#if node.type === T.StringSelect}
     {@const options = node.options ?? []}
     {#each options as option, i (i)}
      <div class="mt-4 border-t border-line pt-3" role="group" aria-label="Choice {i + 1}">
       <div class="flex items-center justify-between gap-2">
        <span class="section-label">Choice {i + 1}</span>
        <Button variant="ghost" size="xs" disabled={options.length <= 1} onclick={() => removeOption(node, i)}>Remove</Button>
       </div>
       {@render line(`label-${i}`, 'Label', option.label, (value) => (option.label = value), limits.selectText, true, '')}
       {@render line(`value-${i}`, 'Value', option.value, (value) => (option.value = value), limits.selectText, false, 'Members do not see it. Unique among the choices.')}
       {@render line(`description-${i}`, 'Description', option.description ?? '', (value) => (option.description = value || undefined), limits.selectText, true, '')}
      </div>
     {/each}
     <div class="mt-4">
      <Button variant="secondary" size="sm" disabled={options.length >= limits.selectOptions} onclick={() => addOption(node)}>
       Add a choice
      </Button>
     </div>
    {/if}
   {/if}
  {/key}
 </section>
{/if}

<style>
 .cb-node {
  scroll-margin-top: 1rem;
 }
</style>
