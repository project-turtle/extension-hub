import { error, fail, redirect } from '@sveltejs/kit';
import { field } from '#lib/server/form.ts';
import { eq } from 'drizzle-orm';
import { isModerator } from '#lib/server/auth.ts';
import { db } from '#lib/server/db/index.ts';
import { extension, REPORT_REASONS } from '#lib/server/db/schema.ts';
import {
	addReport,
	canManage,
	getExtensionForViewer,
	moderate,
	setUnlisted,
	type ModerationAction
} from '#lib/server/extensions.ts';
import { syncExtension } from '#lib/server/indexer.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ params, locals }) => {
	const { ext, owner, releases } = await getExtensionForViewer(params.id, locals.user);
	const manage = canManage(ext, locals.user);
	return {
		ext: {
			...ext,
			// Only the owner and moderators see sync internals.
			syncError: manage ? ext.syncError : null,
			warnings: manage ? ext.warnings : [],
			releasesEtag: null
		},
		owner,
		releases,
		canManage: manage,
		isOwner: locals.user?.id === ext.ownerId,
		isModerator: isModerator(locals.user),
		signedIn: !!locals.user
	};
};

async function managed(id: string, user: App.Locals['user']) {
	if (!user) redirect(303, `/login?redirect=/extensions/${id}`);
	const [ext] = await db.select().from(extension).where(eq(extension.id, id));
	if (!ext || !canManage(ext, user)) error(404, 'No such extension');
	return ext;
}

export const actions: Actions = {
	report: async ({ params, locals, request }) => {
		if (!locals.user) redirect(303, `/login?redirect=/extensions/${params.id}`);
		await getExtensionForViewer(params.id, locals.user);
		const form = await request.formData();
		const reason = field(form, 'reason');
		if (!(REPORT_REASONS as readonly string[]).includes(reason))
			return fail(400, { report: 'Pick a reason' });
		await addReport(
			params.id,
			locals.user.id,
			reason as (typeof REPORT_REASONS)[number],
			field(form, 'details')
		);
		return { reported: true };
	},

	refresh: async ({ params, locals }) => {
		const ext = await managed(params.id, locals.user);
		const result = await syncExtension(ext, { force: true });
		return { refreshed: result };
	},

	unlist: async ({ params, locals }) => {
		const ext = await managed(params.id, locals.user);
		if (ext.ownerId !== locals.user!.id) error(403);
		if (ext.status === 'approved') await setUnlisted(ext.id, true);
	},

	relist: async ({ params, locals }) => {
		const ext = await managed(params.id, locals.user);
		if (ext.ownerId !== locals.user!.id) error(403);
		// Only the author's own unlisting can be undone (it goes back to review).
		if (ext.status === 'delisted' && ext.moderationNote === 'Unlisted by the author')
			await setUnlisted(ext.id, false);
	},

	moderate: async ({ params, locals, request }) => {
		if (!isModerator(locals.user)) error(403);
		const form = await request.formData();
		const action = field(form, 'action') as ModerationAction;
		if (!['approve', 'reject', 'delist', 'hold', 'release'].includes(action)) return fail(400);
		const note = field(form, 'note').trim();
		if ((action === 'reject' || action === 'delist') && !note)
			return fail(400, { moderation: 'Give the author a reason' });
		await moderate(params.id, action, locals.user!, note);
		return { moderated: action };
	}
};
