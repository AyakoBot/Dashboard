import { requireSession } from '$lib/server/session';
import makeRequest from '$lib/scripts/util/makeRequest';
import { error } from '@sveltejs/kit';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = async (event) => {
 const shortURLs = await makeRequest({ method: 'GET', path: '/@me/short-urls' }, {}, event.fetch);

 // An empty list would claim there are none; a failed load must say so instead.
 if (!shortURLs) await requireSession(event);
 if (!shortURLs) error(502, 'Your short URLs could not be loaded. Try again later.');
 return { shortURLs };
};
