import { PUBLIC_FORWARD } from '$env/static/public';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = async (event) => {
 if (!event.cookies.get('discord-token')) return { shortUrlAccess: false };

 const res = await event
  .fetch(PUBLIC_FORWARD, {
   method: 'POST',
   headers: { 'Content-Type': 'application/json' },
   body: JSON.stringify({ method: 'GET', path: '/@me/short-urls/access' })
  })
  .catch(() => null);
 const access = res?.ok ? ((await res.json().catch(() => null)) as { allowed?: boolean } | null) : null;

 // Only a clear yes shows the short links entry; a failed request hides it.
 return { shortUrlAccess: access?.allowed === true };
};
