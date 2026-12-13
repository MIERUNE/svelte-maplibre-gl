<script lang="ts">
	import 'svelte-maplibre-gl/vite';
	import type { Map, StyleSpecification } from 'maplibre-gl';
	import { MapLibre } from 'svelte-maplibre-gl';

	const style = {
		version: 8,
		sources: {
			point: {
				type: 'geojson',
				data: { type: 'Feature', geometry: { type: 'Point', coordinates: [0, 0] }, properties: {} }
			}
		},
		layers: [{ id: 'icon', type: 'symbol', source: 'point', layout: { 'icon-image': 'first-icon' } }]
	} satisfies StyleSpecification;

	let map = $state.raw<Map>();
	let resolverName = $state('first');
	const resolved: string[] = [];

	function addIcon(name: string, id: string) {
		resolved.push(`${name}:${id}`);
		if (!map?.hasImage(id)) {
			map?.addImage(id, { width: 1, height: 1, data: new Uint8Array([255, 0, 0, 255]) });
		}
	}
	// Each resolver records the name it was created with, so the test can tell which one ran.
	const missingStyleImageResolver = $derived.by(() => {
		const name = resolverName;
		return (id: string) => addIcon(name, id);
	});

	$effect(() => {
		const w = window as unknown as { __map?: Map; __resolved: string[] };
		w.__map = map;
		w.__resolved = resolved;
	});
</script>

<button
	onclick={() => {
		resolverName = 'second';
		map?.setLayoutProperty('icon', 'icon-image', 'second-icon');
	}}>Use second resolver</button
>
<MapLibre bind:map {style} {missingStyleImageResolver} class="h-[200px] w-full" />
