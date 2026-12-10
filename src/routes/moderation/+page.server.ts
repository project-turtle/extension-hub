import { error, redirect } from '@sveltejs/kit';
import { field } from '#lib/server/form.ts';
import { isModerator } from '#lib/server/auth.ts';
import { moderationQueue, resolveReport } from '#lib/server/extensions.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	if (!locals.user) redirect(303, '/login?redirect=/moderation');
	if (!isModerator(locals.user)) error(403, 'Moderators only');
	return moderationQueue();
};

export const actions: Actions = {
	resolveReport: async ({ locals, request }) => {
		if (!isModerator(locals.user)) error(403);
		await resolveReport(field(await request.formData(), 'id'), locals.user!);
	}
};
