// A small GitHub REST client: repos, releases, trees and raw files. The
// server token (GITHUB_TOKEN) is used unless a user's token is given.

import { GITHUB_TOKEN } from '$app/env/private';
import { MAX_ARCHIVE_BYTES } from './package.ts';
import { PACKAGE_SUFFIX } from '#lib/manifest.ts';
import { rawUrl } from './urls.ts';

export { rawUrl };

const API = 'https://api.github.com';

export class GitHubError extends Error {
	constructor(
		message: string,
		public status = 0
	) {
		super(message);
		this.name = 'GitHubError';
	}
}

export class RateLimitError extends GitHubError {
	constructor(public resetAt: number) {
		super(`GitHub's rate limit was reached; try again after ${new Date(resetAt).toISOString()}`);
		this.name = 'RateLimitError';
	}
}

let rateLimitedUntil = 0;

interface GhOptions {
	token?: string;
	etag?: string | null;
	accept?: string;
}

async function gh<T>(
	path: string,
	{ token, etag, accept }: GhOptions = {}
): Promise<{ status: number; data: T | null; etag: string | null }> {
	if (rateLimitedUntil > Date.now()) throw new RateLimitError(rateLimitedUntil);
	const headers: Record<string, string> = {
		Accept: accept ?? 'application/vnd.github+json',
		'X-GitHub-Api-Version': '2022-11-28',
		'User-Agent': 'turtleshell-exthub'
	};
	const auth = token ?? GITHUB_TOKEN;
	if (auth) headers.Authorization = `Bearer ${auth}`;
	if (etag) headers['If-None-Match'] = etag;
	const res = await fetch(`${API}${path}`, { headers });

	const remaining = res.headers.get('x-ratelimit-remaining');
	const reset = parseInt(res.headers.get('x-ratelimit-reset') ?? '', 10);
	if ((res.status === 403 || res.status === 429) && remaining === '0' && reset) {
		rateLimitedUntil = reset * 1000;
		throw new RateLimitError(rateLimitedUntil);
	}
	if (res.status === 304) return { status: 304, data: null, etag: etag ?? null };
	if (res.status === 404) return { status: 404, data: null, etag: null };
	if (!res.ok) throw new GitHubError(`GitHub ${path}: ${res.status} ${res.statusText}`, res.status);
	const data = (
		accept?.includes('raw') || accept?.includes('sha') ? await res.text() : await res.json()
	) as T;
	return { status: res.status, data, etag: res.headers.get('etag') };
}

export interface GhRepo {
	id: number;
	full_name: string;
	html_url: string;
	description: string | null;
	stargazers_count: number;
	archived: boolean;
	disabled?: boolean;
	private: boolean;
	owner: { login: string; avatar_url: string };
	permissions?: { admin: boolean; maintain?: boolean; push: boolean };
}

export interface GhAsset {
	name: string;
	size: number;
	download_count: number;
	browser_download_url: string;
	digest?: string | null;
}

export interface GhRelease {
	id: number;
	tag_name: string;
	name: string | null;
	body: string | null;
	html_url: string;
	draft: boolean;
	prerelease: boolean;
	published_at: string | null;
	assets: GhAsset[];
}

export async function getRepo(fullName: string, token?: string): Promise<GhRepo | null> {
	return (await gh<GhRepo>(`/repos/${fullName}`, { token })).data;
}

/** The release the shell installs (`owner/repo` follows /releases/latest). */
export async function getLatestRelease(fullName: string): Promise<GhRelease | null> {
	return (await gh<GhRelease>(`/repos/${fullName}/releases/latest`)).data;
}

/** Recent releases, with an ETag so an unchanged repo costs nothing (304s are free). */
export async function listReleases(fullName: string, etag?: string | null) {
	return gh<GhRelease[]>(`/repos/${fullName}/releases?per_page=100`, { etag });
}

export function pickAsset(release: GhRelease | null): GhAsset | null {
	return release?.assets.find((a) => a.name.endsWith(PACKAGE_SUFFIX)) ?? null;
}

/** The commit a tag points at, so file URLs never move with the tag. */
export async function resolveCommit(fullName: string, ref: string): Promise<string | null> {
	const { data } = await gh<string>(`/repos/${fullName}/commits/${encodeURIComponent(ref)}`, {
		accept: 'application/vnd.github.sha'
	});
	return data?.trim() || null;
}

/** Every file path in the repo at a commit (null when GitHub truncates the tree). */
export async function listFiles(fullName: string, sha: string): Promise<string[] | null> {
	const { data } = await gh<{ truncated: boolean; tree: { path: string; type: string }[] }>(
		`/repos/${fullName}/git/trees/${sha}?recursive=1`
	);
	if (!data || data.truncated) return null;
	return data.tree.filter((t) => t.type === 'blob').map((t) => t.path);
}

export async function getRawText(fullName: string, sha: string, path: string) {
	const res = await fetch(rawUrl(fullName, sha, path), {
		headers: { 'User-Agent': 'turtleshell-exthub' }
	});
	return res.ok ? res.text() : null;
}

/** The README of a folder (falling back to the repo's), with its path. */
export async function getReadme(
	fullName: string,
	sha: string,
	dir: string
): Promise<{ path: string; text: string } | null> {
	for (const d of dir ? [dir.replace(/\/$/, ''), ''] : ['']) {
		const { data } = await gh<{ path: string; content: string; encoding: string }>(
			`/repos/${fullName}/readme${d ? `/${d}` : ''}?ref=${sha}`
		);
		if (data?.encoding === 'base64')
			return { path: data.path, text: Buffer.from(data.content, 'base64').toString('utf8') };
	}
	return null;
}

/** Downloads a release asset with a size cap, checking GitHub's digest when it has one. */
export async function downloadAsset(asset: GhAsset): Promise<Uint8Array> {
	if (asset.size > MAX_ARCHIVE_BYTES)
		throw new GitHubError(`${asset.name} is larger than ${MAX_ARCHIVE_BYTES / 1048576} MiB`);
	const res = await fetch(asset.browser_download_url, {
		headers: { 'User-Agent': 'turtleshell-exthub' },
		redirect: 'follow'
	});
	if (!res.ok || !res.body)
		throw new GitHubError(`Downloading ${asset.name} failed: ${res.status}`, res.status);
	const chunks: Uint8Array[] = [];
	let total = 0;
	const reader = res.body.getReader();
	for (;;) {
		const { done, value } = await reader.read();
		if (done) break;
		total += value.byteLength;
		if (total > MAX_ARCHIVE_BYTES) {
			await reader.cancel();
			throw new GitHubError(`${asset.name} is larger than ${MAX_ARCHIVE_BYTES / 1048576} MiB`);
		}
		chunks.push(value);
	}
	const bytes = new Uint8Array(total);
	let offset = 0;
	for (const c of chunks) {
		bytes.set(c, offset);
		offset += c.byteLength;
	}
	return bytes;
}
