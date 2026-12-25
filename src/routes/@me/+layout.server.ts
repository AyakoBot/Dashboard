import { PUBLIC_FORWARD } from '$env/static/public';
import { requireSession } from '$lib/server/session';
import { redirect } from '@sveltejs/kit';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = async (event) => {
 if (!event.cookies.get('discord-token')) redirect(303, '/');

 const asked = event
  .fetch(PUBLIC_FORWARD, {
   method: 'POST',
   headers: { 'Content-Type': 'application/json' },
   body: JSON.stringify({ method: 'GET', path: '/@me/short-urls/access' })
  })
  .catch(() => null);
 await requireSession(event);
 const res = await asked;
 const access = res?.ok
  ? ((await res.json().catch(() => null)) as { allowed?: boolean } | null)
  : null;

 // Only a clear yes shows the short links entry; a failed request hides it.
 return { shortUrlAccess: access?.allowed === true };
};
