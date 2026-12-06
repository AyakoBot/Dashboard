<script lang="ts">
 import type { RChannel, RRole, RUser } from '@ayako/utility';

 type Option = string | RRole | RChannel | RUser;

 const {
  single,
  optionClick,
  opt
 }: { single: boolean; optionClick: (opt: Option) => void; opt: Option } = $props();

 const isRole = (option: Option): option is RRole => {
  return typeof option !== 'string' && 'color' in option;
 };

 const isChannel = (option: Option): option is RChannel => {
  return typeof option !== 'string' && 'type' in option;
 };

 const isUser = (option: Option): option is RUser => {
  return typeof option !== 'string' && 'username' in option;
 };

 const intToRgba = (num: number, alpha: number = 0.7): string => {
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
 };

 /* ponytail: solid role colors only — Folio bans the old animated tri-color gradients */
 const getRoleBackground = (role: RRole): string => {
  if (role.colors) return intToRgba(role.colors.primary_color, 0.5);
  if (role.color) return intToRgba(role.color, 0.5);
  return 'rgba(88, 101, 242, 0.5)';
 };

 const getChannelIcon = (channel: RChannel): string => {
  if (channel.type === 2 || channel.type === 13) return 'i-tabler-volume';
  if (channel.type === 4) return 'i-tabler-folder';
  if (channel.type === 15) return 'i-tabler-messages';
  return 'i-tabler-hash';
 };

 let hasErrored = false;
 let replaceImage: null | string = $state(null);

 const handleError = () => {
  if (hasErrored) return;
  hasErrored = true;
  replaceImage = '/images/member.webp';
 };

 const getDisplayString = (str: string): string => {
  if (str.includes('|||')) {
   return str.split('|||')[1];
  }
  return str;
 };
</script>

{#if single}
 <div
  class="relative w-full"
  onclick={() => optionClick(opt)}
  onkeydown={(e) => (e.key === 'Enter' ? optionClick(opt) : undefined)}
  role="button"
  tabindex="0"
  aria-label="Toggle Select"
 >
  {#if typeof opt === 'string'}
   <span class="text-paper">{getDisplayString(opt)}</span>
  {:else if isRole(opt)}
   <span class="text-paper">{opt.name}</span>
  {:else if isChannel(opt)}
   <span class="text-paper">{opt.name}</span>
  {:else if isUser(opt)}
   <span class="text-paper">{opt.global_name || opt.username}</span>
  {/if}
 </div>
{:else if typeof opt === 'string'}
 <div
  class="focus-ring flex flex-row items-center gap-1.5 rounded-sm bg-plate-3 border border-line px-1.5 py-0.5 text-xs text-paper cursor-pointer transition-colors duration-120 hover:bg-plate-4"
  onclick={() => optionClick(opt)}
  onkeydown={(e) => (e.key === 'Enter' ? optionClick(opt) : undefined)}
  role="button"
  tabindex="0"
  aria-label="Remove {getDisplayString(opt)}"
 >
  <span class="truncate max-w-[200px]">{getDisplayString(opt)}</span>
  <span class="i-tabler-x block pointer-events-none select-none" aria-hidden="true"></span>
 </div>
{:else if isRole(opt)}
 <div
  class="focus-ring flex flex-row items-center gap-1.5 rounded-sm border border-line px-1.5 py-0.5 text-xs text-paper cursor-pointer"
  style:background={getRoleBackground(opt)}
  onclick={() => optionClick(opt)}
  onkeydown={(e) => (e.key === 'Enter' ? optionClick(opt) : undefined)}
  role="button"
  tabindex="0"
  aria-label="Remove {opt.name}"
 >
  {#if opt.icon_url}
   <img src={opt.icon_url} alt="" class="w-4 h-4 rounded-full" onerror={handleError} />
  {:else if opt.unicode_emoji}
   <span>{opt.unicode_emoji}</span>
  {/if}
  <span class="truncate max-w-[200px]">{opt.name}</span>
  <span class="i-tabler-x block pointer-events-none select-none" aria-hidden="true"></span>
 </div>
{:else if isChannel(opt)}
 <div
  class="focus-ring flex flex-row items-center gap-1.5 rounded-sm bg-plate-3 border border-line px-1.5 py-0.5 text-xs text-paper cursor-pointer transition-colors duration-120 hover:bg-plate-4"
  onclick={() => optionClick(opt)}
  onkeydown={(e) => (e.key === 'Enter' ? optionClick(opt) : undefined)}
  role="button"
  tabindex="0"
  aria-label="Remove {opt.name}"
 >
  <span class="{getChannelIcon(opt)} text-paper-dim" aria-hidden="true"></span>
  <span class="truncate max-w-[200px]">{opt.name}</span>
  <span class="i-tabler-x block pointer-events-none select-none" aria-hidden="true"></span>
 </div>
{:else if isUser(opt)}
 <div
  class="focus-ring flex flex-row items-center gap-1.5 rounded-sm bg-plate-3 border border-line px-1.5 py-0.5 text-xs text-paper cursor-pointer transition-colors duration-120 hover:bg-plate-4"
  onclick={() => optionClick(opt)}
  onkeydown={(e) => (e.key === 'Enter' ? optionClick(opt) : undefined)}
  role="button"
  tabindex="0"
  aria-label="Remove {opt.global_name || opt.username}"
 >
  <img
   src={replaceImage || opt.avatar_url || '/images/member.webp'}
   alt=""
   class="w-4 h-4 rounded-full"
   onerror={handleError}
  />
  <span class="truncate max-w-[200px]">{opt.global_name || opt.username}</span>
  <span class="i-tabler-x block pointer-events-none select-none" aria-hidden="true"></span>
 </div>
{/if}
