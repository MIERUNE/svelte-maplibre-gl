<script lang="ts">
	import 'svelte-maplibre-gl/vite';
	import type { FeatureCollection, Polygon } from 'geojson';
	import type { Map, StyleSpecification } from 'maplibre-gl';
	import { FillLayer, GeoJSONSource, MapLibre, QueryRenderedFeatures } from 'svelte-maplibre-gl';

	// A polygon across the tile boundaries at 0°, so rendered queries return it once per tile and layer.
	const data: FeatureCollection<Polygon> = {
		type: 'FeatureCollection',
		features: [
			{
				type: 'Feature',
				id: 1,
				geometry: {
					type: 'Polygon',
					coordinates: [
						[
							[-20, -20],
							[20, -20],
							[20, 20],
							[-20, 20],
							[-20, -20]
						]
					]
				},
				properties: { name: 'Square' }
			}
		]
	};
	const style: StyleSpecification = { version: 8, sources: {}, layers: [] };

	let map = $state.raw<Map>();
	$effect(() => {
		(window as unknown as { __map?: Map }).__map = map;
	});
</script>

<MapLibre bind:map {style} class="h-[300px] w-[400px]" zoom={2} center={[0, 0]}>
	<GeoJSONSource id="squares" {data}>
		<FillLayer id="fill-a" paint={{ 'fill-color': '#088' }} />
		<FillLayer id="fill-b" paint={{ 'fill-color': '#808', 'fill-opacity': 0.5 }} />
		<QueryRenderedFeatures layers={['fill-a', 'fill-b']}>
			{#snippet children(feature)}
				<span data-feature>{feature.layer.id}:{feature.id}</span>
			{/snippet}
		</QueryRenderedFeatures>
	</GeoJSONSource>
</MapLibre>
