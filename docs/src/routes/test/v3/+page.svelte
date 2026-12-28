<script lang="ts">
	import 'svelte-maplibre-gl/vite';
	import { replaceState } from '$app/navigation';
	import { page } from '$app/state';
	import {
		MapLibre,
		Marker,
		Popup,
		Hash,
		GeoJSONSource,
		CustomControl,
		CanvasSource,
		CircleLayer,
		BackgroundLayer,
		FeatureState,
		QuerySourceFeatures,
		type CameraState
	} from 'svelte-maplibre-gl';
	import type * as gl from 'maplibre-gl';
	const style: gl.StyleSpecification = { version: 8, sources: {}, layers: [] };
	const data = {
		type: 'Feature' as const,
		id: 1,
		properties: {},
		geometry: { type: 'Point' as const, coordinates: [0.5, 0.5] }
	};
	let map = $state.raw<gl.Map>();
	let marker = $state.raw<gl.Marker>();
	let popup = $state.raw<gl.Popup>();
	let source = $state.raw<gl.GeoJSONSource>();
	let camera = $state<CameraState>();
	let firstCanvas = $state<HTMLCanvasElement>();
	let secondCanvas = $state<HTMLCanvasElement>();
	let alternate = $state(false);
	let sibling = $state(false);
	let pairSource = $state(false);
	let pairLayer = $state(false);
	let tempBuffer = $state(0);
	let anchored = $state(false);
	let changed = $state(false);
	let rename = $state(false);
	let replaceSource = $state(false);
	const sourceId = $derived(replaceSource ? 'second' : 'first');
	let buffer = $state(0);
	let loads = $state(0);
	let idle = $state(false);
	let hash = $state(false);
	let active = $derived(['target', { active: changed }]);
	$effect(() => {
		Object.assign(window, { __v3: { map, marker, popup, source, camera } });
	});
</script>

<button onclick={() => (camera = { center: [2, 3], zoom: 4, bearing: 10 })}>Camera</button>
<button onclick={() => (changed = !changed)}>Options</button>
<button onclick={() => (rename = !rename)}>Layer</button>
<button onclick={() => (replaceSource = !replaceSource)}>Source</button>
<button
	onclick={() => {
		replaceSource = !replaceSource;
		rename = !rename;
	}}>Both IDs</button
>
<button
	onclick={() => {
		const next = !(pairSource && pairLayer);
		pairSource = next;
		pairLayer = next;
	}}>Pair</button
>
<button
	onclick={() => {
		if (!pairSource) tempBuffer += 33;
		pairSource = !pairSource;
	}}>Temp source</button
>
<button onclick={() => (pairLayer = !pairLayer)}>Temp layer</button>
<button onclick={() => (anchored = !anchored)}>Anchored</button>
<button onclick={() => (idle = !idle)}>Idle</button>
<button onclick={() => (hash = !hash)}>Hash</button>
<button onclick={() => buffer++}>Buffer</button>
<button onclick={() => (sibling = !sibling)}>Sibling</button>
<button onclick={() => (alternate = !alternate)}>Alternate</button>
<canvas hidden id="canvas-a" bind:this={firstCanvas}></canvas>
<canvas hidden id="canvas-b" bind:this={secondCanvas}></canvas>
<output>{loads}</output>
<MapLibre bind:map bind:camera zoom={3} {style} class={['h-[300px]', active]} onstyleload={() => loads++}>
	<CustomControl class={['control-test', { highlight: alternate }]}>Control</CustomControl>
	{#if firstCanvas && secondCanvas}
		<CanvasSource
			id="canvas"
			animate={false}
			canvas={alternate ? secondCanvas : firstCanvas}
			coordinates={[
				[0, 1],
				[1, 1],
				[1, 0],
				[0, 0]
			]}
		/>
	{/if}
	<GeoJSONSource lineMetrics={alternate} id={sourceId} {data} {buffer} bind:source>
		<CircleLayer id={rename ? 'new' : 'old'} />
		<FeatureState id={1} state={{ selected: true }} />
		<QuerySourceFeatures updateOn={idle ? 'idle' : 'render'} />
	</GeoJSONSource>
	{#if sibling}<CircleLayer id="sibling" source={sourceId} />{/if}
	<BackgroundLayer id="last" paint={{ 'background-opacity': 0 }} />
	{#if pairSource}
		<GeoJSONSource id="temporary" {data} buffer={tempBuffer} />
	{/if}
	{#if pairLayer}
		<CircleLayer id="temporary-layer" source="temporary" />
	{/if}
	{#if anchored}
		<CircleLayer id={rename ? 'after' : 'before'} source={sourceId} beforeId="last" />
		<CircleLayer id="between" source={sourceId} beforeId="last" />
	{/if}
	<Marker scale={alternate ? 2 : 1} bind:marker lnglat={[0, 0]} color={changed ? 'red' : 'blue'} class={active} />
	<Popup
		anchor={alternate ? 'left' : 'right'}
		bind:popup
		lnglat={[0, 0]}
		closeButton={changed}
		closeOnClick={false}
		class={active}>hello</Popup
	>
	{#if hash}<Hash name="map" replace={(url) => replaceState(url, page.state)} />{/if}
</MapLibre>
