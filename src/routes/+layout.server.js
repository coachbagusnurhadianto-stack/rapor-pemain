import { getPublicSettings, getSettings } from '#lib/server/db.js';

export async function load({ locals }) {
	if (!locals.user) {
		return {
			settings: await getPublicSettings(),
			loggedIn: false,
			user: null
		};
	}
	return {
		settings: await getSettings(),
		loggedIn: true,
		user: locals.user
	};
}
