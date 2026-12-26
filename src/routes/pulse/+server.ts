import { BrowserEvent } from '$lib/metrics/events.js';
import { record } from '$lib/server/metrics.js';
import { error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';

const maxEvents = 40;
const maxLength = 16_384;

const routes = new Set([
 'none',
 ...Object.keys(import.meta.glob('/src/routes/**/+page.svelte')).map(
  (file) => file.slice('/src/routes'.length, -'/+page.svelte'.length) || '/'
 )
]);

/** Page views, page speed and script errors from browsers that allow tracking. */
export const POST: RequestHandler = async ({ request, url }) => {
 if (request.headers.get('origin') !== url.origin) error(403, 'Wrong origin');
 if (Number(request.headers.get('content-length')) > maxLength) error(413, 'Too long');

 const text = await request.text();
 if (text.length > maxLength) error(413, 'Too long');
 const events = (() => {
  try {
   return JSON.parse(text) as unknown;
  } catch {
   return undefined;
  }
 })();
 if (!Array.isArray(events) || events.length > maxEvents) error(400, 'Invalid report');

 for (const event of events) {
  const { data } = BrowserEvent.safeParse(event);
  if (data && routes.has(data.route)) record(data);
 }
 return new Response(null, { status: 204 });
};
