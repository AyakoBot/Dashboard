import { listPersonal } from '$lib/components/builder/personal/api';
import { requireSession } from '$lib/server/session';
import { error } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async (event) => {
 const list = await listPersonal('component-builder', event.fetch);
 if (!list.ok) await requireSession(event);
 if (!list.ok || !list.body)
  error(502, 'Your saved component messages could not be loaded. Try again later.');
 return list.body;
};
