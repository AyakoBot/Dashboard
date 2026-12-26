import z from 'zod';

/**
 * What the Dashboard reports to the API, which turns it into the ayako_dashboard_* metrics
 * (docs/metrics.md). No event may hold a server, user or row id, an address, an error text or a
 * credential.
 */
const method = z.enum(['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS', 'other']);
export type Method = z.infer<typeof method>;

/** SvelteKit's id of the page, such as /guilds/[guildId]/[setting]. */
const route = z.string().max(80);
/** Whether the page has its one-column layout. */
const device = z.enum(['phone', 'desktop']);
/** The name of a feature, button or data view. Ids start with a digit. */
const featureName = /^[a-z][a-z\d-]{0,39}$/;

/** Reported by a visitor's browser, so anyone can make these up. */
export const BrowserEvent = z.discriminatedUnion('t', [
 z.strictObject({
  t: z.literal('view'),
  route,
  device,
  feature: z.string().regex(featureName).optional()
 }),
 z.strictObject({
  t: z.literal('vital'),
  name: z.enum(['LCP', 'INP', 'FCP', 'TTFB', 'CLS']),
  route,
  device,
  /** Milliseconds, except for CLS, which is a score without a unit. */
  value: z.number().min(0).max(60_000)
 }),
 z.strictObject({ t: z.literal('jserror'), route, kind: z.enum(['error', 'rejection']) })
]);
export type BrowserEvent = z.infer<typeof BrowserEvent>;

export type FeatureOp =
 | 'open'
 | 'save'
 | 'create'
 | 'delete'
 | 'action'
 | 'data'
 | 'secret'
 | 'send';
export type SignInResult =
 | 'ok'
 | 'grant'
 | 'no_code'
 | 'state_mismatch'
 | 'refused'
 | 'limited'
 | 'busy'
 | 'failed';

export type MetricEvent =
 | BrowserEvent
 | {
    t: 'request';
    route: string;
    method: Method;
    kind: 'page' | 'data' | 'action' | 'endpoint';
    status: number;
    ms: number;
   }
 | {
    t: 'upstream';
    method: Method;
    path: string;
    status: number;
    outcome: 'ok' | 'refused' | 'failed' | 'timeout' | 'network';
    ms: number;
    feature?: string;
    op?: FeatureOp;
   }
 | { t: 'signin'; step: 'start' | 'return'; result: SignInResult }
 | { t: 'session'; event: 'ended' | 'signout' }
 | { t: 'error'; route: string }
 | { t: 'active'; of: 'user' | 'server'; who: string };

/** The fixed parts of the API's paths. Anything else is an id or a name and is left out. */
const words = new Set(
 `@me access actions afk appeal-questions appeals apps artworks assistant auth balances bindings bot
 bots channels contributers decoration designs emojis errors features find-many generate guilds lb
 linked-roles logout member-search placeholders plugin-actions plugin-data plugins punishments
 reminders reviews roles rp rp-commands rp-stats run check search secrets send settings short-urls
 sign-ins stats used-by users uses`.split(/\s+/)
);
/** The part after one of these is a name, even where it reads like a fixed part. */
const named = new Set(['plugins', 'designs', 'plugin-actions', 'plugin-data']);

const pluginOps: Record<string, FeatureOp> = {
 GET: 'open',
 POST: 'create',
 PATCH: 'save',
 PUT: 'save',
 DELETE: 'delete'
};

/** An API call without its ids, and what it does to which feature. */
export const describeCall = (
 method: string,
 path: string
): { path: string; feature?: string; op?: FeatureOp } => {
 // The longest real path has 7 parts.
 const parts = path.split('?')[0].split('/').slice(1, 9);
 const template = parts.map((p, i) => (words.has(p) && !named.has(parts[i - 1]) ? p : ':id'));
 const call = { path: `/v1/${template.join('/')}` };

 const [root, , area, feature, row, sub] = parts;
 if (root !== 'guilds' || !featureName.test(feature ?? '')) return call;
 const op = (() => {
  if (area === 'plugins') return sub === 'secrets' ? 'secret' : pluginOps[method];
  if (area === 'designs') {
   if (row === 'send') return 'send';
   return sub ? undefined : pluginOps[method];
  }
  if (area === 'plugin-actions') return row === 'run' ? 'action' : undefined;
  if (area === 'plugin-data') return 'data';
 })();
 return op ? { ...call, feature, op } : call;
};

/** Whether a call changes something on its server or talks to the setup chat. */
export const isChange = (method: string, call: { path: string; op?: FeatureOp }) =>
 call.op
  ? !['open', 'data'].includes(call.op)
  : method === 'POST' && call.path.startsWith('/v1/guilds/:id/assistant');

export const outcomeOf = (status: number) =>
 status >= 500 ? 'failed' : status >= 400 ? 'refused' : 'ok';
