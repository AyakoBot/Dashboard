import { version } from '$app/environment';
import { env } from '$env/dynamic/private';
import { PUBLIC_API } from '$env/static/public';
import type { MetricEvent } from '$lib/metrics/events.js';

// A Worker instance lives too briefly to be scraped, so it hands its events to the API, which
// counts them for Prometheus. Requests that run at the same time share this list, and the first to
// finish sends what is in it.
const queue: MetricEvent[] = [];

export const record = (event: MetricEvent) => {
 if (env.SITE_KEY && queue.length < 1000) queue.push(event);
};

/** Sends what was recorded. It never fails, so a page never depends on it. */
export const flush = async () => {
 if (!env.SITE_KEY || !queue.length) return;
 const events = queue.splice(0, 200);
 const res = await fetch(new URL('/metrics', PUBLIC_API), {
  method: 'POST',
  headers: {
   'Content-Type': 'application/json',
   Accept: 'application/json',
   'X-Dashboard-Key': env.SITE_KEY
  },
  body: JSON.stringify({ v: 1, build: version, events }),
  signal: AbortSignal.timeout(5000)
 }).catch(() => null);
 // An API without the route answers 404 or 405.
 if (res && !res.ok && ![404, 405].includes(res.status)) {
  console.error('[metrics] the API refused a report:', res.status);
 }
 await res?.body?.cancel().catch(() => null);
};

/** Counts a user or a server once per hour and day. The hash changes every day and names nobody. */
export const recordActive = async (of: 'user' | 'server', id: string) => {
 if (!env.SITE_KEY) return;
 const day = new Date().toISOString().slice(0, 10);
 const hash = await crypto.subtle.digest(
  'SHA-256',
  new TextEncoder().encode(`${env.SITE_KEY}|${day}|${id}`)
 );
 const who = [...new Uint8Array(hash, 0, 8)].map((b) => b.toString(16).padStart(2, '0')).join('');
 if (!queue.some((e) => e.t === 'active' && e.who === who)) record({ t: 'active', of, who });
};
