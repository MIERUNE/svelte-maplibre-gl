<script lang="ts">
	import { getAbortSignal, onDestroy, untrack, type Snippet } from 'svelte';
	import { SvelteMap } from 'svelte/reactivity';
	import type { StyleImageMetadata, Map as MapLibreMap } from 'maplibre-gl';
	import { getMapContext } from '../contexts.svelte.js';
	import Image from '../map/Image.svelte';

	type Options = Partial<StyleImageMetadata>;
	type Request = { url: string; promise: ReturnType<MapLibreMap['loadImage']> };
	type Loaded = { request: Request; image: HTMLImageElement | ImageBitmap; options?: Options };

	const map = getMapContext().map;
	if (!map) throw new Error('Map instance is not initialized.');

	let {
		images,
		loading = $bindable(),
		children
	}: {
		images: Record<string, string | [string, Options]>;
		loading?: boolean;
		children?: Snippet;
	} = $props();

	let initialLoaded = $state(false);
	const loaded = new SvelteMap<string, Loaded>();
	// Keep requests across effect runs when only metadata or other images change.
	// eslint-disable-next-line svelte/prefer-svelte-reactivity
	const requests = new Map<string, Request>();

	$effect(() => {
		const entries = Object.entries($state.snapshot(images));
		const signal = getAbortSignal();
		for (const id of requests.keys()) {
			if (!Object.hasOwn(images, id)) {
				requests.delete(id);
				loaded.delete(id);
			}
		}

		const tasks: Promise<void>[] = [];
		for (const [id, spec] of entries) {
			const [url, options] = typeof spec === 'string' ? [spec, undefined] : spec;
			let request = requests.get(id);
			if (request?.url !== url) {
				request = { url, promise: map.loadImage(url) };
				requests.set(id, request);
			} else {
				const existing = untrack(() => loaded.get(id));
				if (existing && existing.request === request) {
					loaded.set(id, { ...existing, options });
					continue;
				}
			}

			// loadImage cannot be cancelled. Only the latest batch can publish results.
			const current = request;
			tasks.push(
				current.promise.then(
					({ data }) => {
						if (!signal.aborted) loaded.set(id, { image: data, options, request: current });
					},
					(error) => {
						if (signal.aborted) return;
						requests.delete(id);
						loaded.delete(id);
						console.error(`Failed to load image "${id}"`, error);
					}
				)
			);
		}

		loading = tasks.length > 0;
		if (!tasks.length) {
			initialLoaded = true;
			return;
		}
		Promise.all(tasks).then(() => {
			if (signal.aborted) return;
			initialLoaded = true;
			loading = false;
		});
	});
	onDestroy(() => {
		loading = false;
	});
</script>

{#each loaded as [id, { image, options }] (id)}
	<Image {id} {image} {options} />
{/each}
{#if initialLoaded}
	{@render children?.()}
{/if}
