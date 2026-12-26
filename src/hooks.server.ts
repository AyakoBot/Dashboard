import type { Method } from '$lib/metrics/events.js';
import { flush, record } from '$lib/server/metrics.js';
import type { Handle, HandleServerError } from '@sveltejs/kit';

const methods = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS'];

/** Page data always answers 200. Where loading failed or leads elsewhere, only the body says so. */
const dataStatus = async (response: Response) => {
 if (response.status !== 200) return response.status;
 const body = await response.text();
 if (body.startsWith('{"type":"redirect"')) return 307;
 const failure = body.indexOf('{"type":"error","error":');
 if (failure < 0) return 200;
 // An exception comes without a status.
 return Number(/"status":(\d{3})\}/.exec(body.slice(failure))?.[1] ?? 500);
};

export const handle: Handle = async ({ event, resolve }) => {
 // A page's own calls to /api during its load are part of that page's time.
 if (event.isSubRequest) return resolve(event);

 const started = performance.now();
 const response = await resolve(event);
 const ms = Math.round(performance.now() - started);

 const report = async () => {
  const route = event.route.id ?? 'none';
  const { method } = event.request;
  if (route !== '/pulse') {
   record({
    t: 'request',
    route,
    method: methods.includes(method) ? (method as Method) : 'other',
    kind: event.isDataRequest
     ? 'data'
     : route === '/api'
       ? 'endpoint'
       : method === 'POST'
         ? 'action'
         : 'page',
    status: event.isDataRequest ? await dataStatus(response.clone()) : response.status,
    ms
   });
  }
  await flush();
 };
 // The visitor gets the answer first; Cloudflare keeps the Worker alive for the report.
 const sent = report().catch((e) => console.error('[metrics]', e));
 event.platform?.ctx?.waitUntil(sent);

 return response;
};

export const handleError: HandleServerError = ({ error, event, status }) => {
 const line = `[${status}] ${event.request.method} ${event.url.pathname}`;
 // An unknown address, or a form sent to a page without one: the visitor's doing.
 if (status < 500) return console.error(line);
 record({ t: 'error', route: event.route.id ?? 'none' });
 console.error(line, error);
};
