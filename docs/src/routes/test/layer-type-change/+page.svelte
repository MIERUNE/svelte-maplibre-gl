<script lang="ts">
	import 'svelte-maplibre-gl/vite';
	import type { Map } from 'maplibre-gl';
	import { GeoJSONSource, MapLibre, RawLayer } from 'svelte-maplibre-gl';

	const errors: string[] = [];
	let map = $state.raw<Map>();
	let isLine = $state(false);

	$effect(() => {
		Object.assign(window, { __map: map, __errors: errors });
	});
</script>

<button onclick={() => (isLine = !isLine)}>Toggle type</button>
<MapLibre
	bind:map
	style="/layer-type-style.json"
	class="h-[200px] w-full"
	onerror={(event) => errors.push(event.error.message)}
>
	<GeoJSONSource id="shapes" data={{ type: 'FeatureCollection', features: [] }}>
		<RawLayer
			id="shape"
			type={isLine ? 'line' : 'circle'}
			paint={isLine ? { 'line-color': 'blue' } : { 'circle-color': 'red' }}
			layout={isLine ? { 'line-cap': 'round' } : { 'circle-sort-key': 1 }}
		/>
	</GeoJSONSource>
</MapLibre>
