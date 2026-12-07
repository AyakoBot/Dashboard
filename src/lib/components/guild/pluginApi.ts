/**
 * Calls for a settings row's actions and views, through the Dashboard's own /api proxy. A refusal
 * carries the sentence the API wrote for the user where it has one.
 */
export type Answer<T> = { ok: true; body: T } | { ok: false; status: number; message: string };

export const callApi = async <T>(method: 'GET' | 'POST', path: string, body?: unknown): Promise<Answer<T>> => {
 const res = await fetch('/api', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ method, path, body })
 }).catch(() => null);
 const json = (await res?.json().catch(() => null)) as (T & { message?: string }) | null;
 if (res?.ok) return { ok: true, body: json as T };
 return { ok: false, status: res?.status ?? 0, message: json?.message ?? 'Something went wrong. Try again.' };
};

export const actionPath = (guildId: string, name: string, step: 'check' | 'run') =>
 `/guilds/${guildId}/plugin-actions/${name}/${step}`;

export const viewPath = (guildId: string, name: string, query: Record<string, string>) => {
 const q = new URLSearchParams(query).toString();
 return `/guilds/${guildId}/plugin-data/${name}${q ? `?${q}` : ''}`;
};

/** The kinds DataView can draw. A view of another kind is left out. */
export const viewKinds = ['link', 'series', 'leaderboard', 'ordered-list'];
