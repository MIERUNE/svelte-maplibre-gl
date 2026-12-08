import adapter from '@sveltejs/adapter-cloudflare';
import { sveltekit } from '@sveltejs/kit/vite';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';
import tailwindcss from '@tailwindcss/vite';
import { createRequire } from 'node:module';
import { searchForWorkspaceRoot } from 'vite';
// import svelteDocgenPlugin from 'vite-plugin-svelte-docgen';
import { mdsvex, escapeSvelte, type MdsvexOptions } from 'mdsvex';
import { createHighlighter } from 'shiki';
import type { PreprocessorGroup } from 'svelte/compiler';
import { defineConfig } from 'vitest/config';

const theme = 'github-dark-default';
const highlighter = await createHighlighter({
	themes: [theme],
	langs: ['javascript', 'typescript', 'svelte', 'bash']
});

const mdsvexOptions: MdsvexOptions = {
	highlight: {
		highlighter: async (code, lang) => {
			const html = escapeSvelte(highlighter.codeToHtml(code, { lang: lang ?? 'text', theme }));
			return `{@html \`${html}\` }`;
		}
	},
	extensions: ['.svelte.md', '.svx']
};

const modernizeModuleScriptSyntax: PreprocessorGroup = {
	name: 'modernize-module-script-syntax',
	markup({ content }) {
		const code = content.replace(
			/<script\b([^>]*)\scontext=(['"])module\2([^>]*)>/g,
			(_match, before, _quote, after) => `<script${before} module${after}>`
		);

		if (code === content) return;

		return { code };
	}
};

const require = createRequire(import.meta.url);
const maplibrePkg: unknown = require('maplibre-gl/package.json');
const maplibreVersion =
	typeof maplibrePkg === 'object' &&
	maplibrePkg !== null &&
	'version' in maplibrePkg &&
	typeof (maplibrePkg as { version: unknown }).version === 'string'
		? (maplibrePkg as { version: string }).version
		: '0';
const maplibreMajorSegment = maplibreVersion.split('.')[0]?.replace(/^\D+/, '') ?? '';
const parsedMaplibreMajor = Number.parseInt(maplibreMajorSegment, 10);
const maplibreMajor = Number.isFinite(parsedMaplibreMajor) ? parsedMaplibreMajor : 0;
const maplibreWorkerUrlImport = 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';

export default defineConfig({
	plugins: [
		//svelteDocgenPlugin(),
		tailwindcss(),
		sveltekit({
			adapter: adapter(),
			alias: {
				$lib: 'src/lib',
				$content: 'src/content',
				$svmlgl: 'svelte-maplibre-gl/src/lib',
				$svmlglext: 'extensions/'
			},
			preprocess: [vitePreprocess(), mdsvex(mdsvexOptions), modernizeModuleScriptSyntax],
			extensions: ['.svelte', '.svx', '.svelte.md']
		})
	],

	server: {
		fs: {
			allow: [searchForWorkspaceRoot(process.cwd())]
		}
	},

	resolve: {
		alias: {
			'$app/environment': '$app/env',
			path: 'pathe',
			...(maplibreMajor < 6
				? {
						[maplibreWorkerUrlImport]: `${require.resolve('maplibre-gl/dist/maplibre-gl-csp-worker.js')}?worker&url`
					}
				: {})
		}
	},

	optimizeDeps:
		maplibreMajor >= 6
			? {
					exclude: ['terra-draw-maplibre-gl-adapter']
				}
			: undefined,

	ssr:
		maplibreMajor < 6
			? {
					noExternal: ['maplibre-gl'],
					optimizeDeps: { include: ['maplibre-gl'] }
				}
			: undefined,

	test: {
		include: ['src/**/*.{test,spec}.{js,ts}']
	}
});
