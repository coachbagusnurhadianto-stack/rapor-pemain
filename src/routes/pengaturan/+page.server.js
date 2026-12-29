import { fail } from '@sveltejs/kit';
import { getPlayers, getSettings, saveSettings, importAll } from '#lib/server/db.js';
import { DEFAULTS, parseScale, parseTemplate } from '#lib/core.js';

const text = (f, key) => String(f.get(key) ?? '').trim();

export const actions = {
	general: async ({ request }) => {
		const f = await request.formData();
		const settings = await getSettings();
		for (const key of ['web', 'club', 'address', 'coach', 'scale', 'fields']) settings[key] = text(f, key);
		if (!settings.web) return fail(400, { error: 'Nama web wajib diisi.' });
		settings.scale = settings.scale.replace(/\r/g, '');
		const parsedScale = parseScale(settings.scale);
		const uniqueValues = new Set(parsedScale.map((item) => item.value));
		if (parsedScale.length < 2 || uniqueValues.size !== parsedScale.length || parsedScale.some((item) => !item.label)) {
			return fail(400, { error: 'Skala minimal 2 baris dengan angka unik dan keterangan.' });
		}
		if (/^#[0-9a-f]{6}$/i.test(text(f, 'color'))) settings.color = text(f, 'color');
		if (/^#[0-9a-f]{6}$/i.test(text(f, 'accent'))) settings.accent = text(f, 'accent');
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
		const parsed = parseTemplate(template);
		const itemCount = parsed.reduce((sum, category) => sum + category.items.length, 0);
		if (!sport || sport === '__proto__' || !parsed.length || !itemCount) {
			return fail(400, { error: 'Nama cabang, minimal 1 kategori, dan minimal 1 aspek wajib diisi.' });
		}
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
			const file = (await request.formData()).get('file');
			if (!(file instanceof File) || !file.size) throw new Error();
			const backup = JSON.parse(await file.text());
			if (!backup.settings?.sports || !Array.isArray(backup.players) || !Array.isArray(backup.tests)) throw new Error();
			await importAll({ ...backup, settings: { ...DEFAULTS, ...backup.settings } });
		} catch {
			return fail(400, { error: 'File backup tidak valid. Data lama tidak diubah.' });
		}
		return { message: 'Data dipulihkan.' };
	}
};
