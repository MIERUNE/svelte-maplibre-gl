<script lang="ts">
	import { clsx } from 'clsx';
	import type { ClassValue } from 'svelte/elements';
	// https://maplibre.org/maplibre-gl-js/docs/API/classes/Map/

	import { getAbortSignal, onDestroy, untrack, type Snippet } from 'svelte';
	import * as maplibregl from 'maplibre-gl';
	import { prepareMapContext } from '../contexts.svelte.js';
	import {
		formatLngLat,
		getCamera,
		getUpdateTransform,
		cameraSnapshot,
		resetEventListener,
		setBoxZoomEnd,
		setMissingStyleImageResolver,
		type MissingStyleImageResolver,
		setTransformCameraUpdate,
		wouldChangePadding
	} from '../utils.js';

	type RollEvent = maplibregl.MapLibreEvent<MouseEvent | TouchEvent | undefined>;
	type RollEventType = {
		rollstart: RollEvent;
		roll: RollEvent;
		rollend: RollEvent;
	};
	// MapLibre GL JS 6.x dropped `tiledataloading` from MapEventType. Keep the prop available on
	// both versions, but take the payload from MapEventType when the key exists (5.x) so the type
	// stays exact.
	type TileDataLoadingEvent = maplibregl.MapEventType extends { tiledataloading: infer T }
		? T
		: maplibregl.MapSourceDataEvent;
	type StyleLoadEvent = maplibregl.MapEventType extends { 'style.load': infer T }
		? T
		: maplibregl.MapLibreEvent<undefined>;
	type SupportedMapEventType = maplibregl.MapEventType &
		RollEventType & { tiledataloading: TileDataLoadingEvent; 'style.load': StyleLoadEvent };
	type MapEventName = keyof SupportedMapEventType;
	type MapEventHandlerName = `on${MapEventName}`;
	type MapEventProps = {
		[K in keyof SupportedMapEventType as `on${K}`]?: (ev: SupportedMapEventType[K]) => void;
	};

	const mapEventNames = [
		'boxzoomcancel',
		'boxzoomend',
		'boxzoomstart',
		'click',
		'contextmenu',
		'cooperativegestureprevented',
		'data',
		'dataabort',
		'dataloading',
		'dblclick',
		'drag',
		'dragend',
		'dragstart',
		'error',
		'idle',
		'load',
		'mousedown',
		'mousemove',
		'mouseout',
		'mouseover',
		'mouseup',
		'move',
		'moveend',
		'movestart',
		'pitch',
		'pitchend',
		'pitchstart',
		'projectiontransition',
		'remove',
		'render',
		'resize',
		'rotate',
		'rotateend',
		'rotatestart',
		'rollstart',
		'roll',
		'rollend',
		'sourcedata',
		'sourcedataabort',
		'sourcedataloading',
		'style.load',
		'styledata',
		'styledataloading',
		'styleimagemissing',
		'terrain',
		'tiledataloading',
		'touchcancel',
		'touchend',
		'touchmove',
		'touchstart',
		'webglcontextlost',
		'webglcontextrestored',
		'wheel',
		'zoom',
		'zoomend',
		'zoomstart'
	] as const satisfies readonly MapEventName[];

	const mapEventNameSet = new Set<string>(mapEventNames);

	function isMapEventHandlerName(name: string): name is MapEventHandlerName {
		return name.startsWith('on') && mapEventNameSet.has(name.slice(2));
	}

	interface Props extends Omit<maplibregl.MapOptions, 'container'>, MapEventProps {
		/**
		 * You can access the internal MapLibre GL `Map` instance by binding a variable to this prop.
		 *
		 * This allows you to directly interact with the underlying Map instance, enabling imperative API calls.
		 */
		map?: maplibregl.Map;
		/** Bind an object to receive the complete camera state on movement. */
		camera?: import('../utils.js').CameraState;
		/** Alias for the dotted style.load event. */
		onstyleload?: (event: StyleLoadEvent) => void;
		class?: ClassValue;
		/** Inline CSS `style` for the map container HTML element. Not to be confused with the map's style settings. */
		inlineStyle?: string;
		/** The padding in pixels around the viewport */
		padding?: maplibregl.PaddingOptions;
		/** Offset of the zoom snap grid in zoom levels (MapLibre GL JS 6.23+). */
		zoomSnapOffset?: number;
		/** Vertical field of view in degrees */
		fov?: number;
		/** Cursor style for the map canvas */
		cursor?: string;
		/** Whether a two-finger gesture can rotate the map when `touchZoomRotate` is enabled. */
		touchRotate?: boolean;
		/**
		 * Resolves icons and patterns that the style needs but the map does not have, typically by calling `map.addImage`.
		 * Requires maplibre-gl 6.0.0 or later.
		 */
		missingStyleImageResolver?: MissingStyleImageResolver;
		/** Transforms the base style before it is applied. Initial styles require MapLibre GL JS 6.16+. */
		transformStyle?: maplibregl.TransformStyleFunction;

		// Accessors
		// https://maplibre.org/maplibre-gl-js/docs/API/classes/Map/#accessors
		/** Whether the map will render an outline around each tile and the tile ID. These tile boundaries are useful for debugging. */
		showTileBoundaries?: boolean;
		/** Whether the map will visualize the padding offsets. */
		showPadding?: boolean;
		/** Whether the map will visualize the padding offsets. */
		showCollisionBoxes?: boolean;
		/** Whether the map will render boxes around all symbols in the data source */
		showOverdrawInspector?: boolean;
		/** Whether the map will continuously repaint. This information is useful for analyzing performance. */
		repaint?: boolean;
		vertices?: boolean;

		// Global state
		globalState?: Record<string, unknown>;

		// Snippets
		children?: Snippet<[maplibregl.Map]>;
	}

	let {
		map = $bindable(undefined),
		camera: view = $bindable(),
		onstyleload,
		class: className = '',
		inlineStyle = '',
		children,

		// Others
		padding = $bindable(undefined),
		fov,
		cursor,

		// Accessors
		showTileBoundaries,
		showPadding,
		showCollisionBoxes,
		showOverdrawInspector,
		repaint,
		vertices,

		// Map Options (reactive)
		bearing = $bindable(undefined),
		bearingSnap,
		center = $bindable(undefined),
		centerClampedToGround,
		elevation = $bindable(undefined),
		interactive = undefined,
		maxBounds,
		maxPitch,
		maxZoom,
		minPitch,
		minZoom,
		pitch = $bindable(undefined),
		pixelRatio,
		renderWorldCopies,
		roll = $bindable(undefined),
		style = { version: 8, sources: {}, layers: [] },
		transformRequest,
		transformStyle,
		zoom = $bindable(undefined),
		zoomSnap,
		zoomSnapOffset,
		anisotropicFilterPitch,
		transformConstrain,

		// Map Options (properties)
		boxZoom,
		cancelPendingTileRequestsWhileZooming,
		cooperativeGestures,
		doubleClickZoom,
		dragPan,
		dragRotate,
		keyboard,
		scrollZoom,
		touchPitch,
		touchZoomRotate,
		touchRotate,
		transformCameraUpdate,
		missingStyleImageResolver,

		// Global state
		globalState = {},

		// Map Options (others)
		...restOptions
	}: Props = $props();
	const initialClassName = untrack(() => clsx(className));

	let container: HTMLElement | undefined = $state();

	const mapCtx = prepareMapContext();

	// An unbound $bindable also stores writes locally. Never let our own snapshot
	// mask later individual prop changes. A parent can replace or edit the camera.
	let published: Props['camera'];
	let output: ReturnType<typeof cameraSnapshot> | undefined;
	const input = $derived.by(() => {
		if (!view || view !== published || !output) return view;
		const { center, zoom, bearing, pitch, roll, elevation, padding } = view;
		const point = center && maplibregl.LngLat.convert(center);
		if (
			point?.lng !== output.center.lng ||
			point.lat !== output.center.lat ||
			zoom !== output.zoom ||
			bearing !== output.bearing ||
			pitch !== output.pitch ||
			roll !== output.roll ||
			elevation !== output.elevation ||
			!padding ||
			!output.isPaddingEqual(padding)
		)
			return view;
		return undefined;
	});
	const requested = $derived({
		center: input?.center ?? center,
		zoom: input?.zoom ?? zoom,
		bearing: input?.bearing ?? bearing,
		pitch: input?.pitch ?? pitch,
		roll: input?.roll ?? roll,
		elevation: input?.elevation ?? elevation,
		padding: input?.padding ?? padding
	});
	let initialGlobalStateKeys: string[] = [];
	let prevGlobalState: Map<string, unknown> | undefined;

	$effect(() => {
		if (map || !container) {
			return;
		}
		const initialGlobalState = $state.snapshot(globalState);
		initialGlobalStateKeys = Object.keys(initialGlobalState);
		const options: maplibregl.MapOptions = {
			container,
			...Object.fromEntries(
				Object.entries({
					// Map Options (reactive)
					bearing: requested.bearing,
					bearingSnap,
					center: requested.center,
					centerClampedToGround,
					elevation: requested.elevation,
					interactive,
					maxBounds,
					maxPitch,
					maxZoom,
					minPitch,
					minZoom,
					pitch: requested.pitch,
					pixelRatio,
					renderWorldCopies,
					roll: requested.roll,
					style,
					transformRequest,
					transformStyle,
					zoom: requested.zoom,
					zoomSnap,
					zoomSnapOffset,
					anisotropicFilterPitch,
					transformConstrain,
					// Map Options (Map properties)
					boxZoom,
					cancelPendingTileRequestsWhileZooming,
					cooperativeGestures,
					doubleClickZoom,
					dragPan,
					dragRotate,
					keyboard,
					scrollZoom,
					touchPitch,
					touchZoomRotate,
					transformCameraUpdate,
					// Apply initial state before the first style is loaded (MapLibre 6.14+).
					globalState: initialGlobalState,
					// Map Options (others)
					...restOptions

					// filter out undefined values
				}).filter(([k, v]) => v !== undefined && !isMapEventHandlerName(k))
			)
		};

		map = new maplibregl.Map(options);
		mapCtx.map = map ?? null;
		const currentMap = map;
		currentMap.on('style.load', () => {
			// A style diff fires this event inside setStyle; keep globalState out of the style effect's dependencies.
			untrack(() => syncGlobalState(currentMap, Object.entries($state.snapshot(globalState)), true));
		});

		if (touchRotate === false) {
			map.touchZoomRotate.disableRotation();
		}
		// Set before the first style finishes loading so its images go through the resolver too.
		if (missingStyleImageResolver) {
			setMissingStyleImageResolver(map, missingStyleImageResolver);
		}

		if (requested.padding !== undefined) {
			map.setPadding(requested.padding);
		}
		// Accessor props are not part of MapOptions, so apply their initial values here.
		if (showTileBoundaries !== undefined) {
			map.showTileBoundaries = showTileBoundaries;
		}
		if (showPadding !== undefined) {
			map.showPadding = showPadding;
		}
		if (showCollisionBoxes !== undefined) {
			map.showCollisionBoxes = showCollisionBoxes;
		}
		if (showOverdrawInspector !== undefined) {
			map.showOverdrawInspector = showOverdrawInspector;
		}
		if (repaint !== undefined) {
			map.repaint = repaint;
		}
		if (vertices !== undefined) {
			map.vertices = vertices;
		}
		if (cursor) {
			map.getCanvas().style.cursor = cursor;
		}

		map.on('move', () => {
			if (!map) {
				return;
			}
			const tr = cameraSnapshot(map);
			view = {
				center: tr.center.toArray(),
				zoom: tr.zoom,
				bearing: tr.bearing,
				pitch: tr.pitch,
				roll: tr.roll,
				elevation: tr.elevation,
				padding: { ...tr.padding }
			};
			output = tr;
			published = untrack(() => view);
			if (center) {
				const _center = maplibregl.LngLat.convert(center);
				if (_center.lat !== tr.center.lat || _center.lng !== tr.center.lng) {
					center = formatLngLat(center, tr.center);
				}
			} else {
				center = tr.center;
			}
			if (tr.zoom !== zoom) {
				zoom = tr.zoom;
			}
			if (tr.bearing !== bearing) {
				bearing = tr.bearing;
			}
			if (tr.pitch !== pitch) {
				pitch = tr.pitch;
			}
			if (tr.roll !== roll) {
				roll = tr.roll;
			}
			if (tr.elevation !== elevation) {
				elevation = tr.elevation;
			}
			if (padding && !tr.isPaddingEqual(padding)) {
				padding = map.getPadding();
			}
		});
	});

	function syncGlobalState(map: maplibregl.Map, entries: [string, unknown][], styleChanged = false) {
		const nextState = new Map(entries);
		const appliedState = styleChanged ? new Map(Object.entries(map.getGlobalState())) : prevGlobalState;
		// A new style can restore values from the map's constructor options.
		const previousKeys =
			styleChanged || !prevGlobalState
				? new Set([...initialGlobalStateKeys, ...(prevGlobalState?.keys() ?? [])])
				: prevGlobalState.keys();
		for (const key of previousKeys) {
			if (!nextState.has(key)) map.setGlobalStateProperty(key, null);
		}
		for (const [key, value] of nextState) {
			if (!appliedState?.has(key) || appliedState.get(key) !== value) {
				map.setGlobalStateProperty(key, value);
			}
		}
		prevGlobalState = nextState;
	}

	$effect(() => {
		if (!mapCtx.map) {
			return;
		}

		const entries = Object.entries($state.snapshot(globalState));
		mapCtx.applyStyleEffect((map) => syncGlobalState(map, entries));
	});

	// Events
	function registerMapEventListener(type: MapEventName) {
		$effect(() =>
			resetEventListener(map, type, restOptions[`on${type}` as MapEventHandlerName] as maplibregl.Listener | undefined)
		);
	}
	mapEventNames.forEach(registerMapEventListener);
	$effect(() => resetEventListener(map, 'style.load', onstyleload));

	let firstRun = true;

	let prevClassNames = initialClassName.split(/\s+/).filter(Boolean);
	$effect(() => {
		const next = clsx(className).split(/\s+/).filter(Boolean);
		if (!container || firstRun) {
			prevClassNames = next;
			return;
		}

		const nextSet = new Set(next);
		for (const className of prevClassNames) {
			if (!nextSet.has(className)) container.classList.remove(className);
		}

		const prevSet = new Set(prevClassNames);
		for (const className of next) {
			if (!prevSet.has(className)) container.classList.add(className);
		}

		prevClassNames = next;
	});

	// Others
	$effect(() => {
		if (fov !== undefined) {
			map?.setVerticalFieldOfView(fov);
		}
	});
	$effect(() => {
		cursor;
		if (map && !firstRun) {
			map.getCanvas().style.cursor = cursor ?? '';
		}
	});

	// Accessors
	$effect(() => {
		if (map && showTileBoundaries !== undefined && !firstRun) {
			map.showTileBoundaries = showTileBoundaries;
		}
	});
	$effect(() => {
		if (map && showPadding !== undefined && !firstRun) {
			map.showPadding = showPadding;
		}
	});
	$effect(() => {
		if (map && showCollisionBoxes !== undefined && !firstRun) {
			map.showCollisionBoxes = showCollisionBoxes;
		}
	});
	$effect(() => {
		if (map && showOverdrawInspector !== undefined && !firstRun) {
			map.showOverdrawInspector = showOverdrawInspector;
		}
	});
	$effect(() => {
		if (map && repaint !== undefined && !firstRun) {
			map.repaint = repaint;
		}
	});
	$effect(() => {
		if (map && vertices !== undefined && !firstRun) {
			map.vertices = vertices;
		}
	});

	// Map Options (reactive)
	$effect(() => {
		const { center, zoom, bearing, pitch, roll, elevation, padding } = requested;
		if (!firstRun && map) {
			const camera = getCamera(map);
			const tr = getUpdateTransform(camera) ?? cameraSnapshot(map);
			let jumpTo: maplibregl.JumpToOptions = {};
			let changed = false;

			function notAlmostEqual(a: number, b: number) {
				// The globe projection causes rounding errors, so we need to allow for a small difference
				return Math.abs(a - b) > 1e-14;
			}

			if (center) {
				const _center = maplibregl.LngLat.convert(center);
				if (notAlmostEqual(tr.center.lat, _center.lat) || notAlmostEqual(tr.center.lng, _center.lng)) {
					jumpTo.center = center;
					changed = true;
				}
			}
			if (zoom !== undefined && notAlmostEqual(tr.zoom, zoom)) {
				jumpTo.zoom = zoom;
				changed = true;
			}
			if (bearing !== undefined && notAlmostEqual(tr.bearing, bearing)) {
				jumpTo.bearing = bearing;
				changed = true;
			}
			if (pitch !== undefined && tr.pitch !== pitch) {
				jumpTo.pitch = pitch;
				changed = true;
			}
			if (roll !== undefined && tr.roll !== roll) {
				jumpTo.roll = roll;
				changed = true;
			}
			if (elevation !== undefined && tr.elevation !== elevation) {
				jumpTo.elevation = elevation;
				changed = true;
			}
			if (padding && wouldChangePadding(tr.padding, padding)) {
				jumpTo.padding = padding;
				changed = true;
			}

			if (changed) {
				// Temporarily replace the camera's `stop` with `_stop(allowGestures: true)` so that
				// ongoing gestures survive the `jumpTo` below.
				const originalStop = camera.stop;
				if (camera._stop) camera.stop = () => camera._stop!(true);
				try {
					map.jumpTo(jumpTo, { reactivity: true });
				} finally {
					camera.stop = originalStop;
				}
			}
		}
	});
	$effect(() => {
		bearingSnap;
		if (map && bearingSnap !== undefined && !firstRun) {
			getCamera(map)._bearingSnap = bearingSnap;
		}
	});
	$effect(() => {
		zoomSnap;
		if (map && zoomSnap !== undefined && !firstRun && map.getZoomSnap() !== zoomSnap) {
			map.setZoomSnap(zoomSnap);
		}
	});
	$effect(() => {
		const offset = zoomSnapOffset ?? 0;
		if (map && !firstRun && 'setZoomSnapOffset' in map && typeof map.setZoomSnapOffset === 'function') {
			map.setZoomSnapOffset(offset);
		}
	});
	$effect(() => {
		centerClampedToGround;
		if (!firstRun) {
			map?.setCenterClampedToGround(centerClampedToGround ?? false);
		}
	});
	$effect(() => {
		maxBounds;
		if (!firstRun) {
			map?.setMaxBounds(maxBounds);
		}
	});
	$effect(() => {
		maxPitch;
		if (!firstRun) {
			map?.setMaxPitch(maxPitch);
		}
	});
	$effect(() => {
		maxZoom;
		if (!firstRun) {
			map?.setMaxZoom(maxZoom);
		}
	});
	$effect(() => {
		minPitch;
		if (!firstRun) {
			map?.setMinPitch(minPitch);
		}
	});
	$effect(() => {
		minZoom;
		if (!firstRun) {
			map?.setMinZoom(minZoom);
		}
	});
	$effect(() => {
		pixelRatio;
		if (!firstRun && pixelRatio !== undefined) {
			map?.setPixelRatio(pixelRatio);
		}
	});
	$effect(() => {
		renderWorldCopies;
		if (!firstRun) {
			map?.setRenderWorldCopies(renderWorldCopies ?? null);
		}
	});
	$effect(() => {
		style;
		if (!firstRun) {
			const { state, transform } = untrack(() => ({ state: $state.snapshot(globalState), transform: transformStyle }));
			mapCtx.setStyle(style, state, transform, getAbortSignal());
		}
	});
	$effect(() => {
		transformRequest;
		if (!firstRun) {
			map?.setTransformRequest(transformRequest as maplibregl.RequestTransformFunction);
		}
	});
	$effect(() => {
		transformConstrain;
		if (map && !firstRun) {
			map.setTransformConstrain(transformConstrain ?? null);
		}
	});
	$effect(() => {
		anisotropicFilterPitch;
		if (map && !firstRun) {
			map.setAnisotropicFilterPitch(anisotropicFilterPitch ?? null);
		}
	});

	// Map Options (Map properties)
	$effect(() => {
		if (map) setBoxZoomEnd(map, boxZoom);
	});
	$effect(() => {
		if (boxZoom !== undefined && !firstRun) {
			boxZoom ? map?.boxZoom.enable() : map?.boxZoom.disable();
		}
	});
	$effect(() => {
		if (map && cancelPendingTileRequestsWhileZooming !== undefined && !firstRun) {
			map.cancelPendingTileRequestsWhileZooming = cancelPendingTileRequestsWhileZooming;
		}
	});
	$effect(() => {
		if (cooperativeGestures !== undefined && !firstRun) {
			cooperativeGestures ? map?.cooperativeGestures.enable() : map?.cooperativeGestures.disable();
		}
	});
	$effect(() => {
		if (doubleClickZoom !== undefined && !firstRun) {
			doubleClickZoom ? map?.doubleClickZoom.enable() : map?.doubleClickZoom.disable();
		}
	});
	$effect(() => {
		if (dragPan !== undefined && !firstRun) {
			dragPan ? map?.dragPan.enable(dragPan) : map?.dragPan.disable();
		}
	});
	$effect(() => {
		if (map && dragRotate !== undefined && !firstRun) {
			// Older MapLibre versions accept no arguments and ignore the option.
			const handler: { enable(options: typeof dragRotate): void; disable(): void } = map.dragRotate;
			dragRotate ? handler.enable(dragRotate) : handler.disable();
		}
	});
	$effect(() => {
		if (keyboard !== undefined && !firstRun) {
			keyboard ? map?.keyboard.enable() : map?.keyboard.disable();
		}
	});
	$effect(() => {
		if (scrollZoom !== undefined && !firstRun) {
			scrollZoom ? map?.scrollZoom.enable(scrollZoom) : map?.scrollZoom.disable();
		}
	});
	$effect(() => {
		if (touchPitch !== undefined && !firstRun) {
			touchPitch ? map?.touchPitch.enable(touchPitch) : map?.touchPitch.disable();
		}
	});
	$effect(() => {
		if (touchZoomRotate !== undefined && !firstRun) {
			touchZoomRotate ? map?.touchZoomRotate.enable(touchZoomRotate) : map?.touchZoomRotate.disable();
		}
	});
	$effect(() => {
		if (touchRotate !== undefined && !firstRun) {
			touchRotate ? map?.touchZoomRotate.enableRotation() : map?.touchZoomRotate.disableRotation();
		}
	});
	$effect(() => {
		missingStyleImageResolver;
		if (map && !firstRun) {
			setMissingStyleImageResolver(map, missingStyleImageResolver ?? null);
		}
	});
	$effect(() => {
		transformCameraUpdate;
		if (map && !firstRun) {
			setTransformCameraUpdate(map, transformCameraUpdate ?? null);
		}
	});

	$effect(() => {
		firstRun = false;
	});

	onDestroy(() => {
		mapCtx.map = null;
		map?.remove();
		map = undefined;
	});
</script>

<div class={initialClassName} style={inlineStyle} bind:this={container}>
	{#if map}
		{@render children?.(map)}
	{/if}
</div>
