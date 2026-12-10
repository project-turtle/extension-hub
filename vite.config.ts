import { readFileSync } from 'node:fs';
import { defineConfig } from 'vitest/config';
import tailwindcss from '@tailwindcss/vite';
import vercel from '@sveltejs/adapter-vercel';
import node from '@sveltejs/adapter-node';
import { sveltekit } from '@sveltejs/kit/vite';

// Vercel by default; ADAPTER=node builds a standalone server for self-hosting
// (run it with `bun build/index.js` or `node build/index.js`).
const adapter = process.env.ADAPTER === 'node' ? node : vercel;

// A package plus everything it depends on, transitively, by package name.
function dependencyTree(name: string, seen = new Set<string>()): string[] {
	if (seen.has(name)) return [...seen];
	seen.add(name);
	const pkg = JSON.parse(readFileSync(`node_modules/${name}/package.json`, 'utf8')) as {
		dependencies?: Record<string, string>;
	};
	for (const dep of Object.keys(pkg.dependencies ?? {})) dependencyTree(dep, seen);
	return [...seen];
}

export default defineConfig({
	plugins: [
		tailwindcss(),
		sveltekit({
			compilerOptions: {
				// Force runes mode for the project, except for libraries. Can be removed in svelte 6.
				runes: ({ filename }) =>
					filename.split(/[/\\]/).includes('node_modules') ? undefined : true
			},
			adapter: adapter()
		})
	],
	ssr: {
		// sanitize-html is CommonJS but require()s htmlparser2, which is ESM-only,
		// and Vercel's runtime rejects require() of ESM (ERR_REQUIRE_ESM). Bundle
		// its whole dependency tree: anything left external is loaded through a
		// runtime require() that Vercel's file tracer can't see, so it would be
		// missing from the function ("Cannot find module").
		noExternal: dependencyTree('sanitize-html')
	},
	test: {
		expect: { requireAssertions: true },
		projects: [
			{
				extends: './vite.config.ts',
				test: {
					name: 'server',
					environment: 'node',
					include: ['src/**/*.{test,spec}.{js,ts}'],
					exclude: ['src/**/*.svelte.{test,spec}.{js,ts}']
				}
			}
		]
	}
});
