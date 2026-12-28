import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import type { MapGeoJSONFeature } from 'maplibre-gl';
import { compareFeatureIds, isSameFeature, isSameFeatureList, reuseFeatures } from './lib/utilities/features';

function feature(
	id: number | string | undefined,
	coordinates: number[] = [0, 0],
	properties: Record<string, unknown> = {},
	state: Record<string, unknown> = {}
) {
	return {
		type: 'Feature',
		id,
		source: 'points',
		sourceLayer: undefined,
		layer: { id: 'points' },
		geometry: { type: 'Point', coordinates },
		properties,
		state
	} as unknown as MapGeoJSONFeature;
}

const byId = (f: MapGeoJSONFeature) => f.id;

describe('query feature reuse', () => {
	it('reuses tile fragments with the same ID by occurrence', () => {
		const previous = [feature(1, [1, 2]), feature(1, [3, 4]), feature(2)];
		const result = reuseFeatures(previous, [feature(1, [1, 2]), feature(1, [3, 4]), feature(3)], byId);
		expect(result[0]).toBe(previous[0]);
		expect(result[1]).toBe(previous[1]);
	});

	it('orders IDs like localeCompare', () => {
		const ids = [10, 'b', 2, 'a', 1, 'B'];
		const expected = [...ids].sort((a, b) => String(a).localeCompare(String(b)));
		expect(
			ids
				.map((id) => feature(id))
				.sort(compareFeatureIds)
				.map(byId)
		).toEqual(expected);
	});

	it('detects changes to geometry, properties, and feature state', () => {
		const base = feature(1, [1, 2], { name: 'a' }, { hover: false });
		expect(isSameFeature(base, feature(1, [1, 2], { name: 'a' }, { hover: false }))).toBe(true);
		expect(isSameFeature(base, feature(1, [1, 3], { name: 'a' }, { hover: false }))).toBe(false);
		expect(isSameFeature(base, feature(1, [1, 2], { name: 'b' }, { hover: false }))).toBe(false);
		expect(isSameFeature(base, feature(1, [1, 2], { name: 'a' }, { hover: true }))).toBe(false);
		expect(isSameFeature(base, feature(2, [1, 2], { name: 'a' }, { hover: false }))).toBe(false);
	});

	it('returns the previous array when the result is equivalent', () => {
		const previous = [feature(1), feature(2)];
		expect(reuseFeatures(previous, [feature(1), feature(2)], byId)).toBe(previous);
	});

	it('keeps unchanged objects and replaces changed ones', () => {
		const previous = [feature(1), feature(2, [5, 5])];
		const changed = feature(2, [6, 6]);
		const added = feature(3);
		const result = reuseFeatures(previous, [feature(1), changed, added], byId);
		expect(result).not.toBe(previous);
		expect(result[0]).toBe(previous[0]);
		expect(result[1]).toBe(changed);
		expect(result[2]).toBe(added);
	});

	it('publishes removals and reordering', () => {
		const previous = [feature(1), feature(2)];
		const removed = reuseFeatures(previous, [feature(2)], byId);
		expect(removed).toEqual([previous[1]]);
		expect(removed[0]).toBe(previous[1]);
		const reordered = reuseFeatures(previous, [feature(2), feature(1)], byId);
		expect(reordered).not.toBe(previous);
		expect(reordered).toEqual([previous[1], previous[0]]);
	});

	it('compares raw results in order', () => {
		expect(isSameFeatureList([feature(1), feature(2)], [feature(1), feature(2)])).toBe(true);
		expect(isSameFeatureList([feature(1), feature(2)], [feature(2), feature(1)])).toBe(false);
		expect(isSameFeatureList([feature(1)], [feature(1), feature(1)])).toBe(false);
	});

	it('detects changes to the evaluated layer', () => {
		const withRadius = (radius: number) =>
			({
				...feature(1),
				layer: { id: 'points', type: 'circle', paint: { 'circle-radius': radius } }
			}) as MapGeoJSONFeature;
		const previous = [withRadius(4)];
		const next = withRadius(10);
		expect(isSameFeature(previous[0], next)).toBe(false);
		const result = reuseFeatures(previous, [next], byId);
		expect(result[0]).toBe(next);
		expect((result[0].layer.paint as Record<string, number>)['circle-radius']).toBe(10);
	});

	it('requires the same keys, including keys with undefined values', () => {
		expect(isSameFeature(feature(1, [0, 0], { x: undefined }), feature(1, [0, 0], { y: undefined }))).toBe(false);
	});

	it('compares nested properties by value', () => {
		const nested = () => feature(1, [0, 0], { tags: { kind: 'stop', lines: ['A', 'B'] } });
		expect(isSameFeature(nested(), nested())).toBe(true);
		expect(isSameFeature(nested(), feature(1, [0, 0], { tags: { kind: 'stop', lines: ['A'] } }))).toBe(false);
	});
});

/** Mimics MapLibre's lazily decoded `GeoJSONFeature`. */
function encodedFeatureClass(version: 5 | 6) {
	class FakeGeoJSONFeature {
		static worldCoordinateHelpers = new WeakMap<object, unknown>();
		static decodes = 0;
		type = 'Feature';
		id = 1;
		source = 'tiles';
		sourceLayer = 'layer';
		layer = { id: 'fill' };
		properties = {};
		state = {};
		_vectorTileFeature: { _pbf: object; _geometry: number; extent: number; type: number; coordinates: number[] };
		_geometry?: unknown;
		_x = 1;
		_y = 2;
		_z = 3;
		constructor(pbf: object, offset: number, coordinates: number[], helper?: unknown) {
			this._vectorTileFeature = { _pbf: pbf, _geometry: offset, extent: 4096, type: 1, coordinates };
			if (helper) FakeGeoJSONFeature.worldCoordinateHelpers.set(this, helper);
		}
		projectPoint(p: unknown, x0: number, y0: number, size: number, helper?: unknown) {
			return [p, x0, y0, size, helper];
		}
		get geometry() {
			if (this._geometry) return this._geometry;
			FakeGeoJSONFeature.decodes++;
			this._geometry = { type: 'Point', coordinates: [...this._vectorTileFeature.coordinates] };
			return this._geometry;
		}
		set geometry(g) {
			this._geometry = g;
		}
	}
	if (version === 5) {
		Reflect.deleteProperty(FakeGeoJSONFeature, 'worldCoordinateHelpers');
		FakeGeoJSONFeature.prototype.projectPoint = function (p: unknown, x0: number, y0: number, size: number) {
			return [p, x0, y0, size];
		};
	}
	const create = (...args: ConstructorParameters<typeof FakeGeoJSONFeature>) =>
		new FakeGeoJSONFeature(...args) as unknown as MapGeoJSONFeature;
	return { FakeGeoJSONFeature, create };
}

describe('encoded geometry', () => {
	for (const version of [5, 6] as const) {
		it(`compares lazy points by their current coordinates after edits (MapLibre ${version})`, () => {
			const { create } = encodedFeatureClass(version);
			const position = fc.tuple(fc.integer({ min: -180, max: 180 }), fc.integer({ min: -90, max: 90 }));
			const edit = fc.constantFrom('lazy', 'read', 'mutate', 'replace');
			fc.assert(
				fc.property(position, position, edit, edit, (original, updated, left, right) => {
					const pbf = {};
					const point = (action: typeof left) => {
						const feature = create(pbf, 10, original);
						if (action === 'read') void feature.geometry;
						if (action === 'replace') feature.geometry = { type: 'Point', coordinates: [...updated] };
						if (action === 'mutate' && feature.geometry.type === 'Point') feature.geometry.coordinates[0] = updated[0];
						return feature;
					};
					const a = point(left);
					const b = point(right);
					// Compare before reading geometry, since reading it populates MapLibre's cache.
					const same = isSameFeature(a, b);
					if (same) expect(a.geometry).toStrictEqual(b.geometry);
					else expect(a.geometry).not.toStrictEqual(b.geometry);
				})
			);
		});

		it(`compares undecoded geometry by the encoded data (MapLibre ${version})`, () => {
			const { FakeGeoJSONFeature, create } = encodedFeatureClass(version);
			const pbf = {};
			expect(isSameFeature(create(pbf, 10, [0, 0]), create(pbf, 10, [0, 0]))).toBe(true);
			// Different encoded data counts as a change, even if it decodes to the same geometry.
			expect(isSameFeature(create(pbf, 10, [0, 0]), create({}, 10, [0, 0]))).toBe(false);
			expect(isSameFeature(create(pbf, 10, [0, 0]), create(pbf, 20, [0, 0]))).toBe(false);
			expect(FakeGeoJSONFeature.decodes).toBe(0);
		});
	}

	it('treats different tile coordinates, extent, type, or world coordinate helper as a change', () => {
		const { create } = encodedFeatureClass(6);
		const pbf = {};
		const base = create(pbf, 10, [0, 0]);
		const changes: ((f: Record<string, never>) => void)[] = [
			(f) => (f._z = 4 as never),
			(f) => ((f._vectorTileFeature as { extent: number }).extent = 512),
			(f) => ((f._vectorTileFeature as { type: number }).type = 3)
		];
		for (const change of changes) {
			const other = create(pbf, 10, [0, 0]);
			change(other as unknown as Record<string, never>);
			expect(isSameFeature(base, other)).toBe(false);
		}
		const globe = {};
		expect(isSameFeature(create(pbf, 10, [0, 0], globe), create(pbf, 10, [0, 0], globe))).toBe(true);
		expect(isSameFeature(create(pbf, 10, [0, 0]), create(pbf, 10, [0, 0], globe))).toBe(false);
	});

	it('compares geometry that was assigned or modified after the query', () => {
		const { create } = encodedFeatureClass(6);
		const pbf = {};
		const assigned = create(pbf, 10, [0, 0]);
		assigned.geometry = { type: 'Point', coordinates: [5, 5] };
		expect(isSameFeature(assigned, create(pbf, 10, [0, 0]))).toBe(false);

		const modified = create(pbf, 10, [0, 0]);
		(modified.geometry as { coordinates: number[] }).coordinates[0] = 5;
		expect(isSameFeature(modified, create(pbf, 10, [0, 0]))).toBe(false);

		const read = create(pbf, 10, [0, 0]);
		void read.geometry;
		expect(isSameFeature(read, create(pbf, 10, [0, 0]))).toBe(true);
		expect(isSameFeature(read, create({}, 10, [0, 0]))).toBe(true);
	});

	it('decodes geometry when the internals cannot be read', () => {
		const withoutHelpers = encodedFeatureClass(6);
		Reflect.deleteProperty(withoutHelpers.FakeGeoJSONFeature, 'worldCoordinateHelpers');
		const pbf = {};
		expect(isSameFeature(withoutHelpers.create(pbf, 10, [0, 0]), withoutHelpers.create({}, 10, [0, 0]))).toBe(true);
		expect(withoutHelpers.FakeGeoJSONFeature.decodes).toBe(2);

		const withoutCache = encodedFeatureClass(6);
		Object.defineProperty(withoutCache.FakeGeoJSONFeature.prototype, 'geometry', {
			get(this: { _vectorTileFeature: { coordinates: number[] } }) {
				withoutCache.FakeGeoJSONFeature.decodes++;
				return { type: 'Point', coordinates: this._vectorTileFeature.coordinates };
			}
		});
		expect(isSameFeature(withoutCache.create(pbf, 10, [0, 0]), withoutCache.create({}, 10, [0, 0]))).toBe(true);
		expect(withoutCache.FakeGeoJSONFeature.decodes).toBe(2);

		const withoutPbf = encodedFeatureClass(6);
		const a = withoutPbf.create(pbf, 10, [0, 0]);
		const b = withoutPbf.create(pbf, 10, [0, 0]);
		for (const f of [a, b]) {
			Reflect.deleteProperty((f as unknown as { _vectorTileFeature: object })._vectorTileFeature, '_pbf');
		}
		expect(isSameFeature(a, b)).toBe(true);
		expect(withoutPbf.FakeGeoJSONFeature.decodes).toBe(2);
	});
});
