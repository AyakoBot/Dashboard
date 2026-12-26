import { reportError } from '$lib/metrics/browser.js';
import type { HandleClientError } from '@sveltejs/kit';

export const handleError: HandleClientError = ({ error, status }) => {
 console.error(error);
 if (status !== 404) reportError('error');
};
