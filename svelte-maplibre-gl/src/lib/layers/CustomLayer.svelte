<script lang="ts">
	// https://maplibre.org/maplibre-gl-js/docs/API/interfaces/CustomLayerInterface/

	import { onDestroy, untrack, type Snippet } from 'svelte';
	import type * as maplibregl from 'maplibre-gl';
	import { getMapContext, prepareLayerContext } from '../contexts.svelte.js';
	import { resetLayerEventListener } from '../utils.js';
	import type { MapLayerEventProps } from './common.js';

	interface Props extends MapLayerEventProps {
		id?: string;
		beforeId?: string;
		implementation: Omit<maplibregl.CustomLayerInterface, 'id' | 'type'>;
		children?: Snippet;
	}

	let {
		id: _id,
		beforeId,
		implementation,
		children,

		// Events
		// https://maplibre.org/maplibre-gl-js/docs/API/type-aliases/MapLayerEventType/
		onclick,
		ondblclick,
		onmousedown,
		onmouseup,
		onmousemove,
		onmouseenter,
		onmouseleave,
		onmouseover,
		onmouseout,
		oncontextmenu,
		ontouchstart,
		ontouchend,
		ontouchcancel
	}: Props = $props();

	const mapCtx = getMapContext();
	if (!mapCtx.map) throw new Error('Map instance is not initialized.');

	const uid = $props.id();
	const id = untrack(() => _id) ?? `svmlgl-layer-${uid}`;
	prepareLayerContext().id = id;
	const customLayer = untrack(() => {
		// Each mount owns its ID. Keep class methods bound to the original instance,
		// including implementations that use private fields.
		const layer = Object.create(implementation, {
			id: { value: id, enumerable: true },
			type: { value: 'custom', enumerable: true }
		}) as maplibregl.CustomLayerInterface;
		for (const name of ['onAdd', 'onRemove', 'render', 'prerender', 'renderToTerrainTile'] as const) {
			const method = Reflect.get(implementation, name);
			if (typeof method === 'function') Object.defineProperty(layer, name, { value: method.bind(implementation) });
		}
		return layer;
	});

	let firstRun = true;
	mapCtx.addLayer(
		customLayer,
		untrack(() => beforeId)
	);

	$effect(() => resetLayerEventListener(mapCtx.map, 'click', id, onclick));
	$effect(() => resetLayerEventListener(mapCtx.map, 'dblclick', id, ondblclick));
	$effect(() => resetLayerEventListener(mapCtx.map, 'mousedown', id, onmousedown));
	$effect(() => resetLayerEventListener(mapCtx.map, 'mouseup', id, onmouseup));
	$effect(() => resetLayerEventListener(mapCtx.map, 'mousemove', id, onmousemove));
	$effect(() => resetLayerEventListener(mapCtx.map, 'mouseenter', id, onmouseenter));
	$effect(() => resetLayerEventListener(mapCtx.map, 'mouseleave', id, onmouseleave));
	$effect(() => resetLayerEventListener(mapCtx.map, 'mouseover', id, onmouseover));
	$effect(() => resetLayerEventListener(mapCtx.map, 'mouseout', id, onmouseout));
	$effect(() => resetLayerEventListener(mapCtx.map, 'contextmenu', id, oncontextmenu));
	$effect(() => resetLayerEventListener(mapCtx.map, 'touchstart', id, ontouchstart));
	$effect(() => resetLayerEventListener(mapCtx.map, 'touchend', id, ontouchend));
	$effect(() => resetLayerEventListener(mapCtx.map, 'touchcancel', id, ontouchcancel));

	$effect(() => {
		beforeId;
		if (firstRun) return;
		mapCtx.waitForStyleLoaded((map) => {
			map.moveLayer(id, beforeId);
		});
	});

	$effect(() => {
		firstRun = false;
	});

	onDestroy(() => {
		mapCtx.removeLayer(id);
	});
</script>

{@render children?.()}
