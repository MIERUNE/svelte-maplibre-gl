import type * as maplibregl from 'maplibre-gl';

const collator = new Intl.Collator();

/** Orders features by their IDs as strings, like `String(a.id).localeCompare(String(b.id))` but faster. */
export function compareFeatureIds(a: maplibregl.MapGeoJSONFeature, b: maplibregl.MapGeoJSONFeature): number {
	return collator.compare(String(a.id), String(b.id));
}

function shallowEqual(a: unknown, b: unknown): boolean {
	if (a === b) return true;
	if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return false;
	const aKeys = Object.keys(a);
	if (aKeys.length !== Object.keys(b).length) return false;
	for (const key of aKeys) {
		if (!Object.is((a as Record<string, unknown>)[key], (b as Record<string, unknown>)[key])) return false;
	}
	return true;
}

function sameCoordinates(a: unknown, b: unknown): boolean {
	if (a === b) return true;
	if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return false;
	for (let i = 0; i < a.length; i++) {
		if (!sameCoordinates(a[i], b[i])) return false;
	}
	return true;
}

type Geometry = maplibregl.MapGeoJSONFeature['geometry'];
type GeometryCollection = Extract<Geometry, { type: 'GeometryCollection' }>;
type SimpleGeometry = Exclude<Geometry, GeometryCollection>;

function sameGeometry(a: Geometry, b: Geometry): boolean {
	if (a === b) return true;
	if (!a || !b || a.type !== b.type) return false;
	if (a.type === 'GeometryCollection') {
		const others = (b as GeometryCollection).geometries;
		return (
			a.geometries.length === others.length &&
			a.geometries.every((g: Geometry, i: number) => sameGeometry(g, others[i]))
		);
	}
	return sameCoordinates(a.coordinates, (b as SimpleGeometry).coordinates);
}

/** Whether two query results describe the same feature with the same geometry, properties, and state. */
export function isSameFeature(a: maplibregl.MapGeoJSONFeature, b: maplibregl.MapGeoJSONFeature): boolean {
	return (
		a === b ||
		(a.id === b.id &&
			a.source === b.source &&
			a.sourceLayer === b.sourceLayer &&
			a.layer?.id === b.layer?.id &&
			shallowEqual(a.properties, b.properties) &&
			shallowEqual(a.state, b.state) &&
			sameGeometry(a.geometry, b.geometry))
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
