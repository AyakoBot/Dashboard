import { redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';

/** The root is only the sign-in sheet. Signed-in visitors go straight to their area. */
export const load: PageServerLoad = async ({ cookies }) => {
 if (cookies.get('discord-token') && cookies.get('discord-id')) redirect(307, '/@me');
};
