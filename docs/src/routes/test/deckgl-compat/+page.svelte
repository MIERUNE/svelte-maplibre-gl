<script lang="ts">
	import 'svelte-maplibre-gl/vite';
	import { ScatterplotLayer } from '@deck.gl/layers';
	import { DeckGLOverlay } from '@svelte-maplibre-gl/deckgl';
	import type { Map, StyleSpecification } from 'maplibre-gl';
	import { tick } from 'svelte';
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
	let frames = $state(0);
	let height = $state(250);
	let renderedHeight = $state(0);

	async function resizeMap() {
		height = 350;
		await tick();
		map?.resize().triggerRepaint();
	}

	function recordFrame() {
		frames += 1;
		renderedHeight = map?.getCanvas().clientHeight ?? 0;
	}

	$effect(() => {
		if (map) (window as unknown as { __map: Map }).__map = map;
	});
</script>

<button type="button" onclick={resizeMap}>Resize map</button>
<output data-testid="deck-frames" data-height={renderedHeight}>{frames}</output>
<div style:height={`${height}px`} class="w-[400px]">
	<MapLibre bind:map {style} class="h-full w-full" center={[0, 0]} zoom={3} pitch={45}>
		<DeckGLOverlay interleaved {layers} onAfterRender={recordFrame} />
	</MapLibre>
</div>
