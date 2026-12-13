<script lang="ts">
	import 'svelte-maplibre-gl/vite';
	import { page } from '$app/state';
	import { tick, untrack } from 'svelte';
	import { MapLibre, ImageSource, RasterLayer } from 'svelte-maplibre-gl';
	import type { Map, PaddingOptions } from 'maplibre-gl';
	let map: Map | undefined = $state();
	let zoom = $state(2);
	let bearing = $state(0);
	let padding = $state<PaddingOptions>();
	let imageUrl: string | undefined = $state(
		untrack(() => (page.url.searchParams.has('empty-image') ? undefined : '/favicon.png'))
	);
	$effect(() => {
		const w = window as unknown as {
			__map?: Map;
			__setPadding: (value: PaddingOptions) => Promise<void>;
			__getPadding: () => PaddingOptions | undefined;
		};
		w.__map = map;
		w.__getPadding = () => $state.snapshot(padding);
		w.__setPadding = async (value) => {
			padding = value;
			await tick();
		};
	});
</script>

<button
	onclick={() => {
		zoom = 4;
		bearing = 45;
	}}>Set camera</button
>
<button
	onclick={() => {
		imageUrl = '/favicon.png';
	}}>Set image</button
>
<output data-camera>{zoom.toFixed(1)} / {bearing.toFixed(1)}</output>
<MapLibre
	bind:map
	bind:zoom
	bind:bearing
	bind:padding
	center={[0, 0]}
	style={{ version: 8, sources: {}, layers: [] }}
	class="h-[400px] w-full"
>
	<!-- The URL-less scenario only runs on MapLibre GL JS 6.7 and later. -->
	<ImageSource
		id="empty-image"
		url={imageUrl!}
		coordinates={[
			[-1, 1],
			[1, 1],
			[1, -1],
			[-1, -1]
		]}
	>
		<RasterLayer id="empty-image-layer" />
	</ImageSource>
</MapLibre>
