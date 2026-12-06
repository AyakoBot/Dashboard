<script lang="ts">
 /**
  * A message design as members will see it, drawn in Discord's own colours: a photograph of
  * Discord taped into the journal. The only place Discord's palette appears. Buttons inside
  * a preview are disabled and say what they would run.
  */
 import Tape from '$lib/components/design/Tape.svelte';
 import type { ChatItem } from './types.js';

 type Preview = Extract<ChatItem, { kind: 'preview' }>;
 const { item }: { item: Preview } = $props();
</script>

<figure class="photo">
 <Tape class="-top-2.5 left-1/2 -ml-9" angle={-3} />
 <div class="dc">
  <div class="dc-av" aria-hidden="true"></div>
  <div class="min-w-0 flex-1">
   <b class="font-500">{item.bot}</b><span class="dc-app">APP</span>
   <div class="dc-box">
    {#if item.title}<b class="dc-title">{item.title}</b>{/if}
    <p>{item.body}</p>
    {#if item.button}
     <button type="button" class="dc-btn" disabled title="Disabled in previews"
      >{item.button}</button
     >
    {/if}
   </div>
  </div>
 </div>
 <figcaption class="flex flex-wrap justify-between gap-x-3 gap-y-0.5 px-1 pt-1.5">
  <span class="label-sheet">Fig. · as seen in {item.channel}</span>
  <span class="label-sheet">{item.posted ? 'Posted' : 'Not posted'}</span>
 </figcaption>
</figure>

<style>
 .photo {
  position: relative;
  align-self: center;
  width: 95%;
  margin: 6px 0;
  padding: 7px 7px 5px;
  background: #fbf7ec;
  border-radius: 2px;
  transform: rotate(-0.8deg);
  box-shadow:
   0 2px 4px rgba(44, 38, 24, 0.1),
   0 14px 30px rgba(44, 38, 24, 0.18);
 }
 /* Discord's own surface. These values exist only inside the preview frame. */
 .dc {
  --discord-bg: #313338;
  --discord-box: #2b2d31;
  --discord-line: #3f4147;
  --discord-text: #dbdee1;
  --discord-muted: #949ba4;
  --discord-blurple: #5865f2;
  display: flex;
  gap: 12px;
  padding: 14px;
  background: var(--discord-bg);
  color: var(--discord-text);
  color-scheme: dark;
  font: 400 15px/1.375 'gg sans', 'Noto Sans', 'Helvetica Neue', Helvetica, Arial, sans-serif;
 }
 .dc-av {
  flex: none;
  width: 38px;
  height: 38px;
  border-radius: 50%;
  background: var(--discord-box);
  border: 1px solid var(--discord-line);
 }
 .dc-app {
  background: var(--discord-blurple);
  font-size: 10px;
  font-weight: 600;
  border-radius: 4px;
  padding: 1px 5px;
  margin: 0 6px;
  vertical-align: 1px;
 }
 .dc-box {
  margin-top: 6px;
  padding: 12px 14px;
  background: var(--discord-box);
  border: 1px solid var(--discord-line);
  border-radius: 8px;
 }
 .dc-box p {
  margin: 0;
 }
 .dc-title {
  display: block;
  font-size: 17px;
  margin-bottom: 4px;
 }
 .dc-btn {
  margin-top: 10px;
  min-height: 32px;
  padding: 0 14px;
  border: 0;
  border-radius: 8px;
  background: var(--discord-blurple);
  color: var(--discord-text);
  font: inherit;
  font-size: 14px;
  font-weight: 500;
  opacity: 0.6;
  cursor: not-allowed;
 }
</style>
