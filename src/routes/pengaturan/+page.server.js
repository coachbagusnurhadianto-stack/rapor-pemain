import { fail } from '@sveltejs/kit';
import { getPlayers, getSettings, saveSettings, importAll } from '#lib/server/db.js';
import { SESSION_COOKIE, updateAdminCredentials } from '#lib/server/auth.js';
import { DEFAULTS, isHex, parseScale, parseTemplate } from '#lib/core.js';

const text = (f, key) => String(f.get(key) ?? '').trim();

export const actions = {
	general: async ({ request }) => {
		const f = await request.formData();
		const settings = await getSettings();
		for (const key of ['web', 'club', 'address', 'coach', 'phone', 'email', 'tagline', 'scale', 'fields']) {
			settings[key] = text(f, key);
		}
		if (!settings.web) return fail(400, { error: 'Nama web wajib diisi.' });
		if (settings.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(settings.email)) {
			return fail(400, { error: 'Format email tidak valid.' });
		}
		let contacts = [];
		try {
			const parsedContacts = JSON.parse(text(f, 'contacts') || '[]');
			if (Array.isArray(parsedContacts)) {
				for (const entry of parsedContacts) {
					const label = String(entry?.label ?? '').trim();
					const value = String(entry?.value ?? '').trim();
					if (!label && !value) continue;
					if (!label || !value) {
						return fail(400, { error: 'Setiap baris kontak tambahan wajib memiliki label dan isi.' });
					}
					contacts.push({ label, value });
				}
			}
		} catch {
			return fail(400, { error: 'Format kontak tambahan tidak valid.' });
		}
		settings.contacts = contacts;
		delete settings.website;
		settings.scale = settings.scale.replace(/\r/g, '');
		const parsedScale = parseScale(settings.scale);
		const uniqueValues = new Set(parsedScale.map((item) => item.value));
		if (parsedScale.length < 2 || uniqueValues.size !== parsedScale.length || parsedScale.some((item) => !item.label)) {
			return fail(400, { error: 'Skala minimal 2 baris dengan angka unik dan keterangan.' });
		}
		settings.limitMeetings = text(f, 'limitMeetings') === '1';
		const rawMeetings = text(f, 'meetingsPerMonth');
		if (settings.limitMeetings && rawMeetings !== '') {
			const meetings = Number(rawMeetings);
			if (!Number.isInteger(meetings) || meetings < 1 || meetings > 62) {
				return fail(400, { error: 'Jumlah pertemuan per bulan harus angka bulat antara 1 sampai 62.' });
			}
			settings.meetingsPerMonth = meetings;
		}
		if (isHex(text(f, 'color'))) settings.color = text(f, 'color');
		if (isHex(text(f, 'accent'))) settings.accent = text(f, 'accent');
		settings.autoText = text(f, 'autoText') === '1';
		if (isHex(text(f, 'onBrand'))) settings.onBrand = text(f, 'onBrand');
		if (isHex(text(f, 'onClub'))) settings.onClub = text(f, 'onClub');
		if (isHex(text(f, 'textColor'))) settings.textColor = text(f, 'textColor');
		if (isHex(text(f, 'mutedColor'))) settings.mutedColor = text(f, 'mutedColor');

		const logo = f.get('logo');
		if (logo instanceof File && logo.size) {
			if (!['image/png', 'image/jpeg', 'image/webp'].includes(logo.type) || logo.size > 300_000)
				return fail(400, { error: 'Logo harus PNG/JPG/WebP, maksimal 300 KB.' });
			settings.logo = `data:${logo.type};base64,${Buffer.from(await logo.arrayBuffer()).toString('base64')}`;
		}
		await saveSettings(settings);
		return { message: 'Pengaturan disimpan.' };
	},

	account: async ({ request, cookies }) => {
		const f = await request.formData();
		const newUsername = text(f, 'username');
		const currentPassword = String(f.get('currentPassword') ?? '');
		const newPassword = String(f.get('newPassword') ?? '');
		const confirmPassword = String(f.get('confirmPassword') ?? '');

		if (!currentPassword) {
			return fail(400, { error: 'Password saat ini wajib diisi.' });
		}
		if (newPassword && newPassword !== confirmPassword) {
			return fail(400, { error: 'Konfirmasi password baru tidak cocok.' });
		}

		const result = await updateAdminCredentials({
			currentPassword,
			newUsername,
			newPassword,
			keepRawToken: cookies.get(SESSION_COOKIE)
		});

		if (!result.ok) {
			return fail(400, { error: result.error });
		}

		return {
			message: result.passwordChanged
				? 'Akun login dan password diperbarui. Sesi perangkat lain telah dikeluarkan.'
				: 'Username diperbarui.'
		};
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
