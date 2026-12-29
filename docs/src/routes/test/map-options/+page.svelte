<script lang="ts">
	import 'svelte-maplibre-gl/vite';
	import type { Map, Point, StyleSpecification, TransformStyleFunction } from 'maplibre-gl';
	import { BackgroundLayer, FontFaces, Glyphs, MapLibre } from 'svelte-maplibre-gl';

	function createStyle(color: string): StyleSpecification {
		return {
			version: 8,
			glyphs: `https://example.com/${color === '#ffffff' ? 'first' : 'second'}/{fontstack}/{range}.pbf`,
			sources: {},
			layers: [{ id: 'base', type: 'background', paint: { 'background-color': color } }]
		};
	}

	let map = $state.raw<Map>();
	let style = $state.raw(createStyle('#ffffff'));
	let dragRotate = $state.raw<{ around: 'center'; movement: 'linear' | 'circular' } | { around: 'pointer' }>({
		around: 'pointer'
	});
	let boxResult = $state('');
	const recordBox = (name: string) => (target: Map, start: Point, end: Point, event: MouseEvent) => {
		boxResult = [name, target === map, end.x - start.x, end.y - start.y, event.type].join(':');
	};
	let boxZoom = $state<boolean | { boxZoomEnd: ReturnType<typeof recordBox> } | undefined>(true);
	let offset = $state<number | undefined>(0.25);
	let showFonts = $state(true);
	let font = $state('one');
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
<button onclick={() => (boxZoom = { boxZoomEnd: recordBox('first') })}>Custom box</button>
<button
	onclick={() => {
		if (typeof boxZoom === 'object') boxZoom.boxZoomEnd = recordBox('second');
	}}>Change box</button
>
<button onclick={() => (boxZoom = false)}>Disable box</button>
<button onclick={() => (boxZoom = true)}>Default box</button>
<button onclick={() => (boxZoom = undefined)}>Clear box</button>
<output data-testid="box-result">{boxResult}</output>
<output data-testid="style-loads">{styleLoads}</output>
<button onclick={() => (offset = 0.5)}>Change offset</button>
<button onclick={() => (offset = undefined)}>Clear offset</button>
<button onclick={() => (font = 'two')}>Change fonts</button>
<button onclick={() => (showFonts = false)}>Remove fonts</button>
<button onclick={() => (mounted = !mounted)}>Toggle map</button>
<button onclick={() => (touchZoomRotate = !touchZoomRotate)}>Toggle touch</button>
{#if mounted}
	<MapLibre
		bind:map
		{boxZoom}
		zoomSnapOffset={offset}
		{touchZoomRotate}
		{style}
		{transformStyle}
		{dragRotate}
		{...events}
		class="h-[200px] w-full"
	>
		{#if showFonts}
			<Glyphs url={`https://example.com/${font}/{fontstack}/{range}.pbf`} />
			<FontFaces value={{ Demo: `https://example.com/${font}.woff2` }} />
		{/if}
		<BackgroundLayer id="overlay" paint={{ 'background-opacity': 0.1 }} />
	</MapLibre>
{/if}
