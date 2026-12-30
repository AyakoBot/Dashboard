/**
 * The list of a person's own saved designs: GET and POST /@me/designs/{kind}, PATCH (the name) and
 * DELETE /@me/designs/{kind}/{id}. Reading and saving one design's JSON is `loadDesign` and
 * `saveDesign` of ../embed/api.ts and ../components/api.ts, called with guildId null.
 *
 * The API allows a number of designs per person and holds a name to one design per kind. Both
 * refusals come with a sentence for the user.
 *
 * Check: node --import ./src/lib/components/builder/shared/ts-resolve.mjs src/lib/components/builder/personal/api.check.ts
 */
import { bridge, isObject } from '../embed/api.js';

export type Kind = 'embed-builder' | 'component-builder';
/** An entry of the list. Its JSON is loaded by the editor. */
export type PersonalDesign = { id: string; name: string };
/** `install` adds the bot that sends these designs to a person's own account; null when unknown. */
export type PersonalList = { designs: PersonalDesign[]; install: string | null };

const pathOf = (kind: Kind, id?: string) => `/@me/designs/${kind}${id ? `/${id}` : ''}`;

const isDesign = (v: unknown) =>
 isObject(v) && typeof v.id === 'string' && typeof v.name === 'string';
const isList = (v: unknown) => isObject(v) && Array.isArray(v.designs) && v.designs.every(isDesign);

export const listPersonal = (kind: Kind, fetchFn: typeof fetch = fetch) =>
 bridge<PersonalList>(fetchFn, isList, 'GET', pathOf(kind));

export const createPersonal = (kind: Kind, name: string, fetchFn: typeof fetch = fetch) =>
 bridge<PersonalDesign>(fetchFn, isDesign, 'POST', pathOf(kind), { name });

export const renamePersonal = (
 kind: Kind,
 id: string,
 name: string,
 fetchFn: typeof fetch = fetch
) => bridge<PersonalDesign>(fetchFn, isDesign, 'PATCH', pathOf(kind, id), { name });

export const deletePersonal = (kind: Kind, id: string, fetchFn: typeof fetch = fetch) =>
 bridge<PersonalDesign>(fetchFn, isDesign, 'DELETE', pathOf(kind, id));

/** By name, so a design keeps its place in the list while it is worked on. */
export const byName = (designs: PersonalDesign[]) =>
 designs.toSorted((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));

/** The first "<base> <number>" that no design in the list is called. */
export const freeName = (designs: PersonalDesign[], base: string) => {
 const taken = new Set(designs.map((design) => design.name));
 let n = 1;
 while (taken.has(`${base} ${n}`)) n += 1;
 return `${base} ${n}`;
};
