import { error } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ cookies }) => {
 // Developers only, like its link in the personal navigation.
 if (!cookies.get('is-dev')) error(404, 'Not Found');
};
