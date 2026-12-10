// Public, read-only JSON index (approved extensions only). Meant for tools
// and, later, browsing from Turtle Settings.

import { json } from '@sveltejs/kit';
import { CATEGORIES } from '#lib/manifest.ts';
import { searchExtensions, SORTS, type Sort } from '#lib/server/extensions.ts';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ url, setHeaders }) => {
	const sort = url.searchParams.get('sort') ?? 'updated';
	const category = url.searchParams.get('category');
	const result = await searchExtensions({
		q: (url.searchParams.get('q') ?? '').slice(0, 100),
		category: CATEGORIES.some((c) => c.id === category) ? category! : undefined,
		sort: (sort in SORTS ? sort : 'updated') as Sort,
		compatibleOnly: url.searchParams.get('compatible') === '1',
		page: Math.max(1, parseInt(url.searchParams.get('page') ?? '1', 10) || 1),
		perPage: 50
	});
	setHeaders({ 'cache-control': 'public, max-age=60, s-maxage=300, stale-while-revalidate=3600' });
	return json({
		...result,
		items: result.items.map(({ status: _status, ...e }) => ({
			...e,
			install: `github:${e.repo}`,
			url: `${url.origin}/extensions/${e.id}`
		}))
	});
};
