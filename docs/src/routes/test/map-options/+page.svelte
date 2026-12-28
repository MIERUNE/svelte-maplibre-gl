<script lang="ts">
	import 'svelte-maplibre-gl/vite';
	import type { Map, StyleSpecification, TransformStyleFunction } from 'maplibre-gl';
	import { BackgroundLayer, MapLibre } from 'svelte-maplibre-gl';

	function createStyle(color: string): StyleSpecification {
		return {
			version: 8,
			sources: {},
			layers: [{ id: 'base', type: 'background', paint: { 'background-color': color } }]
		};
	}

	let map = $state.raw<Map>();
	let style = $state.raw(createStyle('#ffffff'));
	let dragRotate = $state.raw<{ around: 'center'; movement: 'linear' | 'circular' } | { around: 'pointer' }>({
		around: 'pointer'
	});
	let mounted = $state(true);
	let touchZoomRotate = $state(true);
	let styleLoads = $state(0);
	const events = { 'onstyle.load': () => (styleLoads += 1) };
	const transformStyle: TransformStyleFunction = (_, next) => ({
		...next,
		layers: [...next.layers, { id: 'transformed', type: 'background' }]
	});

	$effect(() => {
		(window as unknown as { __map?: Map }).__map = map;
	});
</script>

<button onclick={() => (style = createStyle('#000000'))}>Switch style</button>
<button onclick={() => (dragRotate = { around: 'center', movement: 'linear' })}>Use linear rotation</button>
<output data-testid="style-loads">{styleLoads}</output>
<button onclick={() => (mounted = !mounted)}>Toggle map</button>
<button onclick={() => (touchZoomRotate = !touchZoomRotate)}>Toggle touch</button>
{#if mounted}
	<MapLibre bind:map {touchZoomRotate} {style} {transformStyle} {dragRotate} {...events} class="h-[200px] w-full">
		<BackgroundLayer id="overlay" paint={{ 'background-opacity': 0.1 }} />
	</MapLibre>
{/if}
