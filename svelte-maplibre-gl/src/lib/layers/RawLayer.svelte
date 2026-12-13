<script lang="ts">
	import { onDestroy, untrack, type Snippet } from 'svelte';
	import type * as maplibregl from 'maplibre-gl';
	import { getMapContext, getSourceContext, prepareLayerContext } from '../contexts.svelte.js';
	import { generateLayerID, resetLayerEventListener } from '../utils.js';
	import type { MapLayerEventProps } from './common.js';

	interface Props
		extends Omit<maplibregl.LayerSpecification, 'id' | 'source' | 'source-layer' | 'filter'>, MapLayerEventProps {
		id?: string;
		source?: string;
		beforeId?: string;
		filter?: maplibregl.FilterSpecification;
		'source-layer'?: string;
		children?: Snippet;
	}

	let {
		id: _id,
		source: sourceId,
		beforeId,
		type,
		paint,
		layout,
		filter,
		'source-layer': sourceLayer,
		maxzoom,
		minzoom,
		metadata,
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

	const id = untrack(() => _id) ?? generateLayerID();
	const layerCtx = prepareLayerContext();
	layerCtx.id = id;

	function createLayerObject(minzoom: number | undefined, maxzoom: number | undefined) {
		const layer = {
			id,
			type,
			layout: $state.snapshot(layout) ?? {},
			paint: $state.snapshot(paint) ?? {}
		} as maplibregl.LayerSpecification;

		if (layer.type !== 'background') {
			layer.source = sourceId ?? getSourceContext().id;
		}

		if (maxzoom !== undefined) {
			layer.maxzoom = maxzoom;
		}
		if (minzoom !== undefined) {
			layer.minzoom = minzoom;
		}
		if (metadata !== undefined) {
			layer.metadata = metadata;
		}
		if (layer.type !== 'background') {
			if (sourceLayer) {
				layer['source-layer'] = sourceLayer;
			}
			if (filter) {
				// @ts-expect-error: ignore
				layer.filter = $state.snapshot(filter) as maplibregl.FilterSpecification;
			}
		}

		return layer;
	}

	const addLayerObj = untrack(() => createLayerObject(minzoom, maxzoom));
	const defaultMinzoom = 0;
	const defaultMaxzoom = 24;

	function setLayerZoomRange(map: maplibregl.Map, minzoom: number | undefined, maxzoom: number | undefined) {
		const layer = map.getLayer(id);
		if (!layer) {
			return;
		}

		const nextMinzoom = minzoom ?? defaultMinzoom;
		const nextMaxzoom = maxzoom ?? defaultMaxzoom;
		if (layer.minzoom !== nextMinzoom || layer.maxzoom !== nextMaxzoom) {
			map.setLayerZoomRange(id, nextMinzoom, nextMaxzoom);
		}
	}

	// Defer addLayer to a microtask so:
	//  1. markup order (top-down script body execution) is preserved across
	//     siblings, which keeps `beforeId` references and z-ordering intuitive
	//  2. any OLD destroys from a {#key} re-render run synchronously first,
	//     so this layer's add doesn't collide with the previous mount (#137)
	let firstRun = true;
	queueMicrotask(() => {
		if (!firstRun) return;
		firstRun = false;
		mapCtx.addLayer(addLayerObj, beforeId);
	});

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

	let prevPaint: Record<string, unknown> = untrack(() => $state.snapshot(paint) ?? {});
	$effect(() => {
		const nextPaint = $state.snapshot(paint) ?? {};
		if (!firstRun) {
			const abortController = new AbortController();
			mapCtx.waitForStyleLoaded(
				(map) => {
					// eslint-disable-next-line svelte/prefer-svelte-reactivity
					const keysRemoved = new Set(Object.keys(prevPaint));
					for (const [key, value] of Object.entries(nextPaint)) {
						keysRemoved.delete(key);
						if (prevPaint[key] !== value) {
							map.setPaintProperty(id, key as keyof maplibregl.AllPaintProperties, value);
						}
					}
					for (const key of keysRemoved) {
						map.setPaintProperty(id, key as keyof maplibregl.AllPaintProperties, undefined);
					}
					prevPaint = nextPaint;
				},
				{ signal: abortController.signal }
			);
			return () => abortController.abort();
		}
	});

	let prevLayout: Record<string, unknown> = untrack(() => $state.snapshot(layout) ?? {});
	$effect(() => {
		const nextLayout = $state.snapshot(layout) ?? {};
		if (!firstRun) {
			const abortController = new AbortController();
			mapCtx.waitForStyleLoaded(
				(map) => {
					// eslint-disable-next-line svelte/prefer-svelte-reactivity
					const keysRemoved = new Set(Object.keys(prevLayout));
					for (const [key, value] of Object.entries(nextLayout)) {
						keysRemoved.delete(key);
						if (prevLayout[key] !== value) {
							map.setLayoutProperty(id, key as keyof maplibregl.AllLayoutProperties, value);
						}
					}
					for (const key of keysRemoved) {
						map.setLayoutProperty(id, key as keyof maplibregl.AllLayoutProperties, undefined);
					}
					prevLayout = nextLayout;
				},
				{ signal: abortController.signal }
			);
			return () => abortController.abort();
		}
	});

	$effect(() => {
		minzoom;
		maxzoom;
		if (!firstRun) {
			mapCtx.waitForStyleLoaded((map) => {
				setLayerZoomRange(map, minzoom, maxzoom);
			});
		}
	});

	$effect(() => {
		const nextFilter = $state.snapshot(filter) as maplibregl.FilterSpecification;
		if (!firstRun) {
			const abortController = new AbortController();
			mapCtx.waitForStyleLoaded((map) => map.setFilter(id, nextFilter), { signal: abortController.signal });
			return () => abortController.abort();
		}
	});

	$effect(() => {
		beforeId;
		if (firstRun) return;
		mapCtx.waitForStyleLoaded((map) => {
			map.moveLayer(id, beforeId);
		});
	});

	onDestroy(() => {
		// Suppress the queued microtask if it hasn't fired yet (rapid mount/unmount).
		firstRun = false;
		mapCtx.removeLayer(id);
	});
</script>

{@render children?.()}
