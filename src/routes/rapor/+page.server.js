import { pickPlayer } from '#lib/server/pick.js';

export const load = async ({ url }) => ({
	...(await pickPlayer(url)),
	testId: url.searchParams.get('t') ?? ''
});
