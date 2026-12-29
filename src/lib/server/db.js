import { TURSO_DATABASE_URL, TURSO_AUTH_TOKEN } from '$app/env/private';
import { dev } from '$app/env';
import { DEFAULTS } from '#lib/core.js';

let ready;

function connect() {
	ready ??= (async () => {
		if (!TURSO_DATABASE_URL && !dev) throw new Error('TURSO_DATABASE_URL belum diisi');
		const url = TURSO_DATABASE_URL || 'file:local.db';
		// Turso memakai klien HTTP, file lokal butuh klien Node
		const { createClient } = url.startsWith('file:')
			? await import('@libsql/client')
			: await import('@libsql/client/web');
		const client = createClient({
			url,
			authToken: TURSO_AUTH_TOKEN || undefined
		});
		await client.batch(
			[
				'CREATE TABLE IF NOT EXISTS settings (id INTEGER PRIMARY KEY CHECK (id = 1), json TEXT NOT NULL)',
				'CREATE TABLE IF NOT EXISTS players (id TEXT PRIMARY KEY, name TEXT NOT NULL, sport TEXT NOT NULL, data TEXT NOT NULL)',
				'CREATE TABLE IF NOT EXISTS tests (id TEXT PRIMARY KEY, player_id TEXT NOT NULL, sport TEXT NOT NULL, date TEXT NOT NULL, coach TEXT NOT NULL, note TEXT NOT NULL, focus TEXT NOT NULL, scores TEXT NOT NULL, attendance TEXT NOT NULL DEFAULT \'{}\')',
				'CREATE INDEX IF NOT EXISTS tests_player ON tests (player_id, sport, date)'
			],
			'write'
		);
		await client.execute("ALTER TABLE tests ADD COLUMN attendance TEXT NOT NULL DEFAULT '{}'").catch(() => {});
		return client;
	})().catch((e) => {
		ready = undefined;
		throw e;
	});
	return ready;
}

const run = async (sql, args = []) => (await connect()).execute({ sql, args });

export async function getSettings() {
	const { rows } = await run('SELECT json FROM settings WHERE id = 1');
	return { ...DEFAULTS, ...(rows[0] ? JSON.parse(rows[0].json) : {}) };
}

const SETTINGS_SQL =
	'INSERT INTO settings (id, json) VALUES (1, ?) ON CONFLICT(id) DO UPDATE SET json = excluded.json';
export const saveSettings = (s) => run(SETTINGS_SQL, [JSON.stringify(s)]);

const toPlayer = (r) => ({ id: r.id, name: r.name, sport: r.sport, data: JSON.parse(r.data) });
const toTest = (r) => {
	let attendance = null;
	try {
		const parsed = r.attendance ? JSON.parse(r.attendance) : null;
		if (parsed && typeof parsed === 'object' && Object.keys(parsed).length) attendance = parsed;
	} catch {}
	return {
		id: r.id, playerId: r.player_id, sport: r.sport, date: r.date,
		coach: r.coach, note: r.note, focus: r.focus, scores: JSON.parse(r.scores),
		attendance
	};
};

export const getPlayers = async () =>
	(await run('SELECT * FROM players ORDER BY name COLLATE NOCASE')).rows.map(toPlayer);

const PLAYER_SQL =
	'INSERT INTO players (id, name, sport, data) VALUES (?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET name = excluded.name, sport = excluded.sport, data = excluded.data';
const playerStatement = (p) => ({ sql: PLAYER_SQL, args: [p.id, p.name, p.sport, JSON.stringify(p.data)] });

export async function savePlayers(players) {
	if (players.length) await (await connect()).batch(players.map(playerStatement), 'write');
}

export async function deletePlayer(id) {
	await (await connect()).batch(
		[
			{ sql: 'DELETE FROM tests WHERE player_id = ?', args: [id] },
			{ sql: 'DELETE FROM players WHERE id = ?', args: [id] }
		],
		'write'
	);
}

export const getAllTests = async () =>
	(await run('SELECT * FROM tests ORDER BY date, rowid')).rows.map(toTest);

export const getTests = async (playerId, sport) =>
	(await run('SELECT * FROM tests WHERE player_id = ? AND sport = ? ORDER BY date, rowid', [playerId, sport]))
		.rows.map(toTest);

const TEST_SQL =
	'INSERT INTO tests (id, player_id, sport, date, coach, note, focus, scores, attendance) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET date = excluded.date, coach = excluded.coach, note = excluded.note, focus = excluded.focus, scores = excluded.scores, attendance = excluded.attendance';
const testStatement = (t) => ({
	sql: TEST_SQL,
	args: [t.id, t.playerId, t.sport, t.date, t.coach, t.note, t.focus, JSON.stringify(t.scores), JSON.stringify(t.attendance ?? {})]
});
export const saveTest = async (t) => (await connect()).execute(testStatement(t));
export const deleteTest = (id) => run('DELETE FROM tests WHERE id = ?', [id]);

export async function exportAll() {
	return {
		settings: await getSettings(),
		players: await getPlayers(),
		tests: (await run('SELECT * FROM tests')).rows.map(toTest)
	};
}

export async function importAll({ settings, players, tests }) {
	await (await connect()).batch(
		[
			'DELETE FROM tests',
			'DELETE FROM players',
			{ sql: SETTINGS_SQL, args: [JSON.stringify(settings)] },
			...players.map(playerStatement),
			...tests.map(testStatement)
		],
		'write'
	);
}
