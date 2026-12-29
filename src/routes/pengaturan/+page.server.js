import { fail } from '@sveltejs/kit';
import { getPlayers, getSettings, saveSettings, importAll } from '#lib/server/db.js';
import { DEFAULTS, parseScale } from '#lib/core.js';

const text = (f, key) => String(f.get(key) ?? '').trim();

export const actions = {
	general: async ({ request }) => {
		const f = await request.formData();
		const settings = await getSettings();
		for (const key of ['web', 'club', 'address', 'coach', 'scale', 'fields']) settings[key] = text(f, key);
		settings.scale = settings.scale.replace(/\r/g, '');
		if (parseScale(settings.scale).length < 2) return fail(400, { error: 'Skala minimal 2 baris, contoh: 4=Baik Sekali' });
		if (/^#[0-9a-f]{6}$/i.test(text(f, 'color'))) settings.color = text(f, 'color');
		const logo = f.get('logo');
		if (logo instanceof File && logo.size) {
			if (!['image/png', 'image/jpeg', 'image/webp'].includes(logo.type) || logo.size > 300_000)
				return fail(400, { error: 'Logo harus PNG/JPG/WebP, maksimal 300 KB.' });
			settings.logo = `data:${logo.type};base64,${Buffer.from(await logo.arrayBuffer()).toString('base64')}`;
		}
		await saveSettings(settings);
		return { message: 'Pengaturan disimpan.' };
	},

	template: async ({ request }) => {
		const f = await request.formData();
		const settings = await getSettings();
		const sport = text(f, 'sport');
		const template = text(f, 'template').replace(/\r/g, '');
		if (!sport || sport === '__proto__' || !template) return fail(400, { error: 'Nama cabang dan isi form wajib diisi.' });
		settings.sports = { ...settings.sports, [sport]: template };
		await saveSettings(settings);
		return { message: `Form ${sport} disimpan.` };
	},

	deleteSport: async ({ request }) => {
		const sport = text(await request.formData(), 'sport');
		const settings = await getSettings();
		if (Object.keys(settings.sports).length < 2 || (await getPlayers()).some((p) => p.sport === sport))
			return fail(400, { error: 'Cabang terakhir atau masih dipakai pemain tidak bisa dihapus.' });
		delete settings.sports[sport];
		await saveSettings(settings);
		return { message: 'Cabang dihapus.' };
	},

	restore: async ({ request }) => {
		try {
			const backup = JSON.parse(await (await request.formData()).get('file').text());
			if (!backup.settings?.sports || !Array.isArray(backup.players) || !Array.isArray(backup.tests)) throw new Error();
			await importAll({ ...backup, settings: { ...DEFAULTS, ...backup.settings } });
		} catch {
			return fail(400, { error: 'File backup tidak valid. Data lama tidak diubah.' });
		}
		return { message: 'Data dipulihkan.' };
	}
};
