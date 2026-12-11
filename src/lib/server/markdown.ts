// READMEs and release notes → sanitized HTML, rendered once when a release
// is indexed (never per request). Relative links point back at GitHub, at
// the indexed commit, so images load from GitHub and never move.

import MarkdownIt from 'markdown-it';
import { fromHtml } from 'hast-util-from-html';
import { defaultSchema, sanitize, type Schema } from 'hast-util-sanitize';
import { toHtml } from 'hast-util-to-html';
import { visit } from 'unist-util-visit';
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
	let decoded: string;
	try {
		decoded = decodeURIComponent(path.split('?')[0]);
	} catch {
		return ''; // malformed %-escape
	}
	const resolved = resolve(ctx.dir, decoded);
	if (resolved === null) return '';
	if (kind === 'image') return rawUrl(ctx.repo, ctx.sha, resolved);
	return `https://github.com/${ctx.repo}/blob/${ctx.sha}/${resolved}${hash ? `#${hash}` : ''}`;
}

// GitHub's allowlist (what READMEs are written against), minus the chat
// protocols. `style` is dropped with its content instead of shown as text.
const schema: Schema = {
	...defaultSchema,
	protocols: { ...defaultSchema.protocols, href: ['http', 'https', 'mailto'] },
	strip: [...(defaultSchema.strip ?? []), 'style']
};

const WEB = /^https?:\/\//i;

export function renderMarkdown(source: string, ctx: LinkContext | null = null): string {
	const tree = sanitize(fromHtml(md.render(source), { fragment: true }), schema);
	// Rewrite after sanitizing: relative URLs only ever become https:// ones.
	visit(tree, 'element', (node) => {
		const props = node.properties;
		if (node.tagName === 'a') {
			const href = rewrite(String(props.href ?? ''), ctx, 'link');
			if (href) props.href = href;
			else delete props.href;
			props.rel = ['nofollow', 'ugc', 'noopener', 'noreferrer'];
			props.target = '_blank';
		} else if (node.tagName === 'img') {
			const src = rewrite(String(props.src ?? ''), ctx, 'image');
			if (src) props.src = src;
			else delete props.src;
			props.loading = 'lazy';
		} else if (node.tagName === 'source' && props.srcSet != null) {
			// The schema can't check URLs inside srcset, so keep only web ones.
			const list = Array.isArray(props.srcSet) ? props.srcSet : String(props.srcSet).split(',');
			props.srcSet = list
				.map((s) => {
					const [u = '', ...rest] = String(s).trim().split(/\s+/);
					return [rewrite(u, ctx, 'image'), ...rest].join(' ');
				})
				.filter((s) => WEB.test(s))
				.join(', ');
		}
	});
	return toHtml(tree);
}
