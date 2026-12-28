import { expect, test } from '@playwright/test';
import type { GeoJSONSource, Map, MapGeoJSONFeature, StyleSpecification } from 'maplibre-gl';

const style = { version: 8, sources: {}, layers: [] } satisfies StyleSpecification;

test('in-place layer changes are applied before and after the style loads', async ({ page }) => {
	let releaseStyle!: () => void;
	const styleGate = new Promise<void>((resolve) => {
		releaseStyle = resolve;
	});
	await page.route('**/reactive-layer-style.json', async (route) => {
		await styleGate;
		await route.fulfill({ json: style });
	});

	const layerProperties = () =>
		page.evaluate(() => {
			const { __map: map } = window as unknown as { __map: Map };
			const id = 'point-layer';
			if (map.getLayer(id)) {
				return [map.getPaintProperty(id, 'circle-radius'), map.getLayoutProperty(id, 'visibility'), map.getFilter(id)];
			}
		});

	try {
		await page.goto('/test/reactive-layer-features/', { waitUntil: 'domcontentloaded' });
		await page.waitForFunction(() => (window as unknown as { __map?: Map }).__map);
		await page.getByRole('button', { name: 'Update layer' }).click();
		releaseStyle();
		await expect.poll(layerProperties).toEqual([7, 'none', ['==', ['get', 'name'], 'Second point']]);

		await page.getByRole('button', { name: 'Update layer' }).click();
		await expect.poll(layerProperties).toEqual([10, 'visible', ['==', ['get', 'name'], 'First point']]);
		await page.getByRole('button', { name: 'Reset layer' }).click();
		await expect.poll(async () => (await layerProperties())?.slice(0, 2)).toEqual([undefined, undefined]);
	} finally {
		releaseStyle();
	}
});

test('source query renders multiple features without IDs', async ({ page }) => {
	const errors: string[] = [];
	page.on('pageerror', (error) => errors.push(error.message));
	await page.route('**/reactive-layer-style.json', (route) => route.fulfill({ json: style }));
	await page.goto('/test/reactive-layer-features/');
	await expect(page.getByText('First point', { exact: true })).toBeVisible();
	await expect(page.getByText('Second point', { exact: true })).toBeVisible();
	expect(errors).toEqual([]);
});

test('source queries skip unchanged repaints and publish edits with the same ID', async ({ page }) => {
	type QueryWindow = Window & { __map: Map; __features: MapGeoJSONFeature[] };
	await page.route('**/reactive-layer-style.json', (route) => route.fulfill({ json: style }));
	await page.goto('/test/reactive-layer-features/');
	await expect(page.locator('[data-point]')).toHaveCount(2);
	const setPoint = (name: string, lng: number) =>
		page.evaluate(
			({ name, lng }) => {
				const map = (window as unknown as QueryWindow).__map;
				map.getSource<GeoJSONSource>('points')!.setData({
					type: 'Feature',
					id: 1,
					properties: { name },
					geometry: { type: 'Point', coordinates: [lng, 0.2] }
				});
			},
			{ name, lng }
		);
	await setPoint('One', 0.2);
	await expect(page.locator('[data-point]')).toHaveText(['One']);
	expect(
		await page.evaluate(async () => {
			const w = window as unknown as QueryWindow;
			const before = w.__features;
			for (let i = 0; i < 3; i++) {
				const rendered = w.__map.once('render');
				w.__map.triggerRepaint();
				await rendered;
			}
			return before === w.__features;
		})
	).toBe(true);
	await setPoint('Updated', 0.2);
	await expect(page.locator('[data-point]')).toHaveText(['Updated']);
	await setPoint('Updated', 0.4);
	await expect
		.poll(() =>
			page.evaluate(() => {
				const geometry = (window as unknown as QueryWindow).__features[0]?.geometry;
				return geometry?.type === 'Point' ? geometry.coordinates[0] : undefined;
			})
		)
		.toBeCloseTo(0.4, 2);
});

test('queued sources use the latest constructor options', async ({ page }) => {
	let release!: () => void;
	const gate = new Promise<void>((resolve) => (release = resolve));
	await page.route('**/reactive-layer-style.json', async (route) => {
		await gate;
		await route.fulfill({ json: style });
	});
	try {
		await page.goto('/test/reactive-layer-features/', { waitUntil: 'domcontentloaded' });
		await page.waitForFunction(() => (window as unknown as { __map?: Map }).__map);
		await page.getByText('Change buffer', { exact: true }).click();
	} finally {
		release();
	}
	await expect
		.poll(() =>
			page.evaluate(() => {
				const map = (window as unknown as { __map: Map }).__map;
				return map.getSource<GeoJSONSource>('points')?.serialize().buffer;
			})
		)
		.toBe(77);
});

test('renaming a layer after clearing beforeId preserves its position', async ({ page }) => {
	await page.route('**/reactive-layer-style.json', (route) =>
		route.fulfill({ json: { ...style, layers: [{ id: 'anchor', type: 'background' }] } })
	);
	await page.goto('/test/reactive-layer-features/');
	const order = () => page.evaluate(() => (window as unknown as { __map?: Map }).__map?.getLayersOrder());
	await expect.poll(order).toEqual(['anchor', 'point-layer']);
	await page.getByText('Move before anchor', { exact: true }).click();
	await expect.poll(order).toEqual(['point-layer', 'anchor']);
	await page.getByText('Move to top', { exact: true }).click();
	await expect.poll(order).toEqual(['anchor', 'point-layer']);
	await page.evaluate(() => {
		(window as unknown as { __map: Map }).__map.addLayer({ id: 'extra', type: 'background' });
	});
	await page.getByText('Rename layer', { exact: true }).click();
	await expect.poll(order).toEqual(['anchor', 'renamed', 'extra']);
});

test('a source removed while the style loads does not block later sources', async ({ page }) => {
	const errors: string[] = [];
	page.on('pageerror', (error) => errors.push(error.message));
	let release!: () => void;
	const gate = new Promise<void>((resolve) => (release = resolve));
	await page.route('**/reactive-layer-style.json', async (route) => {
		await gate;
		await route.fulfill({ json: style });
	});
	try {
		await page.goto('/test/reactive-layer-features/', { waitUntil: 'domcontentloaded' });
		await page.waitForFunction(() => (window as unknown as { __map?: Map }).__map);
		await page.getByText('Remove source', { exact: true }).click();
	} finally {
		release();
	}
	await expect
		.poll(() =>
			page.evaluate(() => {
				const map = (window as unknown as { __map: Map }).__map;
				return map.style?._loaded ? Object.keys(map.getStyle().sources) : undefined;
			})
		)
		.toEqual(['points']);
	expect(errors).toEqual([]);
});
