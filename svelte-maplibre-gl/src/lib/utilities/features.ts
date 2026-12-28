import type * as maplibregl from 'maplibre-gl';

const collator = new Intl.Collator();

/** Orders features by their IDs as strings, like `String(a.id).localeCompare(String(b.id))` but faster. */
export function compareFeatureIds(a: maplibregl.MapGeoJSONFeature, b: maplibregl.MapGeoJSONFeature): number {
	return collator.compare(String(a.id), String(b.id));
}

const hasOwn = (value: object, key: string) => Object.prototype.hasOwnProperty.call(value, key);

/** Structural equality for the plain JSON-like values that queries return. */
function deepEqual(a: unknown, b: unknown): boolean {
	if (Object.is(a, b)) return true;
	if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return false;
	if (Array.isArray(a)) {
		if (!Array.isArray(b) || a.length !== b.length) return false;
		for (let i = 0; i < a.length; i++) {
			if (!deepEqual(a[i], b[i])) return false;
		}
		return true;
	}
	if (Array.isArray(b)) return false;
	const aKeys = Object.keys(a);
	if (aKeys.length !== Object.keys(b).length) return false;
	for (const key of aKeys) {
		if (!hasOwn(b, key)) return false;
		if (!deepEqual((a as Record<string, unknown>)[key], (b as Record<string, unknown>)[key])) return false;
	}
	return true;
}

type FeatureClass = { worldCoordinateHelpers?: unknown; prototype?: object };
type WorldCoordinateHelperReader = (feature: object) => unknown;

const helperReaders = new WeakMap<object, WorldCoordinateHelperReader | null>();

/**
 * Checks once per class that MapLibre's `GeoJSONFeature` works as expected: `geometry` is decoded lazily into
 * `_geometry`, which the setter also assigns, and the world coordinate helper (MapLibre 6) can be read.
 * Returns a reader for the helper, or `null` if the class does not look as expected.
 */
function helperReaderOf(featureClass: FeatureClass): WorldCoordinateHelperReader | null {
	let reader = helperReaders.get(featureClass);
	if (reader !== undefined) return reader;
	reader = null;
	const prototype = featureClass.prototype;
	const accessor = prototype && Object.getOwnPropertyDescriptor(prototype, 'geometry');
	const usesCache = (fn: unknown) =>
		typeof fn === 'function' && Function.prototype.toString.call(fn).includes('_geometry');
	if (accessor && usesCache(accessor.get) && usesCache(accessor.set)) {
		const helpers = featureClass.worldCoordinateHelpers;
		const projectPoint = (prototype as { projectPoint?: unknown }).projectPoint;
		if (helpers instanceof WeakMap) reader = (feature) => helpers.get(feature);
		// MapLibre 5 has no helpers: `projectPoint(p, x0, y0, size)` always uses Web Mercator.
		else if (typeof projectPoint === 'function' && projectPoint.length === 4) reader = () => undefined;
	}
	helperReaders.set(featureClass, reader);
	return reader;
}

/**
 * Collects the MapLibre internals that a lazily decoded `geometry` is computed from:
 * the encoded tile data, the feature's offset in it, the extent, the geometry type, the tile coordinates,
 * and the world coordinate helper. Returns `undefined` if any of them cannot be read, or if `geometry` has
 * already been read or assigned, because it may no longer match the encoded data.
 *
 * This is the only place that reads MapLibre internals.
 */
function geometrySource(feature: maplibregl.MapGeoJSONFeature): unknown[] | undefined {
	const internal = feature as unknown as {
		_vectorTileFeature?: { _pbf?: unknown; _geometry?: unknown; extent?: unknown; type?: unknown };
		_geometry?: unknown;
		_x?: unknown;
		_y?: unknown;
		_z?: unknown;
	};
	const tileFeature = internal._vectorTileFeature;
	if (!tileFeature || typeof tileFeature._pbf !== 'object' || tileFeature._pbf === null) return undefined;
	if (internal._geometry !== undefined) return undefined;
	const numbers = [tileFeature._geometry, tileFeature.extent, tileFeature.type, internal._x, internal._y, internal._z];
	if (!numbers.every((value) => typeof value === 'number')) return undefined;
	const readHelper = helperReaderOf(feature.constructor as FeatureClass);
	if (!readHelper) return undefined;
	return [tileFeature._pbf, ...numbers, readHelper(feature)];
}

/**
 * Whether two features have the same geometry.
 * Decoding a geometry is expensive, so features whose geometry has not been decoded yet are compared by the
 * encoded data instead. Different encoded data counts as a change even if it would decode to the same geometry;
 * that only costs an extra update. Everything else is compared after decoding.
 */
function isSameGeometry(a: maplibregl.MapGeoJSONFeature, b: maplibregl.MapGeoJSONFeature): boolean {
	const aSource = geometrySource(a);
	const bSource = aSource && geometrySource(b);
	if (aSource && bSource) return aSource.every((value, i) => value === bSource[i]);
	return deepEqual(a.geometry, b.geometry);
}

/**
 * Whether two query results describe the same feature with the same layer, properties, state, and geometry.
 * The layer is compared in full because rendered features carry its evaluated `paint` and `layout`.
 */
export function isSameFeature(a: maplibregl.MapGeoJSONFeature, b: maplibregl.MapGeoJSONFeature): boolean {
	return (
		a === b ||
		(a.id === b.id &&
			a.source === b.source &&
			a.sourceLayer === b.sourceLayer &&
			deepEqual(a.properties, b.properties) &&
			deepEqual(a.state, b.state) &&
			deepEqual(a.layer, b.layer) &&
			isSameGeometry(a, b))
	);
}

/** Whether two raw query results contain the same features in the same order. */
export function isSameFeatureList(
	a: readonly maplibregl.MapGeoJSONFeature[],
	b: readonly maplibregl.MapGeoJSONFeature[]
): boolean {
	if (a.length !== b.length) return false;
	for (let i = 0; i < a.length; i++) {
		if (!isSameFeature(a[i], b[i])) return false;
	}
	return true;
}

/**
 * Reuses feature objects from the previous query result where nothing changed.
 * Returns `previous` itself when the new result is equivalent, so callers can skip publishing it.
 */
export function reuseFeatures<T extends maplibregl.MapGeoJSONFeature>(
	previous: readonly T[],
	next: T[],
	key: (feature: T, index: number) => unknown
): readonly T[] {
	// Each occurrence consumes a separate previous item, even for identical fragments.
	const previousByKey = new Map<unknown, T[]>();
	for (let i = previous.length - 1; i >= 0; i--) {
		const id = key(previous[i], i);
		const bucket = previousByKey.get(id);
		if (bucket) bucket.push(previous[i]);
		else previousByKey.set(id, [previous[i]]);
	}
	let unchanged = previous.length === next.length;
	for (let i = 0; i < next.length; i++) {
		const old = previousByKey.get(key(next[i], i))?.pop();
		if (old && isSameFeature(old, next[i])) next[i] = old;
		if (next[i] !== previous[i]) unchanged = false;
	}
	return unchanged ? previous : next;
}

export function featureKey(feature: maplibregl.MapGeoJSONFeature, index: number) {
	return feature.id === undefined ? `index:${index}` : `id:${typeof feature.id}:${feature.id}`;
}

type Feature = maplibregl.MapGeoJSONFeature;

export interface QueryOptions {
	updateOn?: 'render' | 'idle';
	deduplicate?: boolean;
	sort?: (a: Feature, b: Feature) => number;
}

function identity(feature: Feature) {
	return JSON.stringify([feature.layer?.id, feature.source, feature.sourceLayer, feature.id]);
}

/** Keep the first copy in each layer. Anonymous features cannot be deduplicated. */
export function prepareFeatures(queried: Feature[], deduplicate = false, sort?: QueryOptions['sort']) {
	let result = queried;
	if (deduplicate) {
		const ids = new Set<string>();
		result = queried.filter((feature) => {
			if (feature.id == null) return true;
			const key = identity(feature);
			if (ids.has(key)) return false;
			ids.add(key);
			return true;
		});
	}
	return sort ? [...result].sort(sort) : result;
}

/** Tile fragments may share an ID. Keep occurrence numbers out of the data. */
export function keyedFeatures(features: Feature[]) {
	const counts = new Map<string, number>();
	return features.map((feature) => {
		const base = identity(feature);
		const count = counts.get(base) ?? 0;
		counts.set(base, count + 1);
		return { feature, key: `${base}:${count}` };
	});
}
