import { json } from '@sveltejs/kit';
import { getExtensionForViewer } from '#lib/server/extensions.ts';
import { SHELL_API_VERSION, newestRunnable } from '#lib/manifest.ts';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ params, url, setHeaders }) => {
	// No viewer: only approved extensions (404 otherwise).
	const { ext, owner, releases } = await getExtensionForViewer(params.id, null);
	setHeaders({ 'cache-control': 'public, max-age=60, s-maxage=300, stale-while-revalidate=3600' });
	return json({
		id: ext.id,
		name: ext.name,
		description: ext.description,
		author: ext.author,
		owner: owner.login,
		repo: ext.repo,
		license: ext.license,
		homepage: ext.homepage,
		version: ext.version,
		apiVersion: ext.apiVersion,
		compatible: ext.compatible,
		categories: ext.categories,
		iconUrl: ext.iconUrl,
		iconSymbolic: ext.iconSymbolic,
		screenshots: ext.screenshots,
		stars: ext.stars,
		downloads: ext.downloads,
		release: {
			tag: ext.releaseTag,
			url: ext.releaseUrl,
			publishedAt: ext.publishedAt,
			assetUrl: ext.assetUrl,
			assetSize: ext.assetSize,
			sha256: ext.sha256
		},
		// The newest release Turtle Shell (API shellApiVersion) runs: the
		// latest, or an older one when the latest needs a newer API.
		shellApiVersion: SHELL_API_VERSION,
		runnableTag: newestRunnable(releases)?.tag ?? null,
		install: `github:${ext.repo}`,
		url: `${url.origin}/extensions/${ext.id}`,
		releases: releases.map(({ notesHtml: _n, extensionId: _e, ...r }) => r)
	});
};
