<script lang="ts">
	import 'svelte-maplibre-gl/vite';
	import type { Map, StyleSpecification } from 'maplibre-gl';
	import { MapLibre } from 'svelte-maplibre-gl';

	let center = $state({ lng: 0, lat: 0 });
	let zoom = $state(2);
	let map = $state<Map>();

	const style = {
		version: 8,
		sources: {},
		layers: [{ id: 'background', type: 'background', paint: { 'background-color': '#ffffff' } }]
	} satisfies StyleSpecification;

	$effect(() => {
		const w = window as unknown as Record<string, unknown>;
		w.__getCamera = () => ({ lng: center.lng, lat: center.lat, zoom, mapZoom: map?.getZoom() });
		w.__setZoom = (next: number) => {
			zoom = next;
		};
	});
</script>

<MapLibre {style} class="h-[300px] w-[400px]" bind:map bind:center bind:zoom />
