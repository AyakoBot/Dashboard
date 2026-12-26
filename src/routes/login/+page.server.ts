import { env } from '$env/dynamic/private';
import { PUBLIC_API, PUBLIC_HOSTNAME } from '$env/static/public';
import type { Returned as GETLogin } from '@ayako/server/src/routes/login/+server.ts';
import { redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';

/**
 * Why the API took no code, for the sign-in page. Its two limits come with the seconds to wait:
 * 429 after too many refused codes from one address, 503 while too many sign-ins are waiting.
 */
const failure = (res: Response | null) => {
 const wait = Number(res?.headers.get('retry-after'));
 return res && [429, 503].includes(res.status) && wait
  ? `failed=${res.status}&wait=${wait}`
  : 'failed=true';
};

export const load: PageServerLoad = async (event) => {
 await event.parent();

 const code = event.url.searchParams.get('code');
 if (!code) redirect(307, '/');

 // A server id marks a guild's custom client (the RP command grant); its answer sets no cookies.
 // Any other return must carry the state this browser was given when it started the sign-in, or
 // a stranger's link could sign a visitor in to the stranger's account.
 const returned = event.url.searchParams.get('state');
 const state = returned && /^\d{17,20}$/.test(returned) ? returned : null;
 if (!state) {
  const started = event.cookies.get('login-state');
  event.cookies.delete('login-state', {
   path: '/login',
   secure: PUBLIC_HOSTNAME.includes('https')
  });
  if (!started || returned !== started) redirect(307, '/?failed=true');
 }

 const res = await event
  .fetch(
   `${PUBLIC_API.split(/\//g)
    .filter((p) => !!p.length)
    .slice(0, 2)
    .join('//')}/login${state ? `?state=${state}&` : '?'}redirect_uri=${PUBLIC_HOSTNAME}/login`,
   {
    headers: {
     Authorization: `Bearer ${code}`,
     // The API counts refused codes per visitor. It believes the address only next to the key, and
     // without a key in the environment it treats every sign-in as coming from one address.
     ...(env.SITE_KEY && {
      'X-Dashboard-Key': env.SITE_KEY,
      'X-Client-Address': event.getClientAddress()
     })
    }
   }
  )
  .catch(() => null);

 // Back to the sign-in page, which says why it did not work; /login itself only handles Discord's return.
 if (!res?.ok) throw redirect(307, `/?${failure(res)}`);
 // The API keeps a custom client's token, but it is no dashboard session, so it never replaces
 // the cookies.
 if (state) throw redirect(307, '/');

 const json = (await res.json()) as GETLogin;

 const basicCookieOptions: Parameters<typeof event.cookies.set>[2] = {
  expires: new Date(Date.now() + json.expires * 1000),
  path: '/',
  maxAge: json.expires,
  sameSite: 'strict',
  httpOnly: true,
  secure: PUBLIC_HOSTNAME.includes('https')
 };

 event.cookies.set('discord-id', json.id, basicCookieOptions);
 event.cookies.set('discord-username', json.username, basicCookieOptions);
 event.cookies.set('discord-avatar', json.avatar, basicCookieOptions);
 event.cookies.set('discord-token', json.access_token, basicCookieOptions);

 throw redirect(307, '/?reload=true');
};
