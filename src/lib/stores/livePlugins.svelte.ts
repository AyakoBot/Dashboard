/**
 * The open server's feature list as read again after a save on a settings page. The list the
 * server layout loaded applies until then, and again once that layout loads anew.
 */
const live = $state<{ guildId: string | null; plugins: unknown[] | null }>({ guildId: null, plugins: null });

/** The fresher of the two lists for this server. */
export const pluginsOf = <T,>(guildId: string, loaded: T): T =>
 live.guildId === guildId && live.plugins ? (live.plugins as T) : loaded;

/** Forgets the re-read list, for when the layout has loaded its own again. */
export const dropLivePlugins = () => {
 live.plugins = null;
};

/** Reads the list again. A failed read keeps what is shown. */
export const refreshPlugins = async (guildId: string) => {
 const res = await fetch('/api', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ method: 'GET', path: `/guilds/${guildId}/plugins` })
 }).catch(() => null);
 const body: unknown = res?.ok ? await res.json().catch(() => null) : null;
 if (!Array.isArray(body)) return;
 live.guildId = guildId;
 live.plugins = body;
};
