<script lang="ts">
	import { getAbortSignal, onDestroy, tick, untrack, type Snippet } from 'svelte';
	import type * as maplibregl from 'maplibre-gl';
	import { getMapContext, getSourceContext, prepareLayerContext } from '../contexts.svelte.js';
	import { resetLayerEventListener } from '../utils.js';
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

	const uid = $props.id();
	let id = $derived(_id ?? `svmlgl-layer-${uid}`);
	const layerCtx = prepareLayerContext();
	layerCtx.id = untrack(() => id);
	const inherited = untrack(() => (type !== 'background' && !sourceId ? getSourceContext() : undefined));

	const slot = inherited?.nextLayer ?? 0;
	if (inherited) inherited.nextLayer++;
	const slotKey = `index:${slot}`;

	function createLayerObject(minzoom: number | undefined, maxzoom: number | undefined) {
		const layer = {
			id,
			type,
			layout: $state.snapshot(layout) ?? {},
			paint: $state.snapshot(paint) ?? {}
		} as maplibregl.LayerSpecification;

		if (layer.type !== 'background') {
			layer.source = sourceId ?? (inherited ?? getSourceContext()).id;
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

	// A sibling source with a new ID is registered in a mount microtask.
	// Keep all mutations in effect order and cancel stale work on teardown.
	function applyLayerEffect(update: (map: maplibregl.Map) => void) {
		const source = untrack(() => sourceId);
		if (source && !mapCtx.map?.getSource(source)) {
			const signal = getAbortSignal();
			void tick().then(() => mapCtx.waitForStyleLoaded(update, { signal }));
		} else {
			mapCtx.applyStyleEffect(update);
		}
	}

	let mountedId = untrack(() => id);
	$effect(() => {
		const nextId = id;
		sourceId;
		sourceLayer;
		type;
		layerCtx.id = nextId;
		if (firstRun) return;
		const next = untrack(() => createLayerObject(minzoom, maxzoom));
		applyLayerEffect((map) => {
			const order = map.getLayersOrder();
			const index = order.indexOf(mountedId);
			const anchor = index >= 0 ? order[index + 1] : untrack(() => beforeId);
			mapCtx.removeLayer(mountedId);
			mapCtx.addLayer(next, anchor);
			mountedId = nextId;
			// The new layer already has these. Diffing against the old ones would unset properties of the old type.
			prevPaint = next.paint ?? {};
			prevLayout = next.layout ?? {};
		});
	});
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
		mountedId = id;
		// A source remount can change both IDs. Fall back to the child's markup position.
		const anchor = inherited?.positions.get(`id:${id}`) ?? inherited?.positions.get(slotKey);
		inherited?.positions.delete(`id:${id}`);
		inherited?.positions.delete(slotKey);
		mapCtx.addLayer(
			createLayerObject(minzoom, maxzoom),
			beforeId ?? (anchor && mapCtx.map?.getLayer(anchor) ? anchor : undefined)
		);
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
			applyLayerEffect((map) => {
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
			});
		}
	});

	let prevLayout: Record<string, unknown> = untrack(() => $state.snapshot(layout) ?? {});
	$effect(() => {
		const nextLayout = $state.snapshot(layout) ?? {};
		if (!firstRun) {
			applyLayerEffect((map) => {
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
			});
		}
	});

	$effect(() => {
		minzoom;
		maxzoom;
		if (!firstRun) {
			applyLayerEffect((map) => {
				setLayerZoomRange(map, minzoom, maxzoom);
			});
		}
	});

	$effect(() => {
		const nextFilter = $state.snapshot(filter) as maplibregl.FilterSpecification;
		if (!firstRun) {
			applyLayerEffect((map) => map.setFilter(id, nextFilter));
		}
	});

	$effect(() => {
		const anchor = beforeId;
		if (firstRun) return;
		// Renaming already preserves the current position. Only move on a new anchor.
		applyLayerEffect((map) => map.moveLayer(mountedId, anchor));
	});

	onDestroy(() => {
		// Suppress the queued microtask if it hasn't fired yet (rapid mount/unmount).
		firstRun = false;
		const map = mapCtx.map;
		if (inherited && map?.style && map.getLayer(mountedId)) {
			// A keyed source replacement also removes sibling layers. Use the next external layer as the anchor.
			const order = map.getLayersOrder();
			const anchor = order
				.slice(order.indexOf(mountedId) + 1)
				.find((key) => map.getLayer(key)?.source !== inherited.id);
			if (anchor) {
				const key = `id:${mountedId}`;
				inherited.positions.set(key, anchor);
				inherited.positions.set(slotKey, anchor);
				// A replacement reads the anchor in its addLayer microtask. Discard unused entries.
				void tick().then(() => {
					inherited.positions.delete(key);
					inherited.positions.delete(slotKey);
				});
			}
		}
		mapCtx.removeLayer(mountedId);
	});
</script>

{@render children?.()}
