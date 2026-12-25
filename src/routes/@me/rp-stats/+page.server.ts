import { requireSession } from '$lib/server/session';
import makeRequest from '$lib/scripts/util/makeRequest';
import { error } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async (event) => {
 const stats = await makeRequest({ method: 'GET', path: '/@me/rp/stats' }, {}, event.fetch);
 if (!stats) await requireSession(event);
 if (!stats) error(502, 'Your RP stats could not be loaded. Try again later.');
 return { stats };
};
