import fc from 'fast-check';
import type { LayerSpecification, MapGeoJSONFeature } from 'maplibre-gl';
import { describe, expect, it } from 'vitest';
import { mergeUserLayers } from './lib/layer-order';
import { wouldChangePadding } from './lib/utils';
import {
	featureKey,
	keyedFeatures,
	isSameFeatureList,
	prepareFeatures,
	compareFeatureIds,
	reuseFeatures
} from './lib/utilities/features';

describe('partial padding', () => {
	const size = fc.integer({ min: 0, max: 512 });
	const edges = { top: size, right: size, bottom: size, left: size };
	const partial = fc.oneof(
		fc.record(edges, { requiredKeys: ['top'] }),
		fc.record(edges, { requiredKeys: ['right'] }),
		fc.record(edges, { requiredKeys: ['bottom'] }),
		fc.record(edges, { requiredKeys: ['left'] })
	);

	it('predicts exactly when applying a patch changes the camera padding', () => {
		fc.assert(
			fc.property(fc.record(edges), partial, (current, patch) => {
				const applied = { ...current, ...patch };
				const changed = Object.entries(applied).some(
					([side, value]) => current[side as keyof typeof current] !== value
				);
				expect(wouldChangePadding(current, patch)).toBe(changed);
				expect(wouldChangePadding(applied, patch)).toBe(false);
			})
		);
	});
});

describe('source query updates', () => {
	const point = fc
		.record({
			id: fc.constantFrom(undefined, 0, 1, '1', 'index:0', ''),
			x: fc.integer({ min: -180, max: 180 }),
			properties: fc.dictionary(fc.string({ maxLength: 5 }), fc.jsonValue({ maxDepth: 2 }), { maxKeys: 3 }),
			selected: fc.boolean()
		})
		.map(
			({ id, x, properties, selected }) =>
				({
					type: 'Feature',
					id,
					source: 'points',
					properties,
					state: { selected },
					geometry: { type: 'Point', coordinates: [x, 0] }
				}) as unknown as MapGeoJSONFeature
		);

	it('preserves order, missing IDs and repeated fragments with distinct rendering keys', () => {
		fc.assert(
			fc.property(fc.array(point), (frame) => {
				const input = frame.flatMap((feature) => [structuredClone(feature), structuredClone(feature)]);
				const before = structuredClone(input);
				const output = prepareFeatures(input);
				const items = keyedFeatures(output);
				expect(items.map((item) => item.feature)).toStrictEqual(before);
				expect(new Set(items.map((item) => item.key)).size).toBe(input.length);
				prepareFeatures(input, false, compareFeatureIds);
				expect(input).toStrictEqual(before);
			})
		);
	});

	it('publishes the same values as recomputing each frame from scratch', () => {
		// Draw successive frames from a shared pool so edits, repeats and reordering are frequent.
		const sequences = fc
			.array(point, { minLength: 1, maxLength: 8 })
			.chain((pool) => fc.array(fc.array(fc.constantFrom(...pool), { maxLength: 12 }), { minLength: 2, maxLength: 6 }));
		fc.assert(
			fc.property(sequences, (frames) => {
				let previous: readonly MapGeoJSONFeature[] = [];
				let raw: MapGeoJSONFeature[] = [];
				for (const frame of frames) {
					const expected = structuredClone(frame)
						.filter(({ id }, i) => id === undefined || frame.findIndex((f) => f.id === id) === i)
						.sort((a, b) => String(a.id).localeCompare(String(b.id)));
					const next = structuredClone(frame);
					const result = isSameFeatureList(raw, next)
						? previous
						: reuseFeatures(previous, prepareFeatures(next, true, compareFeatureIds), featureKey);
					expect(result).toStrictEqual(expected);
					expect(new Set(result.map(featureKey)).size).toBe(result.length);
					const repeated = structuredClone(expected);
					expect(isSameFeatureList(result, repeated)).toBe(true);
					expect(reuseFeatures(result, repeated, featureKey)).toBe(result);
					previous = result;
					raw = next;
				}
			})
		);
	});
});

describe('style layer order', () => {
	const ids = fc.uniqueArray(fc.integer({ min: 0, max: 9 }).map(String), { maxLength: 10 });
	const layer = (id: string, visible: boolean): LayerSpecification => ({
		id,
		type: 'background',
		layout: { visibility: visible ? 'visible' : 'none' }
	});
	it('preserves user layers before their next surviving base layer, even on ID collisions', () => {
		fc.assert(
			fc.property(ids, ids, ids, (before, after, managed) => {
				const users = new Set(managed);
				const previous = before.map((id) => layer(id, true));
				const next = after.map((id) => layer(id, false));
				// Independent reference: insert one user layer at a time into the new base style.
				const expected = next.filter(({ id }) => !users.has(id) || !before.includes(id));
				previous.forEach((item, i) => {
					if (!users.has(item.id)) return;
					const anchor = before.slice(i + 1).find((id) => !users.has(id) && after.includes(id));
					const index = expected.findIndex((l) => l.id === anchor);
					expected.splice(index < 0 ? expected.length : index, 0, item);
				});
				expect(mergeUserLayers(previous, next, users)).toStrictEqual(expected);
			}),
			{ numRuns: 500 }
		);
	});
});
