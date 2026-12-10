import { defineConfig } from 'vitest/config';
import tailwindcss from '@tailwindcss/vite';
import vercel from '@sveltejs/adapter-vercel';
import node from '@sveltejs/adapter-node';
import { sveltekit } from '@sveltejs/kit/vite';

// Vercel by default; ADAPTER=node builds a standalone server for self-hosting
// (run it with `bun build/index.js` or `node build/index.js`).
const adapter = process.env.ADAPTER === 'node' ? node : vercel;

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
		// sanitize-html is CommonJS but require()s htmlparser2, which is ESM-only.
		// Vercel's runtime rejects require() of ESM (ERR_REQUIRE_ESM), so bundle
		// both at build time; the bundler turns that require into a normal import.
		noExternal: ['sanitize-html', 'htmlparser2']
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
