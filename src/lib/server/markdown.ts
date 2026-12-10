// READMEs and release notes → sanitized HTML, rendered once when a release
// is indexed (never per request). Relative links point back at GitHub, at
// the indexed commit, so images load from GitHub and never move.

import MarkdownIt from 'markdown-it';
import sanitizeHtml from 'sanitize-html';
import { rawUrl } from './urls.ts';

const md = new MarkdownIt({ html: true, linkify: true, typographer: false });

export interface LinkContext {
	repo: string; // owner/name
	sha: string; // commit
	dir: string; // folder of the markdown file in the repo ('' or 'a/b/')
}

const ABSOLUTE = /^(?:[a-z][a-z0-9+.-]*:|\/\/|#)/i;

function resolve(dir: string, path: string): string | null {
	const out: string[] = [];
	const base = path.startsWith('/') ? '' : dir;
	for (const part of (base + path.replace(/^\/+/, '')).split('/')) {
		if (part === '..') {
			if (!out.length) return null;
			out.pop();
		} else if (part && part !== '.') out.push(part);
	}
	return out.join('/');
}

function rewrite(url: string, ctx: LinkContext | null, kind: 'link' | 'image'): string {
	if (!url || ABSOLUTE.test(url) || !ctx) return url;
	const [path, hash = ''] = url.split('#');
	const resolved = resolve(ctx.dir, decodeURIComponent(path.split('?')[0]));
	if (resolved === null) return '';
	if (kind === 'image') return rawUrl(ctx.repo, ctx.sha, resolved);
	return `https://github.com/${ctx.repo}/blob/${ctx.sha}/${resolved}${hash ? `#${hash}` : ''}`;
}

export function renderMarkdown(source: string, ctx: LinkContext | null = null): string {
	return sanitizeHtml(md.render(source), {
		allowedTags: [
			...sanitizeHtml.defaults.allowedTags,
			'img',
			'picture',
			'source',
			'details',
			'summary',
			'kbd',
			'sup',
			'sub',
			'del',
			'ins'
		],
		allowedAttributes: {
			a: ['href', 'title', 'name'],
			img: ['src', 'alt', 'title', 'width', 'height', 'align'],
			source: ['srcset', 'media', 'type'],
			'*': ['align'],
			td: ['align', 'colspan', 'rowspan'],
			th: ['align', 'colspan', 'rowspan'],
			code: ['class']
		},
		allowedSchemes: ['http', 'https', 'mailto'],
		transformTags: {
			a: (tagName, attribs) => ({
				tagName,
				attribs: {
					...attribs,
					href: rewrite(attribs.href ?? '', ctx, 'link'),
					rel: 'nofollow ugc noopener noreferrer',
					target: '_blank'
				}
			}),
			img: (tagName, attribs) => ({
				tagName,
				attribs: { ...attribs, src: rewrite(attribs.src ?? '', ctx, 'image'), loading: 'lazy' }
			}),
			source: (tagName, attribs) => ({
				tagName,
				attribs: {
					...attribs,
					srcset: (attribs.srcset ?? '')
						.split(',')
						.map((s) => {
							const [u, ...rest] = s.trim().split(/\s+/);
							return [rewrite(u, ctx, 'image'), ...rest].join(' ');
						})
						.join(', ')
				}
			})
		}
	});
}
