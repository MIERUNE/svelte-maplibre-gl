import type * as maplibregl from 'maplibre-gl';

let layerIdCounter = 0;
let sourceIdCounter = 0;

export function generateLayerID() {
	return `svmlgl-layer-${layerIdCounter++}`;
}

export function generateSourceID() {
	return `svmlgl-source-${sourceIdCounter++}`;
}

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
	isPaddingEqual(padding: maplibregl.PaddingOptions): boolean;
}

/**
 * The object that holds MapLibre's internal camera state.
 *
 * - MapLibre 5.x: `Map extends Camera`, so these members live directly on `map`.
 * - MapLibre 6.x: `Map` owns a separate `Camera` at `map._camera` and delegates camera methods to it.
 */
interface MapCamera {
	transformCameraUpdate: maplibregl.CameraUpdateTransformFunction | null;
	/** MapLibre <= 6.18 only. 6.19 keeps the camera in a store and has no transform. */
	getTransformForUpdate?: () => CameraTransform;
	_getTransformForUpdate?: () => CameraTransform;
	stop: () => unknown;
	/** MapLibre 5.x only, where `jumpTo` calls `stop`, which also stops gestures. */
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

/** Reads the camera through the public getters, which work on every supported MapLibre version. */
export function readCamera(map: maplibregl.Map): CameraTransform {
	const p = map.getPadding();
	return {
		center: map.getCenter(),
		zoom: map.getZoom(),
		bearing: map.getBearing(),
		pitch: map.getPitch(),
		roll: map.getRoll(),
		elevation: map.getCenterElevation(),
		isPaddingEqual: (padding) =>
			p.top === padding.top && p.bottom === padding.bottom && p.left === padding.left && p.right === padding.right
	};
}

/**
 * Reads the pending "desired state" camera, bridging the 5.x `_getTransformForUpdate()` /
 * 6.x `getTransformForUpdate()` rename. MapLibre 6.19+ has neither: its getters already
 * reflect pending updates, so the public camera is the desired state.
 */
export function getUpdateTransform(map: maplibregl.Map): CameraTransform {
	const camera = getCamera(map);
	const resolve = camera.getTransformForUpdate ?? camera._getTransformForUpdate;
	return resolve ? resolve.call(camera) : readCamera(map);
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

export function formatLngLat(target: maplibregl.LngLatLike, lnglat: maplibregl.LngLat): maplibregl.LngLatLike {
	if (Array.isArray(target)) {
		return [lnglat.lng, lnglat.lat];
	} else if ('lon' in target) {
		return { lon: lnglat.lng, lat: lnglat.lat };
	} else {
		return { lng: lnglat.lng, lat: lnglat.lat };
	}
}
