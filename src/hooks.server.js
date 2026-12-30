import { redirect } from '@sveltejs/kit';
import { getSessionUser, SESSION_COOKIE } from '#lib/server/auth.js';

export async function handle({ event, resolve }) {
	const user = await getSessionUser(event.cookies.get(SESSION_COOKIE));
	event.locals.user = user;

	const path = event.url.pathname;
	if (path === '/login') {
		if (user) redirect(303, '/');
		return resolve(event);
	}

	if (!user) {
		const isApiDownload = path === '/backup' || path === '/template-pemain';
		if (isApiDownload) {
			return new Response('Unauthorized', { status: 401 });
		}
		redirect(303, '/login');
	}

	return resolve(event);
}
