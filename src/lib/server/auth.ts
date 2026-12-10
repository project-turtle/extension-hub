import {
	ORIGIN,
	BETTER_AUTH_SECRET,
	GITHUB_CLIENT_ID,
	GITHUB_CLIENT_SECRET,
	MODERATORS
} from '$app/env/private';

import { betterAuth } from 'better-auth/minimal';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { sveltekitCookies } from 'better-auth/svelte-kit';
import { getRequestEvent } from '$app/server';
import { and, eq } from 'drizzle-orm';
import { db } from '#lib/server/db/index.ts';
import { account } from '#lib/server/db/schema.ts';

// GitHub is the only way in: authors publish on GitHub anyway, and their
// GitHub token proves they can push to the repo they submit.
export const auth = betterAuth({
	baseURL: ORIGIN,
	secret: BETTER_AUTH_SECRET,
	database: drizzleAdapter(db, { provider: 'sqlite' }),
	user: {
		additionalFields: {
			// Not `input: false`: Better Auth then also drops it from
			// mapProfileToUser. Users can't set it themselves because the
			// endpoints that take user input are disabled below.
			githubLogin: { type: 'string', required: false }
		}
	},
	// githubLogin decides who is a moderator, so it may only come from GitHub.
	disabledPaths: ['/update-user', '/sign-up/email'],
	socialProviders: {
		github: {
			clientId: GITHUB_CLIENT_ID,
			clientSecret: GITHUB_CLIENT_SECRET,
			// Logins can change: refresh it on every sign-in.
			overrideUserInfoOnSignIn: true,
			mapProfileToUser: (profile) => ({ githubLogin: profile.login })
		}
	},
	plugins: [
		sveltekitCookies(getRequestEvent) // make sure this is the last plugin in the array
	]
});

export type SessionUser = typeof auth.$Infer.Session.user;

export function isModerator(user: { githubLogin?: string | null } | undefined | null): boolean {
	return !!user?.githubLogin && MODERATORS.includes(user.githubLogin.toLowerCase());
}

/** The user's GitHub access token (to check their repo permissions). GitHub OAuth app tokens don't expire. */
export async function githubTokenFor(userId: string): Promise<string | null> {
	const [row] = await db
		.select({ id: account.id })
		.from(account)
		.where(and(eq(account.userId, userId), eq(account.providerId, 'github')));
	if (!row) return null;
	// GitHub user tokens expire after 8 hours when the OAuth app has
	// "Expire user access tokens" on; this refreshes them when needed.
	try {
		const { accessToken } = await auth.api.getAccessToken({
			body: { accountId: row.id, userId }
		});
		return accessToken ?? null;
	} catch {
		return null;
	}
}
