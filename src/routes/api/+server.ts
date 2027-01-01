import { PUBLIC_API } from '$env/static/public';
import { describeCall, isChange, outcomeOf, type Method } from '$lib/metrics/events.js';
import { record, recordActive } from '$lib/server/metrics.js';
import { error, json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import z from 'zod';

const Body = z.object({
 method: z
  .literal('PATCH')
  .or(z.literal('DELETE'))
  .or(z.literal('POST'))
  .or(z.literal('PUT'))
  .or(z.literal('GET'))
  .optional(),
 path: z
  .string()
  .startsWith('/', { message: 'Invalid path format (1)' })
  .regex(/^\/(?:[a-zA-Z0-9\-_@]+(?:\/[a-zA-Z0-9\-_@]+)*)?(?:\?[a-zA-Z0-9=&\-_@.,]*)?$/, {
   message: 'Invalid path format (2)'
  }),
 // GETs from page loads send no body; zod 4 treats a bare z.unknown() key as required.
 body: z.unknown().optional()
});

const handler: RequestHandler = async (req) => {
 // Only JSON is accepted; a form or text body could be sent cross-site without a preflight.
 if (!/^application\/json\s*(;|$)/i.test(req.request.headers.get('content-type') ?? '')) {
  return error(415, 'Content-Type must be application/json');
 }

 let body: string | null = null;
 let jsonBody: unknown | null = null;

 body = await req.request.text().catch(() => null);
 if (!body) return error(400, 'Invalid request format');
 jsonBody = JSON.parse(body);
 if (!jsonBody) return error(400, 'Invalid request format');

 const validBody = Body.safeParse(jsonBody);
 if (!validBody.success) {
  return error(400, 'Invalid request parameters');
 }

 const { method, path } = validBody.data;

 if (!path.startsWith('/') || path.includes('..') || path.includes('\n') || path.includes('\r')) {
  return error(400, 'Invalid path format');
 }

 const token = req.cookies.get('discord-token');
 if (!token) return error(401, 'Authentication required');

 const url = `${PUBLIC_API}${path}`;
 const sentMethod = (method ?? req.request.method) as Method;
 const started = performance.now();

 const response = await fetch(url, {
  headers: {
   Authorization: `Bearer ${token}`,
   'Content-Type': 'application/json',
   // Without it the API answers a refusal as an HTML page, and its reason is lost. A Worker
   // sends no Accept header of its own, unlike the dev server.
   Accept: 'application/json'
  },
  body:
   validBody.data && (method ?? req.request.method) !== 'GET'
    ? JSON.stringify(validBody.data.body)
    : null,
  method: method ?? req.request.method,
  credentials: 'include',
  // Answer before Cloudflare gives up on this origin (100 s); a chat turn is capped at 90 s.
  signal: AbortSignal.timeout(95_000)
 }).catch((e) => {
  if (e instanceof DOMException && e.name === 'TimeoutError') return 'timeout' as const;
  console.error('Fetch error:', e);
  if (e instanceof Error && !e.message?.includes('403')) {
   console.error('API request error:', e);
  }
  return null;
 });

 const answered = response instanceof Response ? response : null;
 const call = describeCall(sentMethod, path);
 record({
  t: 'upstream',
  method: sentMethod,
  ...call,
  status: answered?.status ?? 0,
  outcome: answered ? outcomeOf(answered.status) : response === 'timeout' ? 'timeout' : 'network',
  ms: Math.round(performance.now() - started)
 });
 const userId = req.cookies.get('discord-id');
 if (answered?.ok && userId) await recordActive('user', userId);
 if (answered?.ok && isChange(sentMethod, call)) await recordActive('server', path.split('/')[2]);

 if (response === 'timeout') return error(504, 'No answer in time');
 if (!response) return error(500, 'Internal server error');

 if (!response.ok) {
  const responseText = await response.text();
  if (!responseText.includes('Required OAuth2 scope is missing')) {
   // A send body can hold a webhook URL and a secret write holds a bot token: credentials,
   // never logged. Nor is what a person keeps in a design of their own.
   const unlogged =
    path.endsWith('/send') || path.includes('/secrets/') || path.startsWith('/@me/designs/');
   console.log(responseText, unlogged ? '[body not logged]' : validBody.data.body);
  }
  // Pass the API's own reason through, so it reaches the UI. Where the API wrote a sentence for
  // the user (say), that one is shown.
  const refusal = (() => {
   try {
    return JSON.parse(responseText) as {
     message?: string;
     say?: string;
     fields?: unknown;
     setting?: unknown;
     path?: unknown;
    };
   } catch {
    return undefined;
   }
  })();
  const message =
   (typeof refusal?.say === 'string' ? refusal.say : refusal?.message) ?? response.statusText;
  // A refusal can name the fields it waits for, or the feature it needs (`setting`); the
  // settings page links to them. For a design it names the place of the refused component
  // (`path`), which the builder opens.
  const setting = typeof refusal?.setting === 'string' ? refusal.setting : undefined;
  const at = typeof refusal?.path === 'string' ? refusal.path : undefined;
  if (Array.isArray(refusal?.fields) || setting || at !== undefined)
   return json(
    { message, fields: refusal?.fields, setting, path: at },
    { status: response.status }
   );
  return error(response.status, message);
 }

 return new Response(response.body, {
  status: response.status,
  headers: {
   'Content-Type': response.headers.get('Content-Type') ?? 'application/json'
  }
 });
};

export const POST: RequestHandler = handler;
export const PUT: RequestHandler = handler;
export const PATCH: RequestHandler = handler;
export const DELETE: RequestHandler = handler;
export const GET: RequestHandler = handler;
