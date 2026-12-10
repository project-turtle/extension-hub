import { isModerator } from '#lib/server/auth.ts';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = ({ locals }) => ({
	user: locals.user
		? {
				name: locals.user.name,
				image: locals.user.image ?? null,
				githubLogin: locals.user.githubLogin ?? null,
				isModerator: isModerator(locals.user)
			}
		: null
});
