import { searchExtensions } from '#lib/server/extensions.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async () => {
	const [updated, newest, popular] = await Promise.all([
		searchExtensions({ sort: 'updated', perPage: 6 }),
		searchExtensions({ sort: 'new', perPage: 6 }),
		searchExtensions({ sort: 'downloads', perPage: 6 })
	]);
	return {
		total: updated.total,
		updated: updated.items,
		newest: newest.items,
		popular: popular.items
	};
};
