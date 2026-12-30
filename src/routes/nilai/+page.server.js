import { fail, redirect } from '@sveltejs/kit';
import { getPlayers, getSettings, getTests, saveTest, deleteTest } from '#lib/server/db.js';
import { pickPlayer } from '#lib/server/pick.js';
import { parseScale, parseTemplate } from '#lib/core.js';

export const load = async ({ url }) => ({
	...(await pickPlayer(url)),
	editId: url.searchParams.get('t') ?? '',
	today: new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(new Date())
});

export const actions = {
	save: async ({ request }) => {
		const f = await request.formData();
		const player = (await getPlayers()).find((p) => p.id === f.get('playerId'));
		if (!player) return fail(400, { error: 'Pemain tidak ditemukan.' });
		const settings = await getSettings();
		const old = (await getTests(player.id, player.sport)).find((t) => t.id === f.get('id'));
		const date = String(f.get('date') ?? '');
		if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return fail(400, { error: 'Tanggal wajib diisi.' });

		let input;
		try {
			input = JSON.parse(String(f.get('values')));
		} catch {
			return fail(400, { error: 'Data nilai rusak.' });
		}

		const allowed = parseScale(settings.scale).map((s) => s.value);
		const max = Math.max(...allowed);
		const scores = { ...old?.scores };
		for (const category of parseTemplate(settings.sports[player.sport])) {
			for (const item of category.items) {
				const raw = String(input[item.key] ?? '').replace(',', '.').trim();
				const before = old?.scores[item.key];
				const x = Number(raw);
				if (raw === '' || !Number.isFinite(x)) delete scores[item.key];
				else if (before && before.x === x && before.unit === item.unit) scores[item.key] = before;
				else if (item.unit || allowed.includes(x))
					scores[item.key] = { category: category.name, name: item.name, unit: item.unit, low: item.low, x, max };
			}
		}
		if (!Object.keys(scores).length) return fail(400, { error: 'Belum ada nilai yang diisi.' });

		const parseCount = (key) => {
			const raw = String(f.get(key) ?? '').trim();
			if (raw === '') return 0;
			const n = Number(raw);
			return Number.isInteger(n) && n >= 0 ? n : -1;
		};
		const attFrom = String(f.get('attFrom') ?? '').trim();
		const attTo = String(f.get('attTo') ?? '').trim();
		const present = parseCount('attPresent');
		const sick = parseCount('attSick');
		const permit = parseCount('attPermit');
		const absent = parseCount('attAbsent');
		if ([present, sick, permit, absent].some((n) => n < 0)) {
			return fail(400, { error: 'Jumlah kehadiran harus berupa angka bulat 0 atau lebih.' });
		}
		const limitMeetings = settings.limitMeetings !== false;
		const maxMeetings = Math.max(1, Number(settings.meetingsPerMonth) || 4);
		const attTotal = present + sick + permit + absent;
		if (limitMeetings && attTotal > maxMeetings) {
			return fail(400, { error: `Total kehadiran tidak boleh melebihi ${maxMeetings} pertemuan per bulan.` });
		}
		if (attFrom && attTo && attFrom > attTo) {
			return fail(400, { error: 'Tanggal mulai kehadiran tidak boleh lebih besar dari tanggal akhir.' });
		}
		const hasAttendance = attFrom || attTo || present + sick + permit + absent > 0;
		const attendance = hasAttendance ? { from: attFrom, to: attTo, present, sick, permit, absent } : null;

		const id = old?.id ?? crypto.randomUUID();
		await saveTest({
			id, playerId: player.id, sport: player.sport, date, scores,
			coach: String(f.get('coach') ?? '').trim(),
			note: String(f.get('note') ?? '').trim(),
			focus: String(f.get('focus') ?? '').trim(),
			attendance
		});
		redirect(303, `/rapor?p=${player.id}&t=${id}`);
	},

	delete: async ({ request }) => {
		await deleteTest(String((await request.formData()).get('id')));
	}
};
