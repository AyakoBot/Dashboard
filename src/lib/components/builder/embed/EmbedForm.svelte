<script lang="ts">
 /**
  * The form for every part of an embed the bot's builder supports. Text is kept exactly as
  * typed, placeholders included. The counters use Discord's limits and count the raw text.
  * Inputs marked data-ph take a placeholder from the panel (see EmbedEditor).
  */
 import Button from '$lib/components/generic/Button.svelte';
 import Switch from '$lib/components/generic/Switch.svelte';
 import clsx from 'clsx';
 import { tick, untrack } from 'svelte';
 import {
  notMediaPlaceholder,
  unknownPlaceholders,
  type PlaceholderGroup
 } from '../shared/placeholders.js';
 import {
  fromLocalInput,
  limits,
  linkProblem,
  newField,
  parseColor,
  toLocalInput,
  type EmbedDraft
 } from './embed.js';

 let {
  draft = $bindable(),
  group,
  plain = false
 }: {
  draft: EmbedDraft;
  /** The feature the message is for; null when none is chosen. */
  group: PlaceholderGroup | null;
  /** Nothing fills in placeholders here, so a link field takes only a link. */
  plain?: boolean;
 } = $props();

 const uid = $props.id();
 type TextKey = Exclude<keyof EmbedDraft, 'fields' | 'color' | 'timestamp'>;

 let colorError = $state('');
 const commitColor = (text: string) => {
  const color = text.trim() ? parseColor(text) : '';
  colorError = color === null ? 'Use a six-digit hex colour such as #e0a48f.' : '';
  if (color !== null) draft.color = color;
 };
 // The text stays as typed, so its undo history survives; the swatch, Remove or a pasted design
 // replace it only when it no longer says the same colour.
 let colorText = $state(untrack(() => draft.color));
 $effect(() => {
  const color = draft.color;
  untrack(() => {
   if ((colorText.trim() ? parseColor(colorText) : '') !== color) colorText = color;
  });
 });

 /** After a field is removed: the name of the one that took its place, or Add field. */
 const removeField = async (index: number) => {
  draft.fields.splice(index, 1);
  await tick();
  const next = draft.fields[index] ?? draft.fields[index - 1];
  (next
   ? document.getElementById(`${uid}-name-${next.key}`)
   : document.querySelector<HTMLElement>(`#${uid}-add button`)
  )?.focus();
 };

 const move = async (index: number, by: -1 | 1) => {
  const to = index + by;
  if (to < 0 || to >= draft.fields.length) return;
  const moved = draft.fields[index];
  [draft.fields[index], draft.fields[to]] = [draft.fields[to], moved];
  // The row moves in the page; the keyboard focus goes with it.
  await tick();
  const button = document.getElementById(`${uid}-${by < 0 ? 'up' : 'down'}-${moved.key}`);
  (button instanceof HTMLButtonElement && !button.disabled
   ? button
   : document.getElementById(`${uid}-name-${moved.key}`)
  )?.focus();
 };
</script>

{#snippet count(length: number, max: number)}
 <span
  class={clsx('font-mono text-[0.6875rem]', length > max ? 'text-danger' : 'text-paper-faint')}
 >
  {length} / {max}
 </span>
{/snippet}

{#snippet notes(value: string, isLink: boolean, isImage = false)}
 {@const unknown = unknownPlaceholders(value, group)}
 {@const notImage = isImage ? notMediaPlaceholder(value, group) : null}
 {#if isLink && linkProblem(value, plain)}
  <p class="mt-1 text-sm text-warning">
   Discord takes an http or https link here{plain ? '.' : ', or a placeholder on its own.'}
  </p>
 {/if}
 {#if notImage}
  <p class="mt-1 text-sm text-warning">
   {group?.name} cannot turn {`{{${notImage}}}`} into an image.
  </p>
 {/if}
 {#if unknown.length}
  <p class="mt-1 text-sm text-warning">
   {group?.name} does not fill in {unknown.map((name) => `{{${name}}}`).join(', ')}. It is sent as
   typed.
  </p>
 {/if}
{/snippet}

{#snippet text(key: TextKey, label: string, kind: 'line' | 'area' | 'link' | 'image', max?: number)}
 {@const id = `${uid}-${key}`}
 <div class="min-w-0">
  <div class="flex items-baseline justify-between gap-3">
   <label for={id} class="font-500 text-paper">{label}</label>
   {#if max}{@render count(draft[key].length, max)}{/if}
  </div>
  {#if kind === 'area'}
   <textarea {id} class="input-base mt-1.5 min-h-32" data-ph bind:value={draft[key]}></textarea>
  {:else}
   <input
    {id}
    class="input-base mt-1.5"
    data-ph
    autocomplete="off"
    spellcheck={kind === 'line'}
    bind:value={draft[key]}
   />
  {/if}
  {@render notes(draft[key], kind === 'link' || kind === 'image', kind === 'image')}
 </div>
{/snippet}

<div class="eb-form">
 <section class="eb-group" aria-labelledby="{uid}-author">
  <h3 id="{uid}-author" class="section-label">Author</h3>
  <div class="eb-pair">
   {@render text('authorName', 'Name', 'line', limits.authorName)}
   {@render text('authorUrl', 'Link', 'link')}
  </div>
  {@render text('authorIcon', 'Author icon', 'image')}
 </section>

 <section class="eb-group" aria-labelledby="{uid}-body">
  <h3 id="{uid}-body" class="section-label">Body</h3>
  <div class="eb-pair">
   {@render text('title', 'Title', 'line', limits.title)}
   {@render text('url', 'Title link', 'link')}
  </div>
  {@render text('description', 'Description', 'area', limits.description)}
  <div>
   <label for="{uid}-color" class="font-500 text-paper">Colour</label>
   <div class="mt-1.5 flex flex-wrap items-center gap-2">
    <input
     type="color"
     class="eb-swatch border border-line-strong bg-plate-2 focus-ring"
     aria-label="Pick a colour"
     value={draft.color || '#000000'}
     oninput={(e) => commitColor(e.currentTarget.value)}
    />
    <div class="w-36">
     <input
      id="{uid}-color"
      class="input-base font-mono"
      placeholder="#e0a48f"
      autocomplete="off"
      spellcheck="false"
      bind:value={colorText}
      oninput={(e) => {
       // A valid colour or an empty field shows at once; the error waits until the field is left.
       const text = e.currentTarget.value;
       const color = text.trim() ? parseColor(text) : '';
       if (color !== null) {
        draft.color = color;
        colorError = '';
       }
      }}
      onchange={(e) => {
       commitColor(e.currentTarget.value);
       colorText = parseColor(colorText) ?? colorText;
      }}
     />
    </div>
    {#if draft.color}
     <Button variant="ghost" size="sm" onclick={() => commitColor('')}>Remove</Button>
    {/if}
   </div>
   {#if colorError}<p class="mt-1 text-sm text-danger" role="alert">{colorError}</p>{/if}
  </div>
 </section>

 <section class="eb-group" aria-labelledby="{uid}-fields">
  <div class="flex items-baseline justify-between gap-3">
   <h3 id="{uid}-fields" class="section-label">Fields</h3>
   {@render count(draft.fields.length, limits.fields)}
  </div>
  {#each draft.fields as field, i (field.key)}
   <div class="panel-2 p-3.5">
    <div class="flex items-center justify-between gap-2">
     <span class="font-display font-600 text-paper">Field {i + 1}</span>
     <div class="flex items-center gap-0.5">
      <button
       type="button"
       id="{uid}-up-{field.key}"
       class="btn-ghost h-8 w-8"
       aria-label="Move field {i + 1} up"
       disabled={i === 0}
       onclick={() => move(i, -1)}
      >
       <span class="i-tabler-arrow-up" aria-hidden="true"></span>
      </button>
      <button
       type="button"
       id="{uid}-down-{field.key}"
       class="btn-ghost h-8 w-8"
       aria-label="Move field {i + 1} down"
       disabled={i === draft.fields.length - 1}
       onclick={() => move(i, 1)}
      >
       <span class="i-tabler-arrow-down" aria-hidden="true"></span>
      </button>
      <button
       type="button"
       class="btn-ghost h-8 w-8"
       aria-label="Remove field {i + 1}"
       onclick={() => removeField(i)}
      >
       <span class="i-tabler-trash" aria-hidden="true"></span>
      </button>
     </div>
    </div>

    <div class="mt-2">
     <div class="flex items-baseline justify-between gap-3">
      <label for="{uid}-name-{field.key}" class="font-500 text-paper">Name</label>
      {@render count(field.name.length, limits.fieldName)}
     </div>
     <input
      id="{uid}-name-{field.key}"
      class="input-base mt-1.5"
      data-ph
      autocomplete="off"
      bind:value={field.name}
     />
     {@render notes(field.name, false)}
    </div>
    <div class="mt-3">
     <div class="flex items-baseline justify-between gap-3">
      <label for="{uid}-value-{field.key}" class="font-500 text-paper">Value</label>
      {@render count(field.value.length, limits.fieldValue)}
     </div>
     <textarea
      id="{uid}-value-{field.key}"
      class="input-base mt-1.5 min-h-20"
      data-ph
      bind:value={field.value}
     ></textarea>
     {@render notes(field.value, false)}
    </div>
    <div class="mt-3">
     <Switch
      name="{uid}-inline-{field.key}"
      title="Inline"
      description="Sits beside the neighbouring inline fields."
      size="sm"
      bind:checked={field.inline}
     />
    </div>
   </div>
  {/each}
  <div id="{uid}-add">
   <Button
    variant="secondary"
    size="sm"
    disabled={draft.fields.length >= limits.fields}
    onclick={() => draft.fields.push(newField())}
   >
    Add field
   </Button>
  </div>
 </section>

 <section class="eb-group" aria-labelledby="{uid}-images">
  <h3 id="{uid}-images" class="section-label">Images</h3>
  {@render text('thumbnail', 'Thumbnail', 'image')}
  {@render text('image', 'Image', 'image')}
 </section>

 <section class="eb-group" aria-labelledby="{uid}-footer">
  <h3 id="{uid}-footer" class="section-label">Footer</h3>
  {@render text('footerText', 'Text', 'line', limits.footerText)}
  {@render text('footerIcon', 'Footer icon', 'image')}
  <div>
   <label for="{uid}-time" class="font-500 text-paper">Timestamp</label>
   <div class="mt-1.5 flex flex-wrap items-center gap-2">
    <div class="w-60 max-w-full">
     <input
      id="{uid}-time"
      type="datetime-local"
      class="input-base"
      value={toLocalInput(draft.timestamp)}
      onchange={(e) => (draft.timestamp = fromLocalInput(e.currentTarget.value))}
     />
    </div>
    <Button
     variant="secondary"
     size="sm"
     onclick={() => (draft.timestamp = new Date().toISOString())}>Now</Button
    >
    {#if draft.timestamp}
     <Button variant="ghost" size="sm" onclick={() => (draft.timestamp = '')}>Remove</Button>
    {/if}
   </div>
   <p class="mt-1 text-sm text-paper-dim">
    A fixed date and time. Discord shows it in each member's own time zone.
   </p>
  </div>
 </section>
</div>

<style>
 .eb-form {
  container-type: inline-size;
  display: grid;
  gap: 2rem;
 }
 .eb-group,
 .eb-pair {
  display: grid;
  gap: 0.875rem;
 }
 /* The main pane is narrow beside the sidebar and the chat, so pairs follow its width. */
 @container (min-width: 34rem) {
  .eb-pair {
   grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  }
 }
 .eb-swatch {
  width: 2.5rem;
  height: 2.5rem;
  padding: 0.2rem;
  border-radius: 0.35rem 0.8rem 0.35rem 0.8rem;
  cursor: pointer;
  transition:
   background-color 200ms var(--ease-organic),
   border-color 200ms var(--ease-organic);
 }
 @media (hover: hover) {
  .eb-swatch:hover {
   background-color: var(--plate-3);
   border-color: var(--paper-faint);
  }
 }
</style>
