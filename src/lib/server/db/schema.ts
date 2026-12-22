import { index, integer, primaryKey, sqliteTable, text } from 'drizzle-orm/sqlite-core';
import { user } from './auth.schema.ts';

export const STATUSES = ['pending', 'approved', 'rejected', 'delisted'] as const;
export type Status = (typeof STATUSES)[number];

const timestamp = (name: string) => integer(name, { mode: 'timestamp_ms' });

/**
 * One listed extension = one GitHub repo. `id` is the manifest id, claimed by
 * the repo on submission. Listing fields mirror the repo's latest release:
 * the repo is the single source of truth, the site only caches it.
 */
export const extension = sqliteTable(
	'extension',
	{
		id: text('id').primaryKey(),
		githubRepoId: integer('github_repo_id').notNull().unique(),
		repo: text('repo').notNull(), // owner/name, updated when the repo is renamed
		ownerId: text('owner_id')
			.notNull()
			.references(() => user.id),

		// Moderation. New listings are pending (hidden) until approved;
		// later releases are indexed without review unless updates are held.
		status: text('status', { enum: STATUSES }).notNull().default('pending'),
		moderationNote: text('moderation_note'),
		reviewedBy: text('reviewed_by'),
		reviewedAt: timestamp('reviewed_at'),
		holdUpdates: integer('hold_updates', { mode: 'boolean' }).notNull().default(false),

		// From manifest.json of the latest release.
		name: text('name').notNull(),
		description: text('description').notNull().default(''),
		author: text('author').notNull().default(''),
		license: text('license').notNull().default(''),
		homepage: text('homepage').notNull().default(''),
		version: text('version').notNull(),
		apiVersion: text('api_version').notNull(), // "1.1" (major.minor)
		compatible: integer('compatible', { mode: 'boolean' }).notNull(),
		categories: text('categories', { mode: 'json' }).$type<string[]>().notNull().default([]),

		// Loaded from GitHub (raw.githubusercontent.com at commitSha).
		iconUrl: text('icon_url'),
		iconSymbolic: integer('icon_symbolic', { mode: 'boolean' }).notNull().default(false),
		screenshots: text('screenshots', { mode: 'json' }).$type<string[]>().notNull().default([]),
		readmeHtml: text('readme_html').notNull().default(''),

		// The release.
		releaseTag: text('release_tag').notNull(),
		releaseUrl: text('release_url').notNull(),
		commitSha: text('commit_sha'),
		assetUrl: text('asset_url').notNull(),
		assetSize: integer('asset_size').notNull(),
		sha256: text('sha256').notNull(),
		publishedAt: timestamp('published_at'),

		stars: integer('stars').notNull().default(0),
		downloads: integer('downloads').notNull().default(0),
		warnings: text('warnings', { mode: 'json' }).$type<string[]>().notNull().default([]),
		// Lowercased name/id/description/author for search.
		searchText: text('search_text').notNull().default(''),

		submittedAt: timestamp('submitted_at').notNull(),
		approvedAt: timestamp('approved_at'),
		lastSyncedAt: timestamp('last_synced_at'),
		syncError: text('sync_error'),
		releasesEtag: text('releases_etag')
	},
	(t) => [
		index('extension_status_idx').on(t.status),
		index('extension_owner_idx').on(t.ownerId),
		index('extension_synced_idx').on(t.lastSyncedAt)
	]
);

/** Releases of an extension (light: only the latest package is downloaded and checked). */
export const release = sqliteTable(
	'release',
	{
		extensionId: text('extension_id')
			.notNull()
			.references(() => extension.id, { onDelete: 'cascade' }),
		tag: text('tag').notNull(),
		name: text('name'),
		notesHtml: text('notes_html').notNull().default(''),
		url: text('url').notNull(),
		prerelease: integer('prerelease', { mode: 'boolean' }).notNull().default(false),
		publishedAt: timestamp('published_at'),
		assetUrl: text('asset_url'),
		assetSize: integer('asset_size'),
		sha256: text('sha256'),
		downloads: integer('downloads').notNull().default(0),
		// The extension API its manifest.json needs ("1.1"); null when unknown.
		apiVersion: text('api_version')
	},
	(t) => [primaryKey({ columns: [t.extensionId, t.tag] })]
);

export const REPORT_REASONS = [
	'malicious',
	'broken',
	'impersonation',
	'inappropriate',
	'other'
] as const;

export const report = sqliteTable('report', {
	id: text('id')
		.primaryKey()
		.$defaultFn(() => crypto.randomUUID()),
	extensionId: text('extension_id')
		.notNull()
		.references(() => extension.id, { onDelete: 'cascade' }),
	userId: text('user_id')
		.notNull()
		.references(() => user.id),
	reason: text('reason', { enum: REPORT_REASONS }).notNull(),
	details: text('details').notNull().default(''),
	createdAt: timestamp('created_at').notNull(),
	resolvedAt: timestamp('resolved_at'),
	resolvedBy: text('resolved_by')
});

export * from './auth.schema.ts';
