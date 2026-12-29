import { fail, redirect } from '@sveltejs/kit';
import { checkPassword, session } from '#lib/server/auth.js';

export const actions = {
	default: async ({ request, cookies }) => {
		const password = String((await request.formData()).get('password') ?? '');
		if (!checkPassword(password)) {
			await new Promise((r) => setTimeout(r, 800));
			return fail(401, { error: 'Password salah atau APP_PASSWORD belum diisi.' });
		}
		cookies.set('session', session(), { path: '/', maxAge: 60 * 60 * 24 * 30 });
		redirect(303, '/');
	}
};
