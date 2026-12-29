import { redirect } from '@sveltejs/kit';
import { allowed } from '#lib/server/auth.js';

export function handle({ event, resolve }) {
	if (event.url.pathname !== '/login' && !allowed(event.cookies.get('session'))) {
		redirect(303, '/login');
	}
	return resolve(event);
}
