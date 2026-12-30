import { fail, redirect } from '@sveltejs/kit';
import { authenticate, cookieOptions, SESSION_COOKIE } from '#lib/server/auth.js';

export const actions = {
	default: async ({ request, cookies, getClientAddress }) => {
		const formData = await request.formData();
		const username = String(formData.get('username') ?? '').trim();
		const password = String(formData.get('password') ?? '');

		if (!username || !password) {
			return fail(400, {
				username,
				error: 'Username dan password wajib diisi.'
			});
		}

		let rateKey = 'unknown';
		try {
			rateKey = getClientAddress() || 'unknown';
		} catch {
			rateKey = 'unknown';
		}

		const result = await authenticate(username, password, rateKey);
		if (!result.ok) {
			return fail(result.status ?? 401, {
				username,
				error: result.error
			});
		}

		cookies.set(SESSION_COOKIE, result.token, cookieOptions());
		redirect(303, '/');
	}
};
