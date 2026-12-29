import { createHash, timingSafeEqual } from 'node:crypto';
import { APP_PASSWORD } from '$app/env/private';
import { dev } from '$app/env';

const hash = (text) => createHash('sha256').update(text).digest('hex');
const same = (a, b) => timingSafeEqual(Buffer.from(hash(a)), Buffer.from(hash(b)));

export const session = () => hash(`rapor-session:${APP_PASSWORD}`);
export const checkPassword = (p) => !!APP_PASSWORD && same(p, APP_PASSWORD);
/** Tanpa password hanya diizinkan saat development */
export const allowed = (cookie) =>
	APP_PASSWORD ? !!cookie && same(cookie, session()) : dev;
