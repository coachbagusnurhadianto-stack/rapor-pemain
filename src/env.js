import { defineEnvVars } from '@sveltejs/kit/env';

const optional = (value) => value ?? '';

export const variables = defineEnvVars({
	TURSO_DATABASE_URL: { schema: optional },
	TURSO_AUTH_TOKEN: { schema: optional },
	APP_USERNAME: { schema: optional },
	APP_PASSWORD: { schema: optional }
});
