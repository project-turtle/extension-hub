import { redirect } from '@sveltejs/kit';
import { extensionsByOwner } from '#lib/server/extensions.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	if (!locals.user) redirect(303, '/login?redirect=/dashboard');
	return { extensions: await extensionsByOwner(locals.user.id, { approvedOnly: false }) };
};
