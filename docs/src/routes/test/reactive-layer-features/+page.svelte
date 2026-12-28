<script lang="ts">
	import 'svelte-maplibre-gl/vite';
	import type { FeatureCollection, Point } from 'geojson';
	import type { CircleLayerSpecification, FilterSpecification, Map, MapGeoJSONFeature } from 'maplibre-gl';
	import { CircleLayer, GeoJSONSource, MapLibre, QuerySourceFeatures } from 'svelte-maplibre-gl';

	const data: FeatureCollection<Point> = {
		type: 'FeatureCollection',
		features: [
			{ type: 'Feature', geometry: { type: 'Point', coordinates: [0.2, 0.2] }, properties: { name: 'First point' } },
			{ type: 'Feature', geometry: { type: 'Point', coordinates: [0.3, 0.3] }, properties: { name: 'Second point' } }
		]
	};

	let buffer = $state(0);
	let removable = $state.raw<{ data: typeof data } | undefined>({ data });
	let beforeId = $state<string>();
	let layerId = $state('point-layer');
	let features = $state.raw<MapGeoJSONFeature[]>([]);
	let map = $state.raw<Map>();
	let paint = $state<NonNullable<CircleLayerSpecification['paint']>>({ 'circle-radius': 4 });
	let layout = $state<NonNullable<CircleLayerSpecification['layout']>>({ visibility: 'visible' });
	let filter = $state<['==', ['get', string], string]>(['==', ['get', 'name'], 'First point']);

	$effect(() => {
		(window as unknown as { __map?: Map }).__map = map;
	});

	$effect(() => {
		(window as unknown as { __features: MapGeoJSONFeature[] }).__features = features;
	});

	function updateLayer() {
		paint['circle-radius'] = Number(paint['circle-radius']) + 3;
		layout.visibility = layout.visibility === 'visible' ? 'none' : 'visible';
		filter[2] = filter[2] === 'First point' ? 'Second point' : 'First point';
	}
</script>

<button
	onclick={() => {
		delete paint['circle-radius'];
		delete layout.visibility;
	}}>Reset layer</button
>
<button onclick={updateLayer}>Update layer</button>
<button onclick={() => (buffer = 77)}>Change buffer</button>
<button onclick={() => (removable = undefined)}>Remove source</button>
<button onclick={() => (beforeId = 'anchor')}>Move before anchor</button>
<button onclick={() => (beforeId = undefined)}>Move to top</button>
<button onclick={() => (layerId = 'renamed')}>Rename layer</button>
<MapLibre bind:map style="/reactive-layer-style.json" class="h-[200px] w-full" zoom={7} center={[0.25, 0.25]}>
	{#if removable}<GeoJSONSource id="removable" data={removable.data} />{/if}
	<GeoJSONSource id="points" {data} {buffer}>
		<CircleLayer id={layerId} {beforeId} {paint} {layout} filter={filter satisfies FilterSpecification} />
		<QuerySourceFeatures bind:features>
			{#snippet children(feature)}
				<span data-point>{feature.properties.name}</span>
			{/snippet}
		</QuerySourceFeatures>
	</GeoJSONSource>
</MapLibre>
