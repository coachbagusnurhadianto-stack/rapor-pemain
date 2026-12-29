import { getSettings } from '#lib/server/db.js';
import { buildPlayerTemplate } from '#lib/server/xlsx.js';
import { lines } from '#lib/core.js';

export const GET = async () => {
	const settings = await getSettings();
	const buffer = await buildPlayerTemplate(lines(settings.fields));
	return new Response(buffer, {
		headers: {
			'content-type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
			'content-disposition': 'attachment; filename="template-pemain.xlsx"'
		}
	});
};
