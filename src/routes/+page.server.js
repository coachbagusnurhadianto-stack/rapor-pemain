import { fail } from '@sveltejs/kit';
import { getAllTests, getPlayers, getSettings, savePlayers, deletePlayer } from '#lib/server/db.js';
import { lines, ratio, parseScale } from '#lib/core.js';

export async function load() {
	const [players, tests, settings] = await Promise.all([getPlayers(), getAllTests(), getSettings()]);
	const max = parseScale(settings.scale)[0].value;
	return {
		players: players.map((player) => {
			const last = tests.filter((t) => t.playerId === player.id && t.sport === player.sport).at(-1);
			const value = last ? ratio(Object.values(last.scores)) : null;
			return { ...player, assessed: !!last, average: value === null ? '' : (value * max).toFixed(1) };
		})
	};
}

export const actions = {
	save: async ({ request }) => {
		const f = await request.formData();
		const { fields, sports } = await getSettings();
		const id = String(f.get('id') || '');
		const name = String(f.get('name') ?? '').trim();
		const sport = String(f.get('sport'));
		if (!name || !Object.hasOwn(sports, sport)) return fail(400, { error: 'Nama dan cabang wajib diisi.' });
		const old = (await getPlayers()).find((p) => p.id === id);
		const data = { ...old?.data };
		lines(fields).forEach((key, i) => (data[key] = String(f.get(`field${i}`) ?? '').trim()));
		await savePlayers([{ id: old?.id ?? crypto.randomUUID(), name, sport, data }]);
		return { message: 'Pemain disimpan.' };
	},

	bulk: async ({ request }) => {
		const f = await request.formData();
		const { fields, sports } = await getSettings();
		const sport = String(f.get('sport'));
		if (!Object.hasOwn(sports, sport)) return fail(400, { error: 'Cabang tidak dikenal.' });
		const file = f.get('file');
		const text = file instanceof File && file.size ? await file.text() : String(f.get('list') ?? '');
		const keys = lines(fields);
		const players = [];
		for (const line of lines(text.replace(/^\uFEFF/, ''))) {
			const separator = line.includes('\t') ? '\t' : line.includes(';') ? ';' : ',';
			const [name, ...rest] = line.split(separator).map((c) => c.trim().replace(/^"|"$/g, ''));
			if (!name || /^nama( lengkap)?$/i.test(name)) continue;
			players.push({
				id: crypto.randomUUID(), name, sport,
				data: Object.fromEntries(keys.map((k, i) => [k, rest[i] ?? '']))
			});
		}
		if (!players.length) return fail(400, { error: 'Tidak ada nama yang terbaca.' });
		await savePlayers(players);
		return { message: `${players.length} pemain ditambahkan.` };
	},

	delete: async ({ request }) => {
		await deletePlayer(String((await request.formData()).get('id')));
		return { message: 'Pemain dihapus.' };
	}
};
