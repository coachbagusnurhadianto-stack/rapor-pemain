import { fail } from '@sveltejs/kit';
import { deleteTests } from '#lib/server/db.js';
import { pickPlayer } from '#lib/server/pick.js';

export const load = async ({ url }) => ({
	...(await pickPlayer(url)),
	testId: url.searchParams.get('t') ?? ''
});

export const actions = {
	deleteMany: async ({ request }) => {
		let ids = [];
		try {
			const parsed = JSON.parse(String((await request.formData()).get('ids') ?? '[]'));
			if (Array.isArray(parsed)) ids = parsed;
		} catch {
			return fail(400, { error: 'Daftar penilaian tidak valid.' });
		}
		const count = await deleteTests(ids);
		if (!count) return fail(400, { error: 'Pilih minimal satu riwayat penilaian untuk dihapus.' });
		return { message: `${count} riwayat penilaian dihapus.` };
	}
};
