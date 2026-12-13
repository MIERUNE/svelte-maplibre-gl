<script lang="ts">
	import { onDestroy, type Snippet } from 'svelte';
	import type * as maplibregl from 'maplibre-gl';
	import { getMapContext, getSourceContext } from '../contexts.svelte.js';
	import { compareFeatureIds, isSameFeatureList, reuseFeatures } from './features.js';

	interface Props extends maplibregl.QuerySourceFeatureOptions {
		map?: maplibregl.Map;
		source?: string;
		features?: maplibregl.MapGeoJSONFeature[];
		children?: Snippet<[maplibregl.MapGeoJSONFeature]>;
	}

	let { map: givenMap, source: givenSource, features = $bindable([]), children, ...options }: Props = $props();

	features = [];
	// The last result passed to `features`; reused while queries keep returning the same features.
	let published: readonly maplibregl.MapGeoJSONFeature[] = [];
	// The last raw query result, to skip deduplicating and sorting while the map moves.
	let lastQueried: maplibregl.MapGeoJSONFeature[] = [];
	let trigger = $state(0);
	let map = $derived(givenMap || getMapContext().map);
	let source = $derived(givenSource || getSourceContext().id);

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
		if (!map || !source) {
			lastQueried = [];
			publish([]);
			return;
		}

		let queriedFeature = map.querySourceFeatures(
			source,
			$state.snapshot(options) as maplibregl.QuerySourceFeatureOptions
		) as maplibregl.MapGeoJSONFeature[];
		if (isSameFeatureList(lastQueried, queriedFeature)) return;
		lastQueried = queriedFeature;

		// deduplicate
		// eslint-disable-next-line svelte/prefer-svelte-reactivity
		const ids = new Set<number | string>();
		queriedFeature = queriedFeature.filter((feature) => {
			if (feature.id === undefined) return true;
			if (ids.has(feature.id)) return false;
			ids.add(feature.id);
			return true;
		});

		// sort
		queriedFeature.sort(compareFeatureIds);

		publish(queriedFeature);
	});

	function featureKey(feature: maplibregl.MapGeoJSONFeature, index: number) {
		return feature.id === undefined ? `index:${index}` : `id:${typeof feature.id}:${feature.id}`;
	}

	// Skips the update when nothing changed, so the map can move without re-rendering every child.
	function publish(next: maplibregl.MapGeoJSONFeature[]) {
		const result = reuseFeatures(published, next, featureKey);
		if (result === published) return;
		published = result;
		features = result as maplibregl.MapGeoJSONFeature[];
	}

	onDestroy(() => {
		features = [];
	});
</script>

{#if children}
	{#each features as feature, index (featureKey(feature, index))}
		{@render children(feature)}
	{/each}
{/if}
