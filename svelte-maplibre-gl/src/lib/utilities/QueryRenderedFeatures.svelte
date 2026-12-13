<script lang="ts">
	import { onDestroy, type Snippet } from 'svelte';
	import type * as maplibregl from 'maplibre-gl';
	import { getLayerContext, getMapContext } from '../contexts.svelte.js';
	import { compareFeatureIds, isSameFeatureList, reuseFeatures } from './features.js';

	interface Props extends maplibregl.QueryRenderedFeaturesOptions {
		map?: maplibregl.Map;
		geometry?: maplibregl.PointLike | [maplibregl.PointLike, maplibregl.PointLike];
		features?: maplibregl.MapGeoJSONFeature[];
		children?: Snippet<[maplibregl.MapGeoJSONFeature]>;
	}

	let { map: givenMap, geometry, features = $bindable([]), children, layers, ...options }: Props = $props();

	features = [];
	// The last result passed to `features`; reused while queries keep returning the same features.
	let published: readonly maplibregl.MapGeoJSONFeature[] = [];
	// The last raw query result, to skip sorting while the map moves.
	let lastQueried: maplibregl.MapGeoJSONFeature[] = [];
	let trigger = $state(0);
	let map = $derived(givenMap || getMapContext().map);

	$effect(() => {
		map?.on('render', update);
		return () => {
			map?.off('render', update);
		};
	});

	function update() {
		trigger++;
	}

	$effect(() => {
		trigger;
		if (!map) {
			lastQueried = [];
			publish([]);
			return;
		}

		const _options: maplibregl.QueryRenderedFeaturesOptions = {
			layers: layers || [getLayerContext()?.id || ''],
			...options
		};
		const _geometry = geometry;
		let queriedFeatures: maplibregl.MapGeoJSONFeature[] = (
			_geometry ? map.queryRenderedFeatures(_geometry, _options) : map.queryRenderedFeatures(_options)
		)
			// id may be undefined - fallback to properties.id or generate one
			.map((feature: maplibregl.MapGeoJSONFeature, index: number) => {
				feature.id = feature.id ?? feature.properties?.id ?? `svmlgl-feature-${index}`;
				return feature;
			});
		if (isSameFeatureList(lastQueried, queriedFeatures)) return;
		// Sorting and reuse below modify the array in place.
		lastQueried = queriedFeatures.slice();

		// sort
		queriedFeatures.sort(compareFeatureIds);

		publish(queriedFeatures);
	});

	// Skips the update when nothing changed, so the map can move without re-rendering every child.
	function publish(next: maplibregl.MapGeoJSONFeature[]) {
		const result = reuseFeatures(published, next, (feature) => feature.id);
		if (result === published) return;
		published = result;
		features = result as maplibregl.MapGeoJSONFeature[];
	}

	onDestroy(() => {
		features = [];
	});
</script>

{#if children}{#each features as feature (feature.id)}{@render children(feature)}{/each}{/if}
