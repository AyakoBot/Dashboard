import { requireSession } from '$lib/server/session';
import makeRequest from '$lib/scripts/util/makeRequest';
import { error } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async (event) => {
 const items = await makeRequest({ method: 'GET', path: '/@me/balances' }, {}, event.fetch);
 if (!items) await requireSession(event);
 if (!items) error(502, 'Your balances could not be loaded. Try again later.');
 return { items };
};
