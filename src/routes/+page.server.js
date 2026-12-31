import { fail } from '@sveltejs/kit';
import { getAllTests, getPlayers, getSettings, savePlayers, deletePlayer, deletePlayers } from '#lib/server/db.js';
import { parseXlsxRows } from '#lib/server/xlsx.js';
import { lines, ratio, parseScale } from '#lib/core.js';

const MAX_IMPORT_BYTES = 5 * 1024 * 1024;
const XLSX_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

const normalize = (value) => String(value ?? '').trim().toLowerCase();

function rowsToPlayers(rawRows, keys, sport) {
	if (!rawRows.length) return [];

	const firstRow = rawRows[0];
	const firstIsHeader = firstRow.some((cell) => /^nama( lengkap)?$/i.test(cell.trim()));
	let nameIndex = 0;
	let keyIndexes = keys.map((_, i) => i + 1);
	let dataRows = rawRows;

	if (firstIsHeader) {
		const headerMap = new Map(firstRow.map((cell, index) => [normalize(cell), index]));
		nameIndex =
			headerMap.get('nama lengkap') ??
			headerMap.get('nama') ??
			firstRow.findIndex((cell) => /^nama/i.test(cell.trim()));
		if (nameIndex < 0) nameIndex = 0;
		keyIndexes = keys.map((key, i) => headerMap.get(normalize(key)) ?? i + 1);
		dataRows = rawRows.slice(1);
	}

	const players = [];
	for (const row of dataRows) {
		const name = String(row[nameIndex] ?? '').trim();
		if (!name || /^nama( lengkap)?$/i.test(name)) continue;
		players.push({
			id: crypto.randomUUID(),
			name,
			sport,
			data: Object.fromEntries(keys.map((key, i) => [key, String(row[keyIndexes[i]] ?? '').trim()]))
		});
	}
	return players;
}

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

		const keys = lines(fields);
		const file = f.get('file');
		let rawRows = [];

		if (file instanceof File && file.size) {
			if (file.size > MAX_IMPORT_BYTES) return fail(400, { error: 'Ukuran file maksimal 5 MB.' });
			const lowerName = file.name.toLowerCase();
			const isXlsx = lowerName.endsWith('.xlsx') || file.type === XLSX_MIME;
			const isText = lowerName.endsWith('.csv') || lowerName.endsWith('.txt');
			if (!isXlsx && !isText) {
				return fail(400, { error: 'Format file harus .xlsx, .csv, atau .txt.' });
			}
			if (isXlsx) {
				try {
					rawRows = await parseXlsxRows(await file.arrayBuffer());
				} catch {
					return fail(400, { error: 'File Excel (.xlsx) gagal dibaca. Pastikan format file valid.' });
				}
			} else {
				const text = await file.text();
				rawRows = lines(text.replace(/^\uFEFF/, '')).map((line) => {
					const separator = line.includes('\t') ? '\t' : line.includes(';') ? ';' : ',';
					return line.split(separator).map((c) => c.trim().replace(/^"|"$/g, ''));
				});
			}
		} else {
			const text = String(f.get('list') ?? '');
			rawRows = lines(text.replace(/^\uFEFF/, '')).map((line) => {
				const separator = line.includes('\t') ? '\t' : line.includes(';') ? ';' : ',';
				return line.split(separator).map((c) => c.trim().replace(/^"|"$/g, ''));
			});
		}

		const players = rowsToPlayers(rawRows, keys, sport);
		if (!players.length) return fail(400, { error: 'Tidak ada nama pemain yang terbaca.' });
		await savePlayers(players);
		return { message: `${players.length} pemain ditambahkan.` };
	},

	delete: async ({ request }) => {
		await deletePlayer(String((await request.formData()).get('id')));
		return { message: 'Pemain dihapus.' };
	},

	deleteMany: async ({ request }) => {
		let ids = [];
		try {
			const parsed = JSON.parse(String((await request.formData()).get('ids') ?? '[]'));
			if (Array.isArray(parsed)) ids = parsed;
		} catch {
			return fail(400, { error: 'Daftar pemain tidak valid.' });
		}
		const count = await deletePlayers(ids);
		if (!count) return fail(400, { error: 'Pilih minimal satu pemain untuk dihapus.' });
		return { message: `${count} pemain dihapus.` };
	}
};
