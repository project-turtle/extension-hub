import { fail, redirect } from '@sveltejs/kit';
import { field } from '#lib/server/form.ts';
import { auth } from '#lib/server/auth.ts';
import type { Actions, PageServerLoad } from './$types';

// Only same-site paths, never another origin.
const safePath = (p: string | null) => (p && /^\/(?![/\\])/.test(p) ? p : '/');

export const load: PageServerLoad = ({ locals, url }) => {
	if (locals.user) redirect(302, safePath(url.searchParams.get('redirect')));
	return { redirect: safePath(url.searchParams.get('redirect')) };
};

export const actions: Actions = {
	signIn: async ({ request }) => {
		const form = await request.formData();
		const result = await auth.api.signInSocial({
			body: { provider: 'github', callbackURL: safePath(field(form, 'redirect')) }
		});
		if (result.url) redirect(302, result.url, { external: true });
		return fail(400, { message: 'Signing in with GitHub failed' });
	},
	signOut: async ({ request }) => {
		await auth.api.signOut({ headers: request.headers });
		redirect(303, '/');
	}
};
