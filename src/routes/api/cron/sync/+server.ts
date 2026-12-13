// Brings listed extensions up to date with GitHub. A Vercel Schedule calls it
// (vercel.json) with `Authorization: Bearer $CRON_SECRET`; self-hosted, call
// it from a systemd timer or crontab:
//   curl -fsS -H "Authorization: Bearer $CRON_SECRET" https://host/api/cron/sync

import { error, json } from '@sveltejs/kit';
import { CRON_SECRET } from '$app/env/private';
import { syncDue } from '#lib/server/indexer.ts';
import type { RequestHandler } from './$types';

export const config = { maxDuration: 300 };

export const GET: RequestHandler = async ({ request }) => {
	if (!CRON_SECRET || request.headers.get('authorization') !== `Bearer ${CRON_SECRET}`)
		error(401, 'Unauthorized');
	return json(await syncDue({ budgetMs: 240_000 }));
};
