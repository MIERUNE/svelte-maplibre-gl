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
			deepEqual(a.geometry, b.geometry))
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
	const previousByKey = new Map<unknown, T>();
	previous.forEach((feature, index) => previousByKey.set(key(feature, index), feature));
	let unchanged = previous.length === next.length;
	for (let i = 0; i < next.length; i++) {
		const old = previousByKey.get(key(next[i], i));
		if (old && isSameFeature(old, next[i])) next[i] = old;
		if (next[i] !== previous[i]) unchanged = false;
	}
	return unchanged ? previous : next;
}
