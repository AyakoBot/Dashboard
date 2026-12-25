import { PUBLIC_FORWARD } from '$env/static/public';
import { requireSession } from '$lib/server/session';
import type { RPState } from '$lib/scripts/v3.js';
import { error } from '@sveltejs/kit';
import type { PageServerLoad } from './$types.js';

export const load: PageServerLoad = async (event) => {
 const res = await event
  .fetch(PUBLIC_FORWARD, {
   method: 'POST',
   headers: { 'Content-Type': 'application/json' },
   body: JSON.stringify({ method: 'GET', path: '/@me/rp' })
  })
  .catch(() => null);

 // An empty page would claim nothing is blocked; a failed load must say so instead.
 const state = res?.ok ? ((await res.json().catch(() => null)) as RPState | null) : null;
 if (!state) await requireSession(event);
 if (!Array.isArray(state?.blocks))
  error(502, 'Your RP command blocks could not be loaded. Try again later.');

 return { state };
};
