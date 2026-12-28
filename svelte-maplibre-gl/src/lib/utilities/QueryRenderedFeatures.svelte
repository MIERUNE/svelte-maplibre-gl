<script lang="ts">
	import { trackQuery } from './render.js';
	import { onDestroy, type Snippet } from 'svelte';
	import type * as maplibregl from 'maplibre-gl';
	import { getLayerContext, getMapContext } from '../contexts.svelte.js';
	import { type QueryOptions, prepareFeatures, keyedFeatures } from './features.js';

	interface Props extends QueryOptions, maplibregl.QueryRenderedFeaturesOptions {
		map?: maplibregl.Map;
		geometry?: maplibregl.PointLike | [maplibregl.PointLike, maplibregl.PointLike];
		features?: maplibregl.MapGeoJSONFeature[];
		children?: Snippet<[maplibregl.MapGeoJSONFeature]>;
	}

	let {
		map: givenMap,
		geometry,
		features = $bindable([]),
		children,
		updateOn = 'render',
		deduplicate = false,
		sort,
		layers,
		...options
	}: Props = $props();

	features = [];
	let map = $derived(givenMap || getMapContext().map);

	$effect(() => {
		if (map) trackQuery(map, updateOn);
		if (!map) {
			features = [];
			return;
		}

		const _options: maplibregl.QueryRenderedFeaturesOptions = {
			layers: layers || [getLayerContext()?.id || ''],
			...options
		};
		const _geometry = geometry;
		const queried = _geometry ? map.queryRenderedFeatures(_geometry, _options) : map.queryRenderedFeatures(_options);
		features = prepareFeatures(queried, deduplicate, sort);
	});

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
