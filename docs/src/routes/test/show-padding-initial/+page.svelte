<script lang="ts">
	import 'svelte-maplibre-gl/vite';
	import { MapLibre } from 'svelte-maplibre-gl';
	import type { Map as MapLibreMap } from 'maplibre-gl';

	let map = $state.raw<MapLibreMap>();

	$effect(() => {
		if (map) (window as unknown as { __map: MapLibreMap }).__map = map;
	});
</script>

<MapLibre
	bind:map
	padding={{ left: 100, top: 0, right: 0, bottom: 0 }}
	showTileBoundaries={true}
	showPadding={true}
	showCollisionBoxes={true}
	showOverdrawInspector={true}
	repaint={true}
	vertices={true}
	style={{ version: 8, sources: {}, layers: [] }}
	class="h-[200px] w-full"
/>
