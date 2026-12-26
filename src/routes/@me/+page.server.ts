import { PUBLIC_HOSTNAME, PUBLIC_ID } from '$env/static/public';
import { record } from '$lib/server/metrics.js';
import { requireSession } from '$lib/server/session';
import { redirect, type Actions } from '@sveltejs/kit';
import type { PageServerLoad } from './$types.js';

const baseLoginURL = `https://discord.com/oauth2/authorize?client_id=${PUBLIC_ID}&response_type=code&redirect_uri=${PUBLIC_HOSTNAME}%2Flogin&scope=`;
const mandatoryScopes = ['identify', 'guilds'];

export const load: PageServerLoad = async (event) => {
 await requireSession(event);
 const parentData = await event.parent();

 return {
  user: parentData.user,
  reminders: [],
  shortUrls: [],
  rpCommands: []
 };
};

export const actions = {
 login: async (event) => {
  const formData = await event.request.formData();
  const formJSON: { [key: string]: boolean } = {};
  formData.forEach((val, k) => (formJSON[k] = val.toString() === 'on'));

  const acceptedScopes = Object.entries(formJSON)
   .filter(([k, v]) => !!v)
   .map(([k]) => k);

  // /login accepts Discord's return only in the browser that started the sign-in. Lax, because
  // that return is a navigation from discord.com.
  const state = crypto.randomUUID();
  event.cookies.set('login-state', state, {
   path: '/login',
   maxAge: 600,
   sameSite: 'lax',
   httpOnly: true,
   secure: PUBLIC_HOSTNAME.includes('https')
  });

  record({ t: 'signin', step: 'start', result: 'ok' });
  throw redirect(
   307,
   `${baseLoginURL}${[...mandatoryScopes, ...acceptedScopes].join('+')}&state=${state}`
  );
 }
} satisfies Actions;
