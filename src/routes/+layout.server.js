import { allowed } from '#lib/server/auth.js';
import { getSettings } from '#lib/server/db.js';
import { DEFAULTS } from '#lib/core.js';

export async function load({ cookies }) {
	if (!allowed(cookies.get('session'))) return { settings: DEFAULTS, loggedIn: false };
	return { settings: await getSettings(), loggedIn: true };
}
