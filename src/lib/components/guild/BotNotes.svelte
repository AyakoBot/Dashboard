<script lang="ts">
 /**
  * Under a feature's title: the add link of the feature's own Ayako bot, or of the main bot where
  * the feature needs that one. Shows nothing where neither is missing.
  */
 import type { GETGuildPlugins } from '$lib/scripts/index.js';
 import { pluginsOf } from '$lib/stores/livePlugins.svelte.js';
 import { addPageOf, getMainBotInvite } from '$lib/utils/discord.js';

 const {
  guild,
  plugins,
  setting
 }: {
  guild: { id: string; hasMainBot?: boolean };
  plugins: GETGuildPlugins | null;
  setting: string;
 } = $props();

 const list = $derived(pluginsOf(guild.id, plugins) ?? []);

 // The feature's own Ayako bot, where the bot offers an add link and does not know it to be on
 // this server. The link comes from the bot.
 const ownBot = $derived.by(() => {
  const plugin = list.find((p) => p.setting === setting);
  const bot = plugin?.bot as
   | { name?: string; present: boolean; invite?: string | null }
   | null
   | undefined;
  const url = addPageOf(bot?.invite);
  if (!plugin || !bot || bot.present || !url) return null;
  url.searchParams.set('guild_id', guild.id);
  url.searchParams.set('disable_guild_select', 'true');
  return { name: bot.name ?? `Ayako | ${plugin.name}`, href: url.href };
 });

 // A feature without its own bot, on a server where only plugin bots were found. The bot list can
 // lose entries, so the page never says that the feature does not run.
 const needsMain = $derived(
  guild.hasMainBot === false &&
   list.some(
    (p) => !p.bot && (p.setting === setting || p.extras.some((e) => e.setting === setting))
   )
 );
</script>

{#snippet add(href: string)}
 <a class="link-quiet" {href} target="_blank" rel="noopener noreferrer">Add it to this server</a>
{/snippet}

{#if ownBot}
 <p class="mt-3 text-sm text-paper-dim">
  {ownBot.name} is this feature's own bot.
  {@render add(ownBot.href)}
 </p>
{/if}
{#if needsMain}
 <p class="mt-3 text-sm text-paper-dim">
  The main Ayako bot was not found on this server. This feature needs it.
  {@render add(getMainBotInvite(guild.id))}
 </p>
{/if}
