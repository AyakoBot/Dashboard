/**
 * Every request of the embed builder, so the contract changes in one place
 * (docs/builders/embed-contract.md). All of them go through the /api proxy.
 *
 * Live: the list of saved embeds and its create, rename and delete, on the settings bridge.
 * Settled but not live yet: one design's JSON and the features that use it. A missing route
 * answers 404, which reads as "unavailable" here.
 *
 * Check: node --import ./src/lib/components/builder/shared/ts-resolve.mjs src/lib/components/builder/embed/api.check.ts
 */
import type { GETGuildPlugin, POSTGuildPluginRow } from '$lib/scripts/index.js';
import type { APIEmbed } from 'discord-api-types/v10';

const setting = 'embed-builder';
const rowsPath = (guildId: string) => `/guilds/${guildId}/plugins/${setting}`;
/** One design of a server, or with guildId null one of the person's own (../personal). */
const designPath = (guildId: string | null, rowId: string) =>
 `${guildId ? `/guilds/${guildId}` : '/@me'}/designs/${setting}/${rowId}`;

type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
type Fetch = typeof fetch;

/** status is null when nothing answered. An empty or non-JSON body reads as null. */
const ask = async (fetchFn: Fetch, method: Method, path: string, body?: unknown) => {
 const res = await fetchFn('/api', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ method, path, body })
 }).catch(() => null);
 const json: unknown = (await res?.json().catch(() => null)) ?? null;
 return { status: res?.status ?? null, ok: res?.ok ?? false, body: json };
};

/** No reply, or the bridge timed out: Service may still have written the change. */
const unsure = (status: number | null) => status === null || status === 504;

// A missing route answers with the bare status text, which tells the user nothing.
const messageOf = (body: unknown) => {
 const message = (body as { message?: unknown } | null)?.message;
 return typeof message === 'string' && message && message !== 'Not Found' ? message : null;
};

export const isObject = (v: unknown): v is Record<string, unknown> =>
 !!v && typeof v === 'object' && !Array.isArray(v);

// ---- the list of saved embeds (settings bridge, live)

/** body is null when a 2xx carried no usable body; the caller then loads the list again. */
export type BridgeResult<T> =
 | { ok: true; body: T | null }
 | { ok: false; status: number | null; unsure: boolean; message: string };

export const bridge = async <T>(
 fetchFn: Fetch,
 valid: (body: unknown) => boolean,
 method: Method,
 path: string,
 body?: unknown
): Promise<BridgeResult<T>> => {
 const res = await ask(fetchFn, method, path, body);
 if (res.ok) return { ok: true, body: valid(res.body) ? (res.body as T) : null };
 return {
  ok: false,
  status: res.status,
  unsure: unsure(res.status),
  message: messageOf(res.body) ?? 'Something went wrong. Try again.'
 };
};

const isSchema = (body: unknown) =>
 isObject(body) && Array.isArray(body.rows) && Array.isArray(body.groups);
const isCreated = (body: unknown) => isObject(body) && typeof body.rowId === 'string';

export const listEmbeds = (guildId: string, fetchFn: Fetch = fetch) =>
 bridge<GETGuildPlugin>(fetchFn, isSchema, 'GET', rowsPath(guildId));

export const createEmbed = (guildId: string, fetchFn: Fetch = fetch) =>
 bridge<POSTGuildPluginRow>(fetchFn, isCreated, 'POST', rowsPath(guildId));

/** Saves one field of the entry, such as its name. Answers with the fresh list. */
export const setEmbedField = (
 guildId: string,
 rowId: string,
 column: string,
 value: unknown,
 fetchFn: Fetch = fetch
) =>
 bridge<GETGuildPlugin>(fetchFn, isSchema, 'PATCH', `${rowsPath(guildId)}/${rowId}`, {
  column,
  value
 });

export const deleteEmbed = (guildId: string, rowId: string, fetchFn: Fetch = fetch) =>
 bridge<GETGuildPlugin>(fetchFn, isSchema, 'DELETE', `${rowsPath(guildId)}/${rowId}`);

// ---- one design (settled, not live yet)

/** json is null for an entry that has no design yet. */
export type Design = { id: string; name: string; json: APIEmbed | null };

export type LoadResult =
 | { state: 'ok'; design: Design }
 | { state: 'unavailable'; message: string | null };

export type SaveResult =
 /** design is null when the 2xx carried no body. */
 | { state: 'ok'; design: Design | null }
 /** The API answered and did not save: the bot's validation (422), the size limit (413), or another error. */
 | { state: 'refused'; message: string }
 /** No answer or 504: the design may or may not be stored. */
 | { state: 'unsure' }
 /** 404: the route is not live, or the entry is gone. */
 | { state: 'unavailable'; message: string | null };

const toDesign = (body: unknown): Design | null =>
 isObject(body) &&
 typeof body.id === 'string' &&
 typeof body.name === 'string' &&
 (body.json === null || isObject(body.json))
  ? { id: body.id, name: body.name, json: body.json as APIEmbed | null }
  : null;

export const loadDesign = async (
 guildId: string | null,
 rowId: string,
 fetchFn: Fetch = fetch
): Promise<LoadResult> => {
 const res = await ask(fetchFn, 'GET', designPath(guildId, rowId));
 const design = res.ok ? toDesign(res.body) : null;
 return design
  ? { state: 'ok', design }
  : { state: 'unavailable', message: res.ok ? null : messageOf(res.body) };
};

export const saveDesign = async (
 guildId: string | null,
 rowId: string,
 embed: APIEmbed,
 fetchFn: Fetch = fetch
): Promise<SaveResult> => {
 // A person's own embed is emptied with null; the API refuses an object without parts.
 const json = guildId || Object.keys(embed).length ? embed : null;
 const res = await ask(fetchFn, 'PUT', designPath(guildId, rowId), { json });
 if (res.ok) return { state: 'ok', design: toDesign(res.body) };
 if (unsure(res.status)) return { state: 'unsure' };
 if (res.status === 404) return { state: 'unavailable', message: messageOf(res.body) };
 const fallback =
  res.status === 413 ? 'This embed is larger than the API accepts.' : 'Could not save. Try again.';
 return { state: 'refused', message: messageOf(res.body) ?? fallback };
};

// ---- the features that use a design (settled, not live yet)

export type UsedBy = { setting: string; rowId: string; field: string };

const isUsedBy = (v: unknown) =>
 isObject(v) &&
 typeof v.setting === 'string' &&
 typeof v.rowId === 'string' &&
 typeof v.field === 'string';

/** null when the route does not answer. */
export const loadUsedBy = async (
 guildId: string,
 rowId: string,
 fetchFn: Fetch = fetch
): Promise<UsedBy[] | null> => {
 const res = await ask(fetchFn, 'GET', `${designPath(guildId, rowId)}/used-by`);
 return res.ok && Array.isArray(res.body) && res.body.every(isUsedBy)
  ? (res.body as UsedBy[])
  : null;
};
