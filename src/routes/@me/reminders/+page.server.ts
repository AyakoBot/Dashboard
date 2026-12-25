import { PUBLIC_FORWARD } from '$env/static/public';
import { requireSession } from '$lib/server/session';
import makeRequest from '$lib/scripts/util/makeRequest';
import type { ReminderItem } from '$lib/scripts/v3.js';
import { fail, type Actions } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async (event) => {
 const reminders = await makeRequest({ method: 'GET', path: '/@me/reminders' }, {}, event.fetch);
 if (!reminders) await requireSession(event);

 return { reminders };
};

export const actions = {
 reminder: async (event) => {
  const formData = await event.request.formData();
  // The browser computes endTime in the user's own timezone; this server's clock zone is irrelevant.
  const endTime = Number(formData.get('endTime'));
  const reason = String(formData.get('reason') ?? '');
  if (!Number.isFinite(endTime)) return fail(400, { message: 'Pick a date and time.' });

  const res = await event
   .fetch(PUBLIC_FORWARD, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ method: 'POST', path: '/@me/reminders', body: { reason, endTime } })
   })
   .catch(() => null);

  if (!res) return fail(502, { message: 'The reminder could not be created. Try again later.' });
  const body = (await res.json().catch(() => null)) as (ReminderItem & { message?: string }) | null;
  if (!res.ok || !body) {
   return fail(res.status, { message: body?.message || 'The reminder could not be created.' });
  }
  return { reminder: body as ReminderItem };
 }
} satisfies Actions;
