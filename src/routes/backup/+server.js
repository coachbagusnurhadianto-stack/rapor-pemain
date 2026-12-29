import { exportAll } from '#lib/server/db.js';

export const GET = async () =>
	new Response(JSON.stringify(await exportAll(), null, 1), {
		headers: {
			'content-type': 'application/json',
			'content-disposition': 'attachment; filename="backup-rapor.json"'
		}
	});
