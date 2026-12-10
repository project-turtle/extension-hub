// Reading, submitting and moderating extensions.

import { and, asc, count, desc, eq, sql, type SQL } from 'drizzle-orm';
import { error } from '@sveltejs/kit';
import { db } from './db/index.ts';
import { extension, release, report, user, type Status } from './db/schema.ts';
import { githubTokenFor, isModerator } from './auth.ts';
import { getRepo } from './github.ts';
import { buildListing, ListingError, replaceReleases, syncExtension } from './indexer.ts';
import { parseRepo } from '#lib/manifest.ts';

type Viewer = { id: string; githubLogin?: string | null } | undefined | null;
export type ExtensionRow = typeof extension.$inferSelect;

/** Fields for cards and lists (no README). */
export const cardColumns = {
	id: extension.id,
	name: extension.name,
	description: extension.description,
	author: extension.author,
	version: extension.version,
	compatible: extension.compatible,
	categories: extension.categories,
	iconUrl: extension.iconUrl,
	iconSymbolic: extension.iconSymbolic,
	stars: extension.stars,
	downloads: extension.downloads,
	publishedAt: extension.publishedAt,
	status: extension.status,
	repo: extension.repo
};
export type ExtensionCard = { [K in keyof typeof cardColumns]: ExtensionRow[K] };

export const SORTS = {
	updated: { label: 'Recently updated', order: desc(extension.publishedAt) },
	new: { label: 'Newest', order: desc(extension.approvedAt) },
	downloads: { label: 'Most downloaded', order: desc(extension.downloads) },
	stars: { label: 'Most stars', order: desc(extension.stars) },
	name: { label: 'Name', order: asc(extension.name) }
} as const;
export type Sort = keyof typeof SORTS;

const escapeLike = (s: string) => s.replace(/[\\%_]/g, (c) => `\\${c}`);

export interface SearchParams {
	q?: string;
	category?: string;
	sort?: Sort;
	compatibleOnly?: boolean;
	page?: number;
	perPage?: number;
}

/** Approved extensions matching a search. Plain LIKE: fine at this scale. */
export async function searchExtensions({
	q = '',
	category,
	sort = 'updated',
	compatibleOnly = false,
	page = 1,
	perPage = 24
}: SearchParams) {
	const where: SQL[] = [eq(extension.status, 'approved')];
	for (const word of q.toLowerCase().split(/\s+/).filter(Boolean).slice(0, 8))
		where.push(sql`${extension.searchText} LIKE ${`%${escapeLike(word)}%`} ESCAPE '\\'`);
	if (category)
		where.push(
			sql`EXISTS (SELECT 1 FROM json_each(${extension.categories}) WHERE json_each.value = ${category})`
		);
	if (compatibleOnly) where.push(eq(extension.compatible, true));
	const filter = and(...where);

	const [items, [{ total }]] = await Promise.all([
		db
			.select(cardColumns)
			.from(extension)
			.where(filter)
			.orderBy(SORTS[sort].order, asc(extension.name))
			.limit(perPage)
			.offset((page - 1) * perPage),
		db.select({ total: count() }).from(extension).where(filter)
	]);
	return { items, total, page, pages: Math.max(1, Math.ceil(total / perPage)) };
}

export function canManage(ext: Pick<ExtensionRow, 'ownerId'>, viewer: Viewer) {
	return !!viewer && (viewer.id === ext.ownerId || isModerator(viewer));
}

/** An extension page: approved ones for everyone, the rest for its owner and moderators. */
export async function getExtensionForViewer(id: string, viewer: Viewer) {
	const [row] = await db
		.select({
			ext: extension,
			owner: { login: user.githubLogin, name: user.name, image: user.image }
		})
		.from(extension)
		.innerJoin(user, eq(user.id, extension.ownerId))
		.where(eq(extension.id, id));
	if (!row || (row.ext.status !== 'approved' && !canManage(row.ext, viewer)))
		error(404, 'No such extension');
	const releases = await db
		.select()
		.from(release)
		.where(eq(release.extensionId, id))
		.orderBy(desc(release.publishedAt));
	return { ...row, releases };
}

export async function extensionsByOwner(ownerId: string, { approvedOnly = true } = {}) {
	return db
		.select({
			...cardColumns,
			syncError: extension.syncError,
			moderationNote: extension.moderationNote,
			warnings: extension.warnings,
			lastSyncedAt: extension.lastSyncedAt
		})
		.from(extension)
		.where(
			approvedOnly
				? and(eq(extension.ownerId, ownerId), eq(extension.status, 'approved'))
				: eq(extension.ownerId, ownerId)
		)
		.orderBy(asc(extension.name));
}

export class SubmitError extends Error {}

/**
 * Submits a repo for review. The submitter must be able to push to it
 * (checked with their own GitHub token), and its manifest id must be free.
 */
export async function submitRepo(input: string, submitter: { id: string }) {
	const name = parseRepo(input);
	if (!name) throw new SubmitError('Enter a repository like owner/repo');
	const token = await githubTokenFor(submitter.id);
	if (!token) throw new SubmitError('Sign in with GitHub again, then retry');
	const repo = await getRepo(name, token);
	if (!repo) throw new SubmitError(`${name} wasn't found (only public repositories can be listed)`);
	const p = repo.permissions;
	if (!p || !(p.admin || p.maintain || p.push))
		throw new SubmitError(`You need push access to ${repo.full_name} to submit it`);

	const [existing] = await db.select().from(extension).where(eq(extension.githubRepoId, repo.id));
	if (existing && !(existing.status === 'rejected' && existing.ownerId === submitter.id))
		throw new SubmitError(
			existing.ownerId === submitter.id
				? `${repo.full_name} is already submitted (${existing.status})`
				: `${repo.full_name} is already listed by someone else`
		);

	let listing;
	try {
		listing = await buildListing(repo);
	} catch (e) {
		if (e instanceof ListingError) throw new SubmitError(e.message);
		throw e;
	}
	const id = listing.manifest.id;
	const [claimed] = await db
		.select({ repo: extension.repo, githubRepoId: extension.githubRepoId })
		.from(extension)
		.where(eq(extension.id, id));
	if (claimed && claimed.githubRepoId !== repo.id)
		throw new SubmitError(`The id ${id} is already used by ${claimed.repo}`);

	const values = {
		...listing.fields,
		id,
		githubRepoId: repo.id,
		ownerId: submitter.id,
		status: 'pending' as Status,
		moderationNote: null,
		submittedAt: new Date()
	};
	if (existing) {
		// A rejected listing comes back for review; its id may have changed.
		await db.delete(extension).where(eq(extension.id, existing.id));
	}
	await db.insert(extension).values(values);
	await replaceReleases(id, listing.releases);
	return { id, warnings: listing.warnings };
}

export type ModerationAction = 'approve' | 'reject' | 'delist' | 'hold' | 'release';

export async function moderate(
	id: string,
	action: ModerationAction,
	moderator: { githubLogin?: string | null },
	note = ''
) {
	const reviewed = { reviewedBy: moderator.githubLogin ?? null, reviewedAt: new Date() };
	const set: Partial<ExtensionRow> =
		action === 'approve'
			? { status: 'approved', moderationNote: null, approvedAt: new Date(), ...reviewed }
			: action === 'reject'
				? { status: 'rejected', moderationNote: note || 'Rejected', ...reviewed }
				: action === 'delist'
					? { status: 'delisted', moderationNote: note || 'Delisted by a moderator', ...reviewed }
					: { holdUpdates: action === 'hold' };
	if (action === 'approve') {
		// Keep the first approval date when relisting.
		const [row] = await db
			.select({ approvedAt: extension.approvedAt })
			.from(extension)
			.where(eq(extension.id, id));
		if (row?.approvedAt) delete set.approvedAt;
	}
	await db.update(extension).set(set).where(eq(extension.id, id));
	if (action === 'release') {
		const [row] = await db.select().from(extension).where(eq(extension.id, id));
		if (row) await syncExtension(row, { force: true });
	}
}

/** The author takes their listing down; listing it again goes through review. */
export async function setUnlisted(id: string, unlisted: boolean) {
	await db
		.update(extension)
		.set(
			unlisted
				? { status: 'delisted', moderationNote: 'Unlisted by the author' }
				: { status: 'pending', moderationNote: null }
		)
		.where(eq(extension.id, id));
}

export async function moderationQueue() {
	const [pending, reports, problems] = await Promise.all([
		db
			.select({
				...cardColumns,
				submittedAt: extension.submittedAt,
				warnings: extension.warnings,
				owner: user.githubLogin
			})
			.from(extension)
			.innerJoin(user, eq(user.id, extension.ownerId))
			.where(eq(extension.status, 'pending'))
			.orderBy(asc(extension.submittedAt)),
		db
			.select({
				id: report.id,
				reason: report.reason,
				details: report.details,
				createdAt: report.createdAt,
				extensionId: report.extensionId,
				extensionName: extension.name,
				reporter: user.githubLogin
			})
			.from(report)
			.innerJoin(extension, eq(extension.id, report.extensionId))
			.innerJoin(user, eq(user.id, report.userId))
			.where(sql`${report.resolvedAt} IS NULL`)
			.orderBy(asc(report.createdAt)),
		db
			.select({
				...cardColumns,
				syncError: extension.syncError,
				holdUpdates: extension.holdUpdates
			})
			.from(extension)
			.where(
				and(
					eq(extension.status, 'approved'),
					sql`(${extension.syncError} IS NOT NULL OR ${extension.holdUpdates} = 1)`
				)
			)
	]);
	return { pending, reports, problems };
}

export async function addReport(
	extensionId: string,
	userId: string,
	reason: (typeof report.$inferInsert)['reason'],
	details: string
) {
	await db.insert(report).values({
		extensionId,
		userId,
		reason,
		details: details.slice(0, 2000),
		createdAt: new Date()
	});
}

export async function resolveReport(id: string, moderator: { githubLogin?: string | null }) {
	await db
		.update(report)
		.set({ resolvedAt: new Date(), resolvedBy: moderator.githubLogin ?? null })
		.where(eq(report.id, id));
}
