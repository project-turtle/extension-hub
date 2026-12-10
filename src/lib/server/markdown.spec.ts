import { describe, expect, it } from 'vitest';
import { renderMarkdown } from './markdown.ts';

const ctx = { repo: 'owner/repo', sha: 'abc123', dir: 'ext/' };

describe('renderMarkdown', () => {
	it('points relative images at raw.githubusercontent.com at the commit', () => {
		const html = renderMarkdown('![shot](docs/shot.png)', ctx);
		expect(html).toContain(
			'src="https://raw.githubusercontent.com/owner/repo/abc123/ext/docs/shot.png"'
		);
	});

	it('resolves ../ and root-relative paths', () => {
		expect(renderMarkdown('![a](../a.png)', ctx)).toContain('/abc123/a.png"');
		expect(renderMarkdown('![a](/b.png)', ctx)).toContain('/abc123/b.png"');
		expect(renderMarkdown('![a](../../x.png)', ctx)).not.toContain('x.png');
	});

	it('points relative links at the file on GitHub and keeps absolute ones', () => {
		expect(renderMarkdown('[l](LICENSE)', ctx)).toContain(
			'href="https://github.com/owner/repo/blob/abc123/ext/LICENSE"'
		);
		expect(renderMarkdown('[l](https://example.com)', ctx)).toContain('href="https://example.com"');
		expect(renderMarkdown('[l](#usage)', ctx)).toContain('href="#usage"');
	});

	it('removes scripts, event handlers and javascript: URLs', () => {
		const html = renderMarkdown(
			'<script>alert(1)</script><img src="x.png" onerror="alert(1)"><a href="javascript:alert(1)">x</a>',
			ctx
		);
		expect(html).not.toMatch(/<script|onerror|javascript:/);
	});

	it('keeps the HTML READMEs commonly use', () => {
		const html = renderMarkdown('<p align="center"><img src="logo.svg" width="64"></p>', ctx);
		expect(html).toContain('align="center"');
		expect(html).toContain('width="64"');
	});
});
