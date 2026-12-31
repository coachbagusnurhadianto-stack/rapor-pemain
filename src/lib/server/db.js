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
				"CREATE TABLE IF NOT EXISTS tests (id TEXT PRIMARY KEY, player_id TEXT NOT NULL, sport TEXT NOT NULL, date TEXT NOT NULL, coach TEXT NOT NULL, note TEXT NOT NULL, focus TEXT NOT NULL, scores TEXT NOT NULL, attendance TEXT NOT NULL DEFAULT '{}')",
				'CREATE INDEX IF NOT EXISTS tests_player ON tests (player_id, sport, date)',
				'CREATE TABLE IF NOT EXISTS users (id INTEGER PRIMARY KEY CHECK (id = 1), username TEXT NOT NULL UNIQUE, password_hash TEXT NOT NULL, updated_at TEXT NOT NULL)',
				'CREATE TABLE IF NOT EXISTS sessions (token_hash TEXT PRIMARY KEY, user_id INTEGER NOT NULL, expires_at INTEGER NOT NULL, created_at INTEGER NOT NULL)',
				'CREATE INDEX IF NOT EXISTS sessions_expires ON sessions (expires_at)',
				'CREATE TABLE IF NOT EXISTS login_attempts (key TEXT PRIMARY KEY, count INTEGER NOT NULL, locked_until INTEGER NOT NULL, updated_at INTEGER NOT NULL)'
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

export async function getPublicSettings() {
	try {
		const s = await getSettings();
		return {
			web: s.web,
			club: s.club,
			address: s.address,
			color: s.color,
			accent: s.accent,
			autoText: s.autoText,
			onBrand: s.onBrand,
			onClub: s.onClub,
			textColor: s.textColor,
			mutedColor: s.mutedColor,
			logo: s.logo
		};
	} catch {
		return {
			web: DEFAULTS.web,
			club: DEFAULTS.club,
			address: DEFAULTS.address,
			color: DEFAULTS.color,
			accent: DEFAULTS.accent,
			autoText: DEFAULTS.autoText,
			onBrand: DEFAULTS.onBrand,
			onClub: DEFAULTS.onClub,
			textColor: DEFAULTS.textColor,
			mutedColor: DEFAULTS.mutedColor,
			logo: DEFAULTS.logo
		};
	}
}

const SETTINGS_SQL =
	'INSERT INTO settings (id, json) VALUES (1, ?) ON CONFLICT(id) DO UPDATE SET json = excluded.json';
export const saveSettings = (s) => run(SETTINGS_SQL, [JSON.stringify(s)]);

// --- Auth storage ---
export const getAdminUser = async () => {
	const { rows } = await run('SELECT id, username, password_hash, updated_at FROM users WHERE id = 1');
	if (!rows[0]) return null;
	return {
		id: Number(rows[0].id),
		username: String(rows[0].username),
		passwordHash: String(rows[0].password_hash),
		updatedAt: String(rows[0].updated_at)
	};
};

export const upsertAdminUser = ({ username, passwordHash }) =>
	run(
		'INSERT INTO users (id, username, password_hash, updated_at) VALUES (1, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET username = excluded.username, password_hash = excluded.password_hash, updated_at = excluded.updated_at',
		[username, passwordHash, new Date().toISOString()]
	);

export const createSessionRecord = ({ tokenHash, userId, expiresAt }) =>
	run(
		'INSERT INTO sessions (token_hash, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)',
		[tokenHash, userId, expiresAt, Date.now()]
	);

export const getSessionRecord = async (tokenHash) => {
	const { rows } = await run(
		'SELECT s.token_hash, s.user_id, s.expires_at, u.username FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ?',
		[tokenHash]
	);
	if (!rows[0]) return null;
	return {
		tokenHash: String(rows[0].token_hash),
		userId: Number(rows[0].user_id),
		expiresAt: Number(rows[0].expires_at),
		username: String(rows[0].username)
	};
};

export const deleteSessionRecord = (tokenHash) =>
	run('DELETE FROM sessions WHERE token_hash = ?', [tokenHash]);

export const deleteOtherSessions = (userId, keepTokenHash = '') =>
	run('DELETE FROM sessions WHERE user_id = ? AND token_hash != ?', [userId, keepTokenHash]);

export const purgeExpiredSessions = (now = Date.now()) =>
	run('DELETE FROM sessions WHERE expires_at <= ?', [now]);

export const getLoginAttempt = async (key) => {
	const { rows } = await run(
		'SELECT key, count, locked_until, updated_at FROM login_attempts WHERE key = ?',
		[key]
	);
	if (!rows[0]) return null;
	return {
		key: String(rows[0].key),
		count: Number(rows[0].count),
		lockedUntil: Number(rows[0].locked_until),
		updatedAt: Number(rows[0].updated_at)
	};
};

export const saveLoginAttempt = ({ key, count, lockedUntil, updatedAt }) =>
	run(
		'INSERT INTO login_attempts (key, count, locked_until, updated_at) VALUES (?, ?, ?, ?) ON CONFLICT(key) DO UPDATE SET count = excluded.count, locked_until = excluded.locked_until, updated_at = excluded.updated_at',
		[key, count, lockedUntil, updatedAt]
	);

export const clearLoginAttempt = (key) =>
	run('DELETE FROM login_attempts WHERE key = ?', [key]);

// --- Players & Tests ---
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

export async function deletePlayers(ids) {
	const list = [...new Set(ids.map((id) => String(id ?? '').trim()).filter(Boolean))];
	if (!list.length) return 0;
	const statements = list.flatMap((id) => [
		{ sql: 'DELETE FROM tests WHERE player_id = ?', args: [id] },
		{ sql: 'DELETE FROM players WHERE id = ?', args: [id] }
	]);
	await (await connect()).batch(statements, 'write');
	return list.length;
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

export async function deleteTests(ids) {
	const list = [...new Set(ids.map((id) => String(id ?? '').trim()).filter(Boolean))];
	if (!list.length) return 0;
	await (await connect()).batch(
		list.map((id) => ({ sql: 'DELETE FROM tests WHERE id = ?', args: [id] })),
		'write'
	);
	return list.length;
}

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
