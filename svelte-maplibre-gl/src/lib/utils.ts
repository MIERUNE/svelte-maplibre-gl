import type * as maplibregl from 'maplibre-gl';

/**
 * Set an event listener on an Evented object, and return a function that will remove the listener.
 *
 * Intended to be used within the $effect rune.
 */
type EventedLike = {
	on: (...args: never[]) => unknown;
	off: (...args: never[]) => unknown;
};

export function resetEventListener<TEvent>(
	evented: EventedLike | null | undefined,
	type: string,
	listener: ((event: TEvent) => unknown) | undefined
) {
	// Event map and listener payload types became stricter in MapLibre GL JS 6.3.
	// Cast only the shared on/off surface to preserve MapLibre 5 compatibility
	// while retaining each caller's specific event payload type.
	const target = evented as
		| {
				on(type: string, listener: (event: TEvent) => unknown): unknown;
				off(type: string, listener: (event: TEvent) => unknown): unknown;
		  }
		| null
		| undefined;
	if (listener) {
		target?.on(type, listener);
	}
	const prevListener = listener;
	return () => {
		if (prevListener) {
			target?.off(type, prevListener);
		}
	};
}

/**
 * Set a Layer event listener on the Map object, and return a function that will remove the listener.
 *
 * Intended to be used within the $effect rune.
 */
export function resetLayerEventListener<T extends keyof maplibregl.MapLayerEventType>(
	map: maplibregl.Map | null,
	type: T,
	layer: string,
	listener: ((event: maplibregl.MapLayerEventType[T]) => void) | undefined
) {
	if (listener) {
		map?.on(type, layer, listener);
	}
	const prevListener = listener;
	return () => {
		if (prevListener) {
			map?.off(type, layer, prevListener);
		}
	};
}

/**
 * Minimal view of MapLibre's internal camera transform that our reactive
 * bindings read from.
 */
interface CameraTransform {
	center: maplibregl.LngLat;
	zoom: number;
	bearing: number;
	pitch: number;
	roll: number;
	elevation: number;
	padding: maplibregl.PaddingOptions;
	isPaddingEqual(padding: maplibregl.PaddingOptions): boolean;
}

const paddingEdges = ['top', 'right', 'bottom', 'left'] as const;

/** MapLibre preserves omitted edges when applying partial padding. */
export function wouldChangePadding(current: maplibregl.PaddingOptions, next: maplibregl.PaddingOptions): boolean {
	return paddingEdges.some((edge) => {
		const value = next[edge];
		return value != null && value !== current[edge];
	});
}

/**
 * The object that holds MapLibre's internal camera state.
 *
 * - MapLibre 5.x: `Map extends Camera`, so these members live directly on `map`.
 * - MapLibre 6.x: `Map` owns a separate `Camera` at `map._camera` and delegates camera methods to it.
 * - MapLibre 6.17+: `_stop` is gone. `jumpTo` only interrupts animations and leaves gestures running.
 * - MapLibre 6.19+: the camera keeps its state in a store and no longer has `transform` or
 *   `getTransformForUpdate`.
 *
 * Read the current camera state through {@link cameraSnapshot}, which works on every version.
 */
interface MapCamera {
	transformCameraUpdate: maplibregl.CameraUpdateTransformFunction | null;
	getTransformForUpdate?: () => CameraTransform;
	_getTransformForUpdate?: () => CameraTransform;
	stop: () => unknown;
	_stop?: (allowGestures?: boolean) => unknown;
	_bearingSnap: number;
}

/**
 * Returns whichever object actually carries MapLibre's internal camera state,
 * so the same call sites work on both MapLibre 5.x and 6.x. See {@link MapCamera}.
 */
export function getCamera(map: maplibregl.Map): MapCamera {
	const m = map as unknown as { _camera?: MapCamera };
	return m._camera ?? (m as unknown as MapCamera);
}

/**
 * Reads the pending "desired state" camera transform, bridging the 5.x
 * `_getTransformForUpdate()` / 6.x `getTransformForUpdate()` rename.
 *
 * Returns `undefined` on MapLibre 6.19+, where camera updates are applied to the store
 * synchronously, so the public getters already reflect them. Its successor there,
 * `getStateForUpdate()`, is not a plain read: it starts a camera movement.
 */
export function getUpdateTransform(camera: MapCamera): CameraTransform | undefined {
	const resolve = camera.getTransformForUpdate ?? camera._getTransformForUpdate;
	return resolve?.call(camera);
}

/**
 * Reads the current camera state through public getters. On MapLibre 6.18 and earlier they
 * return the internal transform's values, and on 6.19+ the rendered camera state.
 */
export function cameraSnapshot(map: maplibregl.Map): CameraTransform {
	const padding = map.getPadding();
	return {
		center: map.getCenter(),
		zoom: map.getZoom(),
		bearing: map.getBearing(),
		pitch: map.getPitch(),
		roll: map.getRoll(),
		elevation: map.getCenterElevation(),
		padding,
		isPaddingEqual: (other) => paddingEdges.every((edge) => (other[edge] ?? 0) === padding[edge])
	};
}

export function setTransformCameraUpdate(map: maplibregl.Map, value: maplibregl.CameraUpdateTransformFunction | null) {
	const m = map as maplibregl.Map & {
		setTransformCameraUpdate?: (value: maplibregl.CameraUpdateTransformFunction | null) => void;
	};
	if (m.setTransformCameraUpdate) {
		m.setTransformCameraUpdate(value);
	} else {
		getCamera(map).transformCameraUpdate = value;
	}
}

/** `Map#setMissingStyleImageResolver` callback. It does not exist before MapLibre GL JS 6.0. */
export type MissingStyleImageResolver = maplibregl.Map extends {
	setMissingStyleImageResolver(resolver: infer R): unknown;
}
	? Exclude<R, null>
	: never;

export function setMissingStyleImageResolver(map: maplibregl.Map, resolver: MissingStyleImageResolver | null) {
	const m = map as maplibregl.Map & {
		setMissingStyleImageResolver?: (resolver: MissingStyleImageResolver | null) => unknown;
	};
	m.setMissingStyleImageResolver?.(resolver);
}

type BoxZoomEnd = (map: maplibregl.Map, start: maplibregl.Point, end: maplibregl.Point, event: MouseEvent) => void;

/** MapLibre captures this callback at construction. Clearing it restores native fit-to-box. */
export function setBoxZoomEnd(map: maplibregl.Map, options: boolean | { boxZoomEnd?: BoxZoomEnd } | undefined) {
	const callback = typeof options === 'object' ? options.boxZoomEnd : undefined;
	const handler = map.boxZoom;
	if (!callback && !('_boxZoomEnd' in handler)) return;
	// 5.20+ and early 6.x pass the map explicitly. From 6.18 the handler expects it pre-bound.
	Reflect.set(handler, '_boxZoomEnd', '_map' in handler ? callback : callback?.bind(null, map));
}

export function formatLngLat(target: maplibregl.LngLatLike, lnglat: maplibregl.LngLat): maplibregl.LngLatLike {
	if (Array.isArray(target)) {
		return [lnglat.lng, lnglat.lat];
	} else if ('lon' in target) {
		return { lon: lnglat.lng, lat: lnglat.lat };
	} else {
		return { lng: lnglat.lng, lat: lnglat.lat };
	}
}

/** Camera inputs may be partial. Move events publish all seven fields. */
export type CameraState = Partial<Omit<CameraTransform, 'center' | 'isPaddingEqual'>> & {
	center?: maplibregl.LngLatLike;
};
