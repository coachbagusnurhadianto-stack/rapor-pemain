import { createHash, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { APP_USERNAME, APP_PASSWORD } from '$app/env/private';
import { dev } from '$app/env';
import {
	clearLoginAttempt,
	createSessionRecord,
	deleteOtherSessions,
	deleteSessionRecord,
	getAdminUser,
	getLoginAttempt,
	getSessionRecord,
	purgeExpiredSessions,
	saveLoginAttempt,
	upsertAdminUser
} from '#lib/server/db.js';

export const SESSION_COOKIE = 'session';
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 30;
const SESSION_MAX_AGE_MS = SESSION_MAX_AGE_SECONDS * 1000;
const MAX_FAILED_ATTEMPTS = 5;
const ATTEMPT_WINDOW_MS = 15 * 60 * 1000;
const LOCK_DURATION_MS = 15 * 60 * 1000;

export const cookieOptions = () => ({
	path: '/',
	httpOnly: true,
	sameSite: 'lax',
	secure: !dev,
	maxAge: SESSION_MAX_AGE_SECONDS
});

export const sha256 = (text) => createHash('sha256').update(String(text)).digest('hex');

const safeEqualString = (a, b) =>
	timingSafeEqual(Buffer.from(sha256(a)), Buffer.from(sha256(b)));

export function hashPassword(password) {
	const salt = randomBytes(16).toString('hex');
	const derived = scryptSync(String(password), salt, 64, { N: 16384, r: 8, p: 1 }).toString('hex');
	return `scrypt$${salt}$${derived}`;
}

export function verifyPassword(password, storedHash) {
	if (!password || !storedHash) return false;
	const parts = String(storedHash).split('$');
	if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
	const [, salt, expectedHex] = parts;
	if (!salt || !expectedHex) return false;
	try {
		const expected = Buffer.from(expectedHex, 'hex');
		const actual = scryptSync(String(password), salt, expected.length, { N: 16384, r: 8, p: 1 });
		return actual.length === expected.length && timingSafeEqual(actual, expected);
	} catch {
		return false;
	}
}

/** Pastikan akun admin tersedia jika env APP_PASSWORD diisi */
async function ensureAdminUser() {
	const existing = await getAdminUser();
	if (existing) return existing;
	if (!APP_PASSWORD) return null;
	const username = (APP_USERNAME || 'coach').trim().toLowerCase();
	const passwordHash = hashPassword(APP_PASSWORD);
	await upsertAdminUser({ username, passwordHash });
	return getAdminUser();
}

export async function getSessionUser(rawToken) {
	if (!rawToken) return null;
	const tokenHash = sha256(rawToken);
	const record = await getSessionRecord(tokenHash);
	if (!record) return null;
	if (record.expiresAt <= Date.now()) {
		await deleteSessionRecord(tokenHash).catch(() => {});
		return null;
	}
	return { id: record.userId, username: record.username };
}

export async function checkRateLimit(key) {
	const now = Date.now();
	const attempt = await getLoginAttempt(key);
	if (!attempt) return { blocked: false, retryMinutes: 0 };
	if (attempt.lockedUntil > now) {
		return {
			blocked: true,
			retryMinutes: Math.max(1, Math.ceil((attempt.lockedUntil - now) / 60_000))
		};
	}
	return { blocked: false, retryMinutes: 0 };
}

async function registerFailure(key) {
	const now = Date.now();
	const attempt = await getLoginAttempt(key);
	const withinWindow = attempt && now - attempt.updatedAt < ATTEMPT_WINDOW_MS;
	const count = withinWindow ? attempt.count + 1 : 1;
	const lockedUntil = count >= MAX_FAILED_ATTEMPTS ? now + LOCK_DURATION_MS : 0;
	await saveLoginAttempt({ key, count, lockedUntil, updatedAt: now });
}

export async function authenticate(usernameInput, passwordInput, rateKey = 'unknown') {
	const limit = await checkRateLimit(rateKey);
	if (limit.blocked) {
		return {
			ok: false,
			status: 429,
			error: `Terlalu banyak percobaan gagal. Coba lagi dalam ${limit.retryMinutes} menit.`
		};
	}

	const admin = await ensureAdminUser();
	if (!admin) {
		return {
			ok: false,
			status: 500,
			error: 'Akun admin belum dikonfigurasi.'
		};
	}

	const normalizedUser = String(usernameInput ?? '').trim().toLowerCase();
	const userOk = safeEqualString(normalizedUser, admin.username.toLowerCase());
	const passOk = verifyPassword(String(passwordInput ?? ''), admin.passwordHash);

	if (!userOk || !passOk) {
		await registerFailure(rateKey);
		await new Promise((r) => setTimeout(r, 500));
		return {
			ok: false,
			status: 401,
			error: 'Username atau password salah.'
		};
	}

	await clearLoginAttempt(rateKey).catch(() => {});
	await purgeExpiredSessions().catch(() => {});

	const token = randomBytes(32).toString('base64url');
	await createSessionRecord({
		tokenHash: sha256(token),
		userId: admin.id,
		expiresAt: Date.now() + SESSION_MAX_AGE_MS
	});

	return {
		ok: true,
		token,
		user: { id: admin.id, username: admin.username }
	};
}

export async function destroySession(rawToken) {
	if (!rawToken) return;
	await deleteSessionRecord(sha256(rawToken)).catch(() => {});
}

export async function updateAdminCredentials({
	currentPassword,
	newUsername,
	newPassword,
	keepRawToken
}) {
	const admin = await getAdminUser();
	if (!admin) return { ok: false, error: 'Akun admin belum ditemukan.' };

	if (!verifyPassword(currentPassword, admin.passwordHash)) {
		return { ok: false, error: 'Password saat ini salah.' };
	}

	const cleanUsername = String(newUsername ?? '').trim().toLowerCase();
	if (!/^[a-z0-9._-]{3,32}$/.test(cleanUsername)) {
		return {
			ok: false,
			error: 'Username harus 3–32 karakter (huruf kecil, angka, titik, garis bawah, atau tanda hubung).'
		};
	}

	let passwordHash = admin.passwordHash;
	let passwordChanged = false;
	if (newPassword) {
		if (String(newPassword).length < 8) {
			return { ok: false, error: 'Password baru minimal 8 karakter.' };
		}
		passwordHash = hashPassword(newPassword);
		passwordChanged = true;
	}

	await upsertAdminUser({ username: cleanUsername, passwordHash });
	if (passwordChanged) {
		const keepHash = keepRawToken ? sha256(keepRawToken) : '';
		await deleteOtherSessions(admin.id, keepHash).catch(() => {});
	}

	return { ok: true, username: cleanUsername, passwordChanged };
}
