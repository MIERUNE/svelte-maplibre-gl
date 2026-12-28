<script lang="ts">
	import 'svelte-maplibre-gl/vite';
	import type { StyleSpecification } from 'maplibre-gl';
	import { MapLibre, Popup } from 'svelte-maplibre-gl';

	let open = $state(true);
	let trackPointer = $state(true);

	const style = {
		version: 8,
		sources: {},
		layers: [{ id: 'background', type: 'background', paint: { 'background-color': '#ffffff' } }]
	} satisfies StyleSpecification;

	$effect(() => {
		(window as unknown as { __setTrackPointer: (next: boolean) => void }).__setTrackPointer = (next) => {
			trackPointer = next;
		};
	});
</script>

<button onclick={() => (open = true)}>Open popup</button>
<output>{open}</output>
<MapLibre {style} class="h-[200px] w-full" zoom={1} center={{ lng: 0, lat: 0 }}>
	<Popup bind:open lnglat={[0, 0]} {trackPointer}>Popup</Popup>
</MapLibre>
