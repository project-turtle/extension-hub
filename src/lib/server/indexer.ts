// Turns a GitHub repo into a listing: the latest release's .turtle-ext is
// downloaded and checked like the shell would, and its icon, screenshots and
// README are found in the repo at the release's commit so they load straight
// from GitHub. Used by submissions, "Refresh now" and the scheduled sync.
//
// Every release records the extension API its manifest.json needs (read
// from the repo at its tag, once), so a page can say which releases run on
// which Turtle Shell. The shell itself installs the newest one it runs.

import { and, asc, eq, inArray, isNull, lt, or } from 'drizzle-orm';
import { db } from './db/index.ts';
import { extension, release } from './db/schema.ts';
import {
	downloadAsset,
	getLatestRelease,
	getRawText,
	getReadme,
	getRepo,
	listFiles,
	listReleases,
	pickAsset,
	rawUrl,
	resolveCommit,
	type GhRelease,
	type GhRepo
} from './github.ts';
import { renderMarkdown } from './markdown.ts';
import { inspectPackage, PackageError } from './package.ts';
import { formatApiVersion, type Manifest } from '#lib/manifest.ts';

// Older releases whose manifest is read per sync (the rest wait for the next).
const MAX_API_LOOKUPS = 20;

export class ListingError extends Error {
	constructor(message: string) {
		super(message);
		this.name = 'ListingError';
	}
}

export interface Listing {
	repo: GhRepo;
	manifest: Manifest;
	warnings: string[];
	fields: Omit<
		typeof extension.$inferInsert,
		'id' | 'ownerId' | 'githubRepoId' | 'status' | 'submittedAt'
	>;
	releases: Omit<typeof release.$inferInsert, 'extensionId'>[];
}

const dirname = (path: string) =>
	path.includes('/') ? path.slice(0, path.lastIndexOf('/') + 1) : '';

/**
 * Where the extension folder is in the repo: the folder of the manifest.json
 * with this id (the package's root may be a built copy of it).
 */
export async function findExtensionDir(
	repo: string,
	sha: string,
	files: string[],
	id: string
): Promise<string | null> {
	const candidates = files
		.filter(
			(p) => (p === 'manifest.json' || p.endsWith('/manifest.json')) && !p.includes('node_modules/')
		)
		.sort((a, b) => a.split('/').length - b.split('/').length)
		.slice(0, 10);
	for (const path of candidates) {
		try {
			const json: unknown = JSON.parse((await getRawText(repo, sha, path)) ?? 'null');
			if ((json as { id?: unknown } | null)?.id === id) return dirname(path);
		} catch {
			// Not a Turtle manifest.
		}
	}
	return null;
}

function releaseRows(releases: GhRelease[]) {
	return releases
		.filter((r) => !r.draft)
		.map((r) => {
			const asset = pickAsset(r);
			return {
				tag: r.tag_name,
				name: r.name,
				notesHtml: r.body ? renderMarkdown(r.body) : '',
				url: r.html_url,
				prerelease: r.prerelease,
				publishedAt: r.published_at ? new Date(r.published_at) : null,
				assetUrl: asset?.browser_download_url ?? null,
				assetSize: asset?.size ?? null,
				sha256: asset?.digest?.startsWith('sha256:') ? asset.digest.slice(7) : null,
				downloads: asset?.download_count ?? 0,
				apiVersion: null as string | null
			};
		});
}

/**
 * Fills in each release's API version: the latest's from its package, the
 * ones already known, else its manifest.json at its tag (raw files don't
 * count against GitHub's API rate limit).
 */
async function fillApiVersions(
	repo: string,
	rows: ReturnType<typeof releaseRows>,
	{
		dir,
		latest,
		known
	}: { dir: string; latest: { tag: string; apiVersion: string }; known: Map<string, string> }
) {
	let lookups = 0;
	for (const row of rows) {
		if (row.tag === latest.tag) row.apiVersion = latest.apiVersion;
		else if (known.has(row.tag)) row.apiVersion = known.get(row.tag) ?? null;
		else if (row.assetUrl && lookups < MAX_API_LOOKUPS) {
			lookups++;
			try {
				const json: unknown = JSON.parse(
					(await getRawText(repo, row.tag, `${dir}manifest.json`)) ?? 'null'
				);
				row.apiVersion = formatApiVersion((json as { apiVersion?: unknown } | null)?.apiVersion);
			} catch {
				// Not there, or not JSON: unknown.
			}
		}
	}
}

/** The API versions already recorded for an extension's releases. */
export async function knownApiVersions(extensionId: string): Promise<Map<string, string>> {
	const rows = await db
		.select({ tag: release.tag, apiVersion: release.apiVersion })
		.from(release)
		.where(eq(release.extensionId, extensionId));
	return new Map(
		rows.flatMap((r) => (r.apiVersion ? [[r.tag, r.apiVersion] as [string, string]] : []))
	);
}

const totalDownloads = (rows: { downloads: number }[]) => rows.reduce((n, r) => n + r.downloads, 0);

/** Builds a listing from the repo's latest release. Throws ListingError for the author. */
export async function buildListing(
	repo: GhRepo,
	{ known = new Map<string, string>() } = {}
): Promise<Listing> {
	if (repo.private) throw new ListingError('The repository is private');
	const latest = await getLatestRelease(repo.full_name);
	if (!latest) throw new ListingError('The repository has no published release yet');
	const asset = pickAsset(latest);
	if (!asset)
		throw new ListingError(
			`The latest release (${latest.tag_name}) has no .turtle-ext file attached`
		);

	let pkg;
	try {
		pkg = await inspectPackage(await downloadAsset(asset));
	} catch (e) {
		if (e instanceof PackageError) throw new ListingError(`${asset.name}: ${e.message}`);
		throw e;
	}
	if (asset.digest?.startsWith('sha256:') && asset.digest.slice(7) !== pkg.sha256)
		throw new ListingError(`${asset.name} doesn't match the SHA-256 GitHub publishes for it`);
	const { manifest } = pkg;
	const warnings = [...pkg.warnings];

	const sha = (await resolveCommit(repo.full_name, latest.tag_name)) ?? latest.tag_name;
	const files = await listFiles(repo.full_name, sha);
	const dir = files ? await findExtensionDir(repo.full_name, sha, files, manifest.id) : null;
	if (dir === null)
		warnings.push(
			`No manifest.json with the id ${manifest.id} in the repository at ${latest.tag_name}: the icon and screenshots can't be shown`
		);
	const inRepo = (path: string) => dir !== null && !!files?.includes(dir + path);

	let iconUrl: string | null = null;
	if (manifest.icon) {
		if (inRepo(manifest.icon)) iconUrl = rawUrl(repo.full_name, sha, dir + manifest.icon);
		else if (dir !== null)
			warnings.push(`The icon ${manifest.icon} isn't committed next to manifest.json`);
	}
	const screenshots: string[] = [];
	for (const s of manifest.screenshots) {
		if (inRepo(s)) screenshots.push(rawUrl(repo.full_name, sha, dir + s));
		else if (dir !== null) warnings.push(`The screenshot ${s} isn't in the repository`);
	}

	const readme = await getReadme(repo.full_name, sha, dir ?? '');
	const readmeHtml = readme
		? renderMarkdown(readme.text, { repo: repo.full_name, sha, dir: dirname(readme.path) })
		: '';

	const { data: all } = await listReleases(repo.full_name);
	const releases = releaseRows(all ?? [latest]);
	await fillApiVersions(repo.full_name, releases, {
		dir: dir ?? '',
		latest: { tag: latest.tag_name, apiVersion: manifest.apiVersion },
		known
	});

	return {
		repo,
		manifest,
		warnings,
		releases,
		fields: {
			repo: repo.full_name,
			name: manifest.name,
			description: manifest.description || repo.description || '',
			author: manifest.author,
			license: manifest.license,
			homepage: manifest.homepage,
			version: manifest.version,
			apiVersion: manifest.apiVersion,
			compatible: manifest.compatible,
			categories: manifest.categories,
			iconUrl,
			iconSymbolic: !!manifest.icon && /-symbolic\.svg$/i.test(manifest.icon),
			screenshots,
			readmeHtml,
			releaseTag: latest.tag_name,
			releaseUrl: latest.html_url,
			commitSha: sha,
			assetUrl: asset.browser_download_url,
			assetSize: asset.size,
			sha256: pkg.sha256,
			publishedAt: latest.published_at ? new Date(latest.published_at) : null,
			stars: repo.stargazers_count,
			downloads: totalDownloads(releases),
			warnings,
			searchText: [
				manifest.name,
				manifest.id,
				manifest.description,
				manifest.author,
				repo.full_name
			]
				.join(' ')
				.toLowerCase(),
			lastSyncedAt: new Date(),
			syncError: null
		}
	};
}

type ExtensionRow = typeof extension.$inferSelect;

/**
 * Brings one listed extension up to date. Cheap when nothing changed: the
 * releases list is fetched with its ETag (a 304 doesn't count against
 * GitHub's rate limit).
 */
export async function syncExtension(ext: ExtensionRow, { force = false } = {}): Promise<string> {
	try {
		const repo = await getRepo(ext.repo);
		if (!repo || repo.id !== ext.githubRepoId)
			throw new ListingError('The repository is gone (deleted, private, or replaced)');

		const res = await listReleases(repo.full_name, force ? null : ext.releasesEtag);
		if (res.status === 304) {
			await db
				.update(extension)
				.set({
					stars: repo.stargazers_count,
					repo: repo.full_name,
					lastSyncedAt: new Date(),
					syncError: null
				})
				.where(eq(extension.id, ext.id));
			return 'unchanged';
		}
		const rows = releaseRows(res.data ?? []);
		const latest = await getLatestRelease(repo.full_name);
		const newRelease = !!latest && latest.tag_name !== ext.releaseTag;

		if ((newRelease || force) && !ext.holdUpdates) {
			const listing = await buildListing(repo, { known: await knownApiVersions(ext.id) });
			if (listing.manifest.id !== ext.id)
				throw new ListingError(
					`The latest release holds ${listing.manifest.id}, not ${ext.id}: an extension's id can't change`
				);
			await db
				.update(extension)
				.set({ ...listing.fields, releasesEtag: res.etag })
				.where(eq(extension.id, ext.id));
			await replaceReleases(ext.id, listing.releases);
			return newRelease ? `updated to ${listing.fields.releaseTag}` : 'refreshed';
		}

		await db
			.update(extension)
			.set({
				repo: repo.full_name,
				stars: repo.stargazers_count,
				downloads: totalDownloads(rows),
				releasesEtag: res.etag,
				lastSyncedAt: new Date(),
				syncError: newRelease ? 'A new release is waiting: updates are held by a moderator' : null
			})
			.where(eq(extension.id, ext.id));
		await replaceReleases(ext.id, rows);
		return newRelease ? 'held' : 'counts updated';
	} catch (e) {
		const message = e instanceof Error ? e.message : String(e);
		await db
			.update(extension)
			.set({ lastSyncedAt: new Date(), syncError: message })
			.where(eq(extension.id, ext.id));
		if (e instanceof ListingError) return `error: ${message}`;
		throw e;
	}
}

/**
 * Replaces the stored releases with what GitHub lists now (keeping the API
 * versions already known for rows that don't say).
 */
export async function replaceReleases(extensionId: string, rows: Listing['releases']) {
	const known = await knownApiVersions(extensionId);
	await db.batch([
		db.delete(release).where(eq(release.extensionId, extensionId)),
		...rows.map((r) =>
			db
				.insert(release)
				.values({ ...r, apiVersion: r.apiVersion ?? known.get(r.tag) ?? null, extensionId })
		)
	]);
}

/** Syncs the least recently synced extensions until the time budget runs out. */
export async function syncDue({ budgetMs = 50_000, concurrency = 6, staleMs = 6 * 3600_000 } = {}) {
	const started = Date.now();
	const due = await db
		.select()
		.from(extension)
		.where(
			and(
				inArray(extension.status, ['approved', 'pending']),
				or(isNull(extension.lastSyncedAt), lt(extension.lastSyncedAt, new Date(started - staleMs)))
			)
		)
		.orderBy(asc(extension.lastSyncedAt));
	const results: Record<string, string> = {};
	let next = 0;
	const worker = async () => {
		while (next < due.length && Date.now() - started < budgetMs) {
			const ext = due[next++];
			try {
				results[ext.id] = await syncExtension(ext);
			} catch (e) {
				results[ext.id] = `failed: ${(e as Error).message}`;
				if ((e as Error).name === 'RateLimitError') return;
			}
		}
	};
	await Promise.all(Array.from({ length: concurrency }, worker));
	return {
		checked: Object.keys(results).length,
		remaining: due.length - Object.keys(results).length,
		results
	};
}
