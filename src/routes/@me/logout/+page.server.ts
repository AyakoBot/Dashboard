import { record } from '$lib/server/metrics.js';
import { clearSession } from '$lib/server/session';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async (event) => {
 if (event.cookies.get('discord-token')) record({ t: 'session', event: 'signout' });
 clearSession(event.cookies);
};
