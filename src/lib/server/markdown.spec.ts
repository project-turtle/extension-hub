import { fromHtml } from 'hast-util-from-html';
import { visit } from 'unist-util-visit';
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

	it('blocks parser-confusion and srcset tricks', () => {
		const payloads = [
			'<svg><style><img src=x onerror=alert(1)></style></svg>',
			'<math><mtext><table><mglyph><style><img src=x onerror=alert(1)>',
			'<noscript><p title="</noscript><img src=x onerror=alert(1)>">',
			'<![CDATA[ <noscript> ]]><img src=x onerror=alert(1)>',
			'<picture><source srcset="javascript:alert(1) 1x, x.png 2x"></picture>',
			'<a href="jav&#x09;ascript:alert(1)">x</a><iframe src="https://e.com"></iframe>',
			'<style>body{display:none}</style><form action="https://e.com"><input name=x></form>'
		];
		for (const p of payloads) {
			// Re-parse the output as a browser would and inspect what it builds.
			visit(fromHtml(renderMarkdown(p, ctx), { fragment: true }), 'element', (el) => {
				expect(el.tagName, p).not.toMatch(/^(script|style|iframe|form|svg|math)$/);
				// GitHub's task-list checkbox is the only input that survives.
				if (el.tagName === 'input')
					expect(el.properties).toMatchObject({ disabled: true, type: 'checkbox' });
				for (const [k, v] of Object.entries(el.properties)) {
					expect(k, p).not.toMatch(/^on/i);
					if (/^(href|src|srcSet)$/.test(k)) expect(String(v), p).not.toMatch(/script:/i);
				}
			});
		}
	});

	it('marks links as external and images as lazy', () => {
		expect(renderMarkdown('[l](https://example.com)', ctx)).toContain(
			'rel="nofollow ugc noopener noreferrer" target="_blank"'
		);
		expect(renderMarkdown('![a](a.png)', ctx)).toContain('loading="lazy"');
		expect(renderMarkdown('[l](%E0%A4%A)', ctx)).toContain('<a rel=');
	});
});
