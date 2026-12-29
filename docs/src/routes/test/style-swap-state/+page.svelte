<script lang="ts">
	import 'svelte-maplibre-gl/vite';
	import { FeatureState, GeoJSONSource, Image, MapLibre, RasterTileSource } from 'svelte-maplibre-gl';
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
	let selected = $state<number | undefined>(0);
	let premultiplyAlpha = $state<boolean | undefined>(false);
	let size = $state(0);
	let highlight = $state(true);
	let style = $state.raw<StyleSpecification | string>(createStyle('first'));
	let data = $state.raw<FeatureCollection<Point>>({ type: 'FeatureCollection', features: [] });

	$effect(() => {
		const testWindow = window as unknown as { __map?: Map; __source?: MapLibreSource };
		testWindow.__map = map;
		testWindow.__source = source;
	});
</script>

<button onclick={() => (globalState = { mode: 'runtime' })}>Update state</button>
<button onclick={() => (globalState = {})}>Clear state</button>
<button onclick={() => (premultiplyAlpha = undefined)}>Reset alpha</button>
<button onclick={() => (premultiplyAlpha = false)}>Preserve RGBA</button>
<button onclick={() => (size = (size + 1) % 3)}>Cycle image</button>
<button onclick={() => (selected = 1)}>Select second</button>
<button onclick={() => (highlight = false)}>Remove highlight</button>
<button onclick={() => (selected = undefined)}>Deselect</button>
<button onclick={() => (style = '/pending-style.json')}>Load remote style</button>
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
	{#if size}
		<Image id="badge" image={{ width: size, height: 1, data: new Uint8Array(size * 4) }} options={{ pixelRatio: 2 }} />
	{/if}
	<RasterTileSource id="raster" tiles={['/tiles/{z}/{x}/{y}.png']} {premultiplyAlpha} />
	<GeoJSONSource id="managed" bind:source {data}>
		{#if selected !== undefined}
			<FeatureState id={selected} state={highlight ? { selected: true, highlight: true } : { selected: true }} />
		{/if}
	</GeoJSONSource>
</MapLibre>
