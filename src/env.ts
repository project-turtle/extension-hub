import { defineEnvVars } from '@sveltejs/kit/env';

const optional = (value: string | undefined) => value || undefined;

export const variables = defineEnvVars({
	DATABASE_URL: {
		description:
			'libSQL URL: `file:local.db` (local / self-hosted) or `libsql://<db>.turso.io` (Turso).'
	},
	DATABASE_AUTH_TOKEN: {
		description: 'Turso auth token. Leave empty for a local file.',
		schema: optional
	},
	ORIGIN: {
		description: 'The app origin (base URL), e.g. `http://localhost:5173`.'
	},
	BETTER_AUTH_SECRET: {
		description:
			'Secret used to sign sessions. For production use 32+ characters generated with high entropy.'
	},
	GITHUB_CLIENT_ID: { description: 'GitHub OAuth app client ID (sign in with GitHub).' },
	GITHUB_CLIENT_SECRET: { description: 'GitHub OAuth app client secret.' },
	GITHUB_TOKEN: {
		description:
			'Server token for reading public repos and releases (a fine-grained PAT with no extra permissions). Without it GitHub allows 60 requests an hour.',
		schema: optional
	},
	CRON_SECRET: {
		description:
			'Bearer token /api/cron/sync requires. Vercel Schedules send it automatically when set in the project.',
		schema: optional
	},
	MODERATORS: {
		description: 'Comma-separated GitHub logins that can use the moderation queue.',
		schema: (value) =>
			(value ?? '')
				.split(',')
				.map((s) => s.trim().toLowerCase())
				.filter(Boolean)
	}
});
