<script lang="ts">
	import 'svelte-maplibre-gl/vite';
	import type { Map, StyleSpecification } from 'maplibre-gl';
	import { MapLibre, ImageLoader } from 'svelte-maplibre-gl';

	const style: StyleSpecification = { version: 8, sources: {}, layers: [] };
	let map = $state.raw<Map>();
	let url = $state<string>();
	let ratio = $state(1);
	let loading = $state(false);
	let images = $derived<Record<string, [string, { pixelRatio: number }]>>(
		url ? { icon: [url, { pixelRatio: ratio }] } : {}
	);
	$effect(() => {
		(window as unknown as { __map?: Map }).__map = map;
	});
</script>

<button onclick={() => (url = '/a.png')}>First</button>
<button onclick={() => (url = '/b.png')}>Second</button>
<button onclick={() => ratio++}>Change ratio</button>
<button onclick={() => (url = undefined)}>Unmount</button>
<output>{loading}</output>
<MapLibre bind:map {style} class="h-[200px] w-full">
	{#if url}
		<ImageLoader {images} bind:loading><span>Images ready</span></ImageLoader>
	{/if}
</MapLibre>
