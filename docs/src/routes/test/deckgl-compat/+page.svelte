<script lang="ts">
	import 'svelte-maplibre-gl/vite';
	import { ScatterplotLayer } from '@deck.gl/layers';
	import { DeckGLOverlay } from '@svelte-maplibre-gl/deckgl';
	import type { Map, StyleSpecification } from 'maplibre-gl';
	import { MapLibre } from 'svelte-maplibre-gl';

	const style = {
		version: 8,
		sources: {
			dem: {
				type: 'raster-dem',
				tiles: ['/test/deckgl-compat/dem/{z}/{x}/{y}.png'],
				tileSize: 16,
				maxzoom: 0
			}
		},
		layers: [{ id: 'background', type: 'background', paint: { 'background-color': '#fff' } }],
		terrain: { source: 'dem' }
	} satisfies StyleSpecification;
	const layers = [
		new ScatterplotLayer({
			id: 'deck-terrain-point',
			data: [{ position: [0, 0] as [number, number] }],
			getPosition: (point) => point.position,
			getRadius: 8,
			radiusUnits: 'pixels'
		})
	];

	let map = $state<Map>();
	let renderedHeight = $state(0);

	function recordFrame() {
		renderedHeight = map?.getCanvas().height ?? 0;
	}

	$effect(() => {
		if (map) (window as unknown as { __map: Map }).__map = map;
	});
</script>

<output data-testid="deck-rendered-height" class="sr-only">{renderedHeight}</output>
<MapLibre bind:map {style} class="h-screen w-[400px]" center={[0, 0]} zoom={3} pitch={45}>
	<DeckGLOverlay interleaved {layers} onAfterRender={recordFrame} />
</MapLibre>
