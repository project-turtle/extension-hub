import { fail, redirect } from '@sveltejs/kit';
import { field } from '#lib/server/form.ts';
import { submitRepo, SubmitError } from '#lib/server/extensions.ts';
import { RateLimitError } from '#lib/server/github.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals, url }) => ({
	signedIn: !!locals.user,
	repo: url.searchParams.get('repo') ?? ''
});

export const actions: Actions = {
	default: async ({ locals, request }) => {
		if (!locals.user) redirect(303, '/login?redirect=/submit');
		const repo = field(await request.formData(), 'repo');
		let result;
		try {
			result = await submitRepo(repo, locals.user);
		} catch (e) {
			if (e instanceof SubmitError || e instanceof RateLimitError)
				return fail(400, { repo, error: e.message });
			throw e;
		}
		redirect(303, `/extensions/${result.id}`);
	}
};
