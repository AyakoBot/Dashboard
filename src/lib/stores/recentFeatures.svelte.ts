/**
 * The features a user last viewed and last edited, per server, newest first. Kept in this
 * browser's localStorage; nothing is sent to the API.
 */
const KEY = 'ayako-recent-features';
// More than the sidebar shows, so a feature that no longer exists does not shorten its list.
const KEEP = 6;

type Lists = { viewed: string[]; edited: string[] };

const strings = (v: unknown) => (Array.isArray(v) ? v.filter((s) => typeof s === 'string') : []);

const read = (): Record<string, Lists> => {
 try {
  const stored: unknown = JSON.parse(localStorage.getItem(KEY) ?? '{}');
  if (!stored || typeof stored !== 'object' || Array.isArray(stored)) return {};
  return Object.fromEntries(
   Object.entries(stored).map(([guildId, lists]) => [
    guildId,
    { viewed: strings(lists?.viewed), edited: strings(lists?.edited) }
   ])
  );
 } catch {
  return {};
 }
};

export const recents = $state<{ byGuild: Record<string, Lists> }>({ byGuild: {} });

let loaded = false;
/** Reads the stored lists once. Browser only: call it from an effect or an event handler. */
export const loadRecents = () => {
 if (loaded) return;
 loaded = true;
 recents.byGuild = read();
};

const note = (list: keyof Lists, guildId: string, setting: string) => {
 loadRecents();
 const lists = recents.byGuild[guildId] ?? { viewed: [], edited: [] };
 recents.byGuild[guildId] = {
  ...lists,
  [list]: [setting, ...lists[list].filter((s) => s !== setting)].slice(0, KEEP)
 };
 try {
  localStorage.setItem(KEY, JSON.stringify(recents.byGuild));
 } catch {
  // Storage is full or blocked: the lists still work until the tab closes.
 }
};

export const noteViewed = (guildId: string, setting: string) => note('viewed', guildId, setting);
export const noteEdited = (guildId: string, setting: string) => note('edited', guildId, setting);
