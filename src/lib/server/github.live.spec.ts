// Talks to the real GitHub API: run with LIVE=1 bun run test.
import { describe, expect, it } from 'vitest';
import { getReadme, getRepo, listFiles, resolveCommit } from './github.ts';
import { findExtensionDir } from './indexer.ts';
import { rawUrl } from './urls.ts';
import { renderMarkdown } from './markdown.ts';

const REPO = 'project-turtle/turtle-shell';

describe.skipIf(!process.env.LIVE)('GitHub (live)', () => {
	it('finds an extension folder, its icon and README in a repo', { timeout: 60_000 }, async () => {
		const repo = await getRepo(REPO);
		expect(repo?.full_name).toBe(REPO);
		const sha = await resolveCommit(REPO, 'main');
		expect(sha).toMatch(/^[0-9a-f]{40}$/);
		const files = await listFiles(REPO, sha!);
		expect(files).not.toBeNull();
		const dir = await findExtensionDir(REPO, sha!, files!, 'com.example.pomodoro');
		expect(dir).toBe('examples/pomodoro/');
		const icon = rawUrl(REPO, sha!, `${dir}icons/pomodoro-symbolic.svg`);
		const res = await fetch(icon);
		expect(res.headers.get('content-type')).toBe('image/svg+xml');
		const readme = await getReadme(REPO, sha!, dir!);
		expect(readme?.path).toBe('examples/pomodoro/README.md');
		const html = renderMarkdown(readme!.text, { repo: REPO, sha: sha!, dir: dir! });
		expect(html).toContain('<h1>Pomodoro Timer');
		console.log({ sha, dir, icon });
	});
});
