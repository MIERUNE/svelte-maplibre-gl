<script lang="ts">
	import 'svelte-maplibre-gl/vite';
	import { GeoJSONSource, MapLibre } from 'svelte-maplibre-gl';
	import type { FeatureCollection, Point } from 'geojson';
	import type { GeoJSONSource as MapLibreSource, Map, StyleSpecification } from 'maplibre-gl';

	function createStyle(defaultValue: string): StyleSpecification {
		return {
			version: 8,
			sources: {},
			layers: [],
			state: { mode: { default: defaultValue }, removed: { default: defaultValue } }
		};
	}

	let map = $state.raw<Map>();
	let source = $state.raw<MapLibreSource>();
	let globalState = $state<Record<string, unknown>>({ mode: 'initial', removed: 'initial' });
	let style = $state.raw(createStyle('first'));
	let data = $state.raw<FeatureCollection<Point>>({ type: 'FeatureCollection', features: [] });

	$effect(() => {
		const testWindow = window as unknown as { __map?: Map; __source?: MapLibreSource };
		testWindow.__map = map;
		testWindow.__source = source;
	});
</script>

<button onclick={() => (globalState = { mode: 'runtime' })}>Update state</button>
<button onclick={() => (globalState = {})}>Clear state</button>
<button onclick={() => (style = createStyle('second'))}>Switch style</button>
<button
	onclick={() =>
		map?.setStyle(createStyle('third'), {
			diff: false,
			transformStyle: (previous, next) => ({ ...next, sources: previous?.sources ?? {} })
		})}>Rebuild style</button
>
<button
	onclick={() => {
		data = {
			type: 'FeatureCollection',
			features: [{ type: 'Feature', geometry: { type: 'Point', coordinates: [0, 0] }, properties: {} }]
		};
	}}>Update data</button
>
<MapLibre bind:map {globalState} {style} class="h-[200px] w-full">
	<GeoJSONSource id="managed" bind:source {data} />
</MapLibre>
