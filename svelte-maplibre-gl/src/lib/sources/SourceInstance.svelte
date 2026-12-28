<script lang="ts">
	import { onDestroy, untrack, type Snippet } from 'svelte';
	import type * as maplibregl from 'maplibre-gl';
	import { getMapContext, prepareSourceContext } from '../contexts.svelte.js';

	type Source =
		| maplibregl.GeoJSONSource
		| maplibregl.CanvasSource
		| maplibregl.VectorTileSource
		| maplibregl.RasterTileSource
		| maplibregl.RasterDEMTileSource
		| maplibregl.ImageSource
		| maplibregl.VideoSource;
	type TileSource = maplibregl.VectorTileSource | maplibregl.RasterTileSource | maplibregl.RasterDEMTileSource;

	type Specs = maplibregl.SourceSpecification | maplibregl.CanvasSourceSpecification;

	type Props = {
		id?: string;
		source?: Source;
		children?: Snippet;
	} & Specs;
	let { source = $bindable(undefined), id: _id, children, ...rawSpec }: Props = $props();
	let spec = $derived(rawSpec as Specs);

	const mapCtx = getMapContext();
	const map = mapCtx.map;
	if (!map) throw new Error('Map instance is not initialized.');

	let firstRun = true;
	let destroyed = false;

	const id = untrack(() => _id)!;
	const sourceCtx = prepareSourceContext();
	sourceCtx.id = id;

	// Keep data and other options with setters out of the construction key. In
	// particular, serializing a large GeoJSON collection on each edit is expensive.
	const mutable = new Set([
		'data',
		'tiles',
		'url',
		'coordinates',
		'animate',
		'cluster',
		'clusterMaxZoom',
		'clusterRadius',
		'canvas'
	]);
	const constructionKey = $derived.by(() => {
		const options: Record<string, unknown> = {};
		for (const name of Object.keys(rawSpec)) {
			if (!mutable.has(name)) options[name] = (rawSpec as Record<string, unknown>)[name];
		}
		return JSON.stringify(options);
	});
	const canvas = $derived(spec.type === 'canvas' ? spec.canvas : undefined);

	// The spec to add once the style is writable. Props may be unreadable by then if this unmounts first.
	let queuedSpec: Specs | undefined;

	$effect(() => {
		constructionKey;
		canvas;
		if (firstRun) {
			if (queuedSpec) queuedSpec = untrack(() => $state.snapshot(spec) as Specs);
			return;
		}
		mapCtx.applyStyleEffect((map) =>
			untrack(() => {
				if (destroyed || !map.getSource(id)) return;
				mapCtx.replaceSource(id, $state.snapshot(spec) as Specs);
				source = map.getSource(id);
			})
		);
	});

	// A style rebuild can replace the source while keeping its ID.
	const refreshSource = () => {
		if (!firstRun) source = map.getSource(id);
	};
	map.on('style.load', refreshSource);

	// Defer addSource to a microtask so markup order (top-down script body
	// execution) is preserved and OLD destroys from a {#key} re-render run
	// first.
	queueMicrotask(() => {
		if (!firstRun) return;
		queuedSpec = $state.snapshot(spec) as Specs;
		mapCtx.addSource(id, () => queuedSpec!);
		mapCtx.waitForStyleLoaded((map) => {
			queuedSpec = undefined;
			if (destroyed) return;
			source = map.getSource(id);
			firstRun = false;
		});
	});

	$effect(() => {
		if (source && spec.type !== 'canvas' && spec.type !== 'video' && spec.type !== 'image') {
			source.maxzoom = spec.maxzoom ?? 22;
			if (spec.type !== 'geojson') {
				source.minzoom = spec.minzoom ?? 0;
			}
		}
	});
	$effect(() => {
		if (
			source &&
			'setTiles' in source &&
			(spec.type === 'vector' || spec.type === 'raster' || spec.type === 'raster-dem')
		) {
			spec.tiles;

			if (firstRun) {
				return;
			}

			// if there is a TileJSON url specified, do not set tiles since
			// they will be retrieved from the TileJSON resource instead
			if (spec.url) {
				return;
			}

			const isDifferentTilesArray =
				!source.tiles ||
				!spec.tiles ||
				spec.tiles.length !== source.tiles.length ||
				spec.tiles.some((tile, index) => tile !== (source as TileSource).tiles[index]);
			if (!isDifferentTilesArray) {
				return;
			}

			source.setTiles(spec.tiles ?? []);
		}
	});
	$effect(() => {
		if (source && (spec.type === 'vector' || spec.type === 'raster' || spec.type === 'raster-dem')) {
			spec.url;
			if (!firstRun && 'setUrl' in source && spec.url !== source.url) {
				source.setUrl(spec.url as string);
			}
		}
	});
	$effect(() => {
		if (source && spec.type === 'image') {
			spec.url;
			if (!firstRun && spec.url) {
				(source as maplibregl.ImageSource).updateImage({ url: spec.url });
			}
		}
	});
	$effect(() => {
		if (source && (spec.type === 'image' || spec.type === 'video' || spec.type === 'canvas')) {
			spec.coordinates;
			if (!firstRun) {
				if (!('setCoordinates' in source)) throw new Error('setCoordinates method is not supported');
				source.setCoordinates(spec.coordinates);
			}
		}
	});
	$effect(() => {
		if (spec.type === 'canvas') {
			spec.animate;
			if (source && !firstRun) {
				const cs = source as maplibregl.CanvasSource;
				cs.animate = spec.animate ?? true;
				cs.animate ? cs.play() : cs.pause();
			}
		}
	});
	$effect(() => {
		if (source && spec.type === 'geojson') {
			spec.data;
			if (!firstRun) {
				// TODO: support differential update ? (updateData)
				(source as maplibregl.GeoJSONSource).setData(spec.data);
			}
		}
	});
	$effect(() => {
		if (source && spec.type === 'geojson') {
			spec.cluster;
			spec.clusterMaxZoom;
			spec.clusterRadius;
			if (!firstRun) {
				(source as maplibregl.GeoJSONSource).setClusterOptions({
					cluster: spec.cluster,
					clusterMaxZoom: spec.clusterMaxZoom,
					clusterRadius: spec.clusterRadius
				});
			}
		}
	});

	onDestroy(() => {
		destroyed = true;
		map.off('style.load', refreshSource);
		// Suppress the queued microtask if it hasn't fired yet (rapid mount/unmount).
		firstRun = false;
		mapCtx.removeSource(id);
		source = undefined;
	});
</script>

{@render children?.()}
