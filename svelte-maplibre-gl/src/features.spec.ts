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
});
