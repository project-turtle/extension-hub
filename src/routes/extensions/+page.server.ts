import { searchExtensions, SORTS, type Sort } from '#lib/server/extensions.ts';
import { CATEGORIES } from '#lib/manifest.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ url }) => {
	const q = (url.searchParams.get('q') ?? '').slice(0, 100);
	const categoryParam = url.searchParams.get('category');
	const category = CATEGORIES.some((c) => c.id === categoryParam) ? categoryParam! : undefined;
	const sortParam = url.searchParams.get('sort') ?? 'updated';
	const sort = (sortParam in SORTS ? sortParam : 'updated') as Sort;
	const compatibleOnly = url.searchParams.get('compatible') === '1';
	const page = Math.max(1, parseInt(url.searchParams.get('page') ?? '1', 10) || 1);

	const result = await searchExtensions({ q, category, sort, compatibleOnly, page });
	return {
		...result,
		q,
		category: category ?? '',
		sort,
		compatibleOnly,
		sorts: Object.entries(SORTS).map(([value, s]) => ({ value, label: s.label }))
	};
};
