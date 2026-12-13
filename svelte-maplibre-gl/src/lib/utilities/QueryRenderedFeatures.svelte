<script lang="ts">
	import { onDestroy, type Snippet } from 'svelte';
	import type * as maplibregl from 'maplibre-gl';
	import { getLayerContext, getMapContext } from '../contexts.svelte.js';

	interface Props extends maplibregl.QueryRenderedFeaturesOptions {
		map?: maplibregl.Map;
		geometry?: maplibregl.PointLike | [maplibregl.PointLike, maplibregl.PointLike];
		features?: maplibregl.MapGeoJSONFeature[];
		children?: Snippet<[maplibregl.MapGeoJSONFeature]>;
	}

	let { map: givenMap, geometry, features = $bindable([]), children, layers, ...options }: Props = $props();

	features = [];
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
			features = [];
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

		// sort
		queriedFeatures.sort((a: maplibregl.MapGeoJSONFeature, b: maplibregl.MapGeoJSONFeature) => {
			return String(a.id).localeCompare(String(b.id));
		});

		features = queriedFeatures;
	});

	// The same feature can be returned once per tile it crosses and once per layer, so the ID alone is not unique.
	let items = $derived.by(() => {
		const counts: Record<string, number> = Object.create(null);
		return features.map((feature) => {
			const base = JSON.stringify([
				feature.layer?.id,
				feature.source,
				feature.sourceLayer,
				typeof feature.id,
				feature.id
			]);
			const count = counts[base] ?? 0;
			counts[base] = count + 1;
			return { feature, key: `${base}:${count}` };
		});
	});

	onDestroy(() => {
		features = [];
	});
</script>

{#if children}
	{#each items as { feature, key } (key)}
		{@render children(feature)}
	{/each}
{/if}
