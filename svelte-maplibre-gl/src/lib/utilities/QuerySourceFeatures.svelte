<script lang="ts">
	import { trackQuery } from './render.js';
	import { untrack, onDestroy, type Snippet } from 'svelte';
	import type * as maplibregl from 'maplibre-gl';
	import { getMapContext, getSourceContext } from '../contexts.svelte.js';
	import {
		featureKey,
		isSameFeatureList,
		reuseFeatures,
		type QueryOptions,
		prepareFeatures,
		keyedFeatures
	} from './features.js';

	interface Props extends QueryOptions, maplibregl.QuerySourceFeatureOptions {
		map?: maplibregl.Map;
		source?: string;
		features?: maplibregl.MapGeoJSONFeature[];
		children?: Snippet<[maplibregl.MapGeoJSONFeature]>;
	}

	let {
		map: givenMap,
		source: givenSource,
		features = $bindable([]),
		children,
		updateOn = 'render',
		deduplicate = false,
		sort,
		...options
	}: Props = $props();

	features = [];
	// The last result passed to `features`; reused while queries keep returning the same features.
	let published: readonly maplibregl.MapGeoJSONFeature[] = [];
	// The last raw query result, to skip deduplicating and sorting while the map moves.
	let lastQueried = $state.raw<maplibregl.MapGeoJSONFeature[]>([]);
	let map = $derived(givenMap || getMapContext().map);
	let source = $derived(givenSource || getSourceContext().id);

	$effect(() => {
		if (map) trackQuery(map, updateOn);
		if (!map || !source) {
			lastQueried = [];
			return;
		}

		const queried = map.querySourceFeatures(
			source,
			$state.snapshot(options) as maplibregl.QuerySourceFeatureOptions
		) as maplibregl.MapGeoJSONFeature[];
		if (untrack(() => isSameFeatureList(lastQueried, queried))) return;
		lastQueried = queried;
	});
	$effect(() => {
		publish(prepareFeatures(lastQueried, deduplicate, sort));
	});

	// Skips the update when nothing changed, so the map can move without re-rendering every child.
	function publish(next: maplibregl.MapGeoJSONFeature[]) {
		const result = reuseFeatures(published, [...next], featureKey);
		if (result === published) return;
		published = result;
		features = result as maplibregl.MapGeoJSONFeature[];
	}

	let items = $derived(keyedFeatures(features));

	onDestroy(() => {
		features = [];
	});
</script>

{#if children}
	{#each items as { feature, key } (key)}
		{@render children(feature)}
	{/each}
{/if}
