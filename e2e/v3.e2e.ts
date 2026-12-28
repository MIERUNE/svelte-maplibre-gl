import { test, expect } from '@playwright/test';
import type * as gl from 'maplibre-gl';
import type { CameraState } from '../svelte-maplibre-gl/src/lib/utils';

type State = { map: gl.Map; marker: gl.Marker; popup: gl.Popup; source: gl.GeoJSONSource; camera: CameraState };
declare global {
	interface Window {
		__v3: State;
	}
}
test.beforeEach(async ({ page }) => {
	await page.goto('/test/v3/');
	await expect(page.locator('output')).toHaveText('1');
	await page.waitForFunction(() => window.__v3?.map?.loaded());
});
test('camera updates in both directions and named hash preserves other parameters', async ({ page }) => {
	expect(await page.evaluate(() => window.__v3.map.getZoom())).toBe(3);
	await page.getByText('Camera', { exact: true }).click();
	await expect.poll(() => page.evaluate(() => window.__v3.map.getZoom())).toBe(4);
	await page.evaluate(() => {
		location.hash = 'tab=one&map=6/10/20';
	});
	await page.getByText('Hash', { exact: true }).click();
	await expect.poll(() => page.evaluate(() => window.__v3.camera.center)).toEqual([20, 10]);
	await page.evaluate(() => {
		window.__v3.map.jumpTo({ zoom: 7 });
	});
	await expect.poll(() => page.evaluate(() => window.__v3.camera.zoom)).toBe(7);
	await expect(page).toHaveURL(/#tab=one&map=7\/10\/20/);
	await page.getByText('Hash', { exact: true }).click();
	await page.evaluate(() => {
		window.__v3.map.jumpTo({ zoom: 8 });
	});
	await expect(page).toHaveURL(/#tab=one&map=7\/10\/20/);
});
test('instance bindings and class arrays follow constructor option changes', async ({ page }) => {
	const before = await page.evaluateHandle(() => window.__v3);
	await page.getByText('Options', { exact: true }).click();
	await expect(page.locator('.target.active')).toHaveCount(3);
	await expect(page.locator('.maplibregl-popup-close-button')).toHaveCount(1);
	expect(
		await page.evaluate((old) => old.marker !== window.__v3.marker && old.popup !== window.__v3.popup, before)
	).toBe(true);
});
test('source and layer identity changes preserve order and managed state', async ({ page }) => {
	const order = () => page.evaluate(() => window.__v3.map.getLayersOrder());
	await expect.poll(order).toEqual(['old', 'last']);
	await page.getByText('Layer', { exact: true }).click();
	await expect.poll(order).toEqual(['new', 'last']);
	const original = await page.evaluateHandle(() => window.__v3.source);
	await page.getByText('Buffer', { exact: true }).click();
	await expect
		.poll(() =>
			page.evaluate(
				(old) =>
					!!window.__v3.source &&
					old !== window.__v3.source &&
					window.__v3.source === window.__v3.map.getSource('first'),
				original
			)
		)
		.toBe(true);
	await expect.poll(order).toEqual(['new', 'last']);
	await page.getByText('Source', { exact: true }).click();
	await expect
		.poll(() =>
			page.evaluate(() => {
				const { map, source } = window.__v3;
				return [
					!map.getSource('first'),
					!!source && source === map.getSource('second'),
					map.getSource('second') && map.getFeatureState({ source: 'second', id: 1 }).selected
				];
			})
		)
		.toEqual([true, true, true]);
	await expect.poll(order).toEqual(['new', 'last']);
});
test('idle queries ignore render events', async ({ page }) => {
	await page.getByText('Idle', { exact: true }).click();
	const counts = await page.evaluate(async () => {
		const { map } = window.__v3;
		const original = map.querySourceFeatures.bind(map);
		let count = 0;
		map.querySourceFeatures = (...args) => {
			count++;
			return original(...args);
		};
		map.fire('render');
		await Promise.resolve();
		const afterRender = count;
		map.fire('idle');
		await Promise.resolve();
		return [afterRender, count];
	});
	expect(counts).toEqual([0, 1]);
});

test('uninitialized camera binding receives moves', async ({ page }) => {
	await page.evaluate(() => {
		window.__v3.map.jumpTo({ zoom: 5 });
	});
	await expect.poll(() => page.evaluate(() => window.__v3.camera?.zoom)).toBe(5);
});
test('rebuilding a source keeps sibling layers', async ({ page }) => {
	await page.getByText('Sibling', { exact: true }).click();
	const order = () => page.evaluate(() => window.__v3.map.getLayersOrder());
	await expect.poll(order).toEqual(['old', 'last', 'sibling']);
	const original = await page.evaluateHandle(() => window.__v3.source);
	await page.getByText('Buffer', { exact: true }).click();
	await expect
		.poll(() =>
			page.evaluate(
				(old) =>
					!!window.__v3.source &&
					old !== window.__v3.source &&
					window.__v3.source === window.__v3.map.getSource('first'),
				original
			)
		)
		.toBe(true);
	await expect.poll(order).toEqual(['old', 'last', 'sibling']);
});

test('construction options and canvas element identity update independently of source IDs', async ({ page }) => {
	const before = await page.evaluateHandle(() => window.__v3);
	const canvas = () => page.evaluate(() => window.__v3.map.getSource<gl.CanvasSource>('canvas')?.getCanvas().id);
	await expect.poll(canvas).toBe('canvas-a');
	await page.getByText('Alternate', { exact: true }).click();
	await expect.poll(canvas).toBe('canvas-b');
	await expect(page.locator('.control-test.highlight')).toHaveCount(1);
	await expect
		.poll(() =>
			page.evaluate((old) => {
				const { map, source, marker, popup } = window.__v3;
				return [
					source !== old.source,
					marker !== old.marker,
					popup !== old.popup,
					map.getFeatureState({ source: 'first', id: 1 }).selected
				];
			}, before)
		)
		.toEqual([true, true, true, true]);
});

test('a sibling layer follows a renamed source', async ({ page }) => {
	await page.getByText('Sibling', { exact: true }).click();
	const state = () =>
		page.evaluate(() => {
			const { map } = window.__v3;
			return [
				map.getLayer('sibling')?.source,
				!!map.getSource('first'),
				!!map.getSource('second'),
				map.getLayersOrder()
			];
		});
	const order = ['old', 'last', 'sibling'];
	await expect.poll(state).toEqual(['first', true, false, order]);
	await page.getByText('Source', { exact: true }).click();
	await expect.poll(state).toEqual(['second', false, true, order]);
	await page.getByText('Source', { exact: true }).click();
	await expect.poll(state).toEqual(['first', true, false, order]);
});

test('sibling layer and source unmount together', async ({ page }) => {
	const state = () =>
		page.evaluate(() => {
			const { map } = window.__v3;
			return [!!map.getLayer('temporary-layer'), !!map.getSource('temporary')];
		});
	const toggle = page.getByText('Pair', { exact: true });
	await toggle.click();
	await expect.poll(state).toEqual([true, true]);
	await toggle.click();
	await expect.poll(state).toEqual([false, false]);
});

test('renaming keeps order among layers with the same beforeId', async ({ page }) => {
	const order = () => page.evaluate(() => window.__v3.map.getLayersOrder());
	await page.getByText('Anchored', { exact: true }).click();
	await expect.poll(order).toEqual(['old', 'before', 'between', 'last']);
	await page.getByText('Layer', { exact: true }).click();
	await expect.poll(order).toEqual(['new', 'after', 'between', 'last']);
});

test('renaming a source and child together preserves the child position', async ({ page }) => {
	await page.getByText('Both IDs', { exact: true }).click();
	await expect.poll(() => page.evaluate(() => window.__v3.map.getLayersOrder())).toEqual(['new', 'last']);
});

test('remounting a deferred source replaces it and survives later layer removal', async ({ page }) => {
	const errors: string[] = [];
	page.on('pageerror', (error) => errors.push(error.message));
	const state = () =>
		page.evaluate(() => {
			const { map } = window.__v3;
			const source = map.getSource<gl.GeoJSONSource>('temporary');
			return [!!map.getLayer('temporary-layer'), !!source, source?.serialize().buffer ?? null];
		});
	await page.getByText('Pair', { exact: true }).click();
	await expect.poll(state).toEqual([true, true, 0]);
	// Unmount only the source while its sibling layer still references it.
	await page.getByText('Temp source', { exact: true }).click();
	await expect.poll(state).toEqual([true, true, 0]);
	// Remount the source with new options before the layer leaves.
	await page.getByText('Temp source', { exact: true }).click();
	await expect.poll(state).toEqual([true, true, 33]);
	// Removing the sibling layer afterwards must not remove the remounted source.
	await page.getByText('Temp layer', { exact: true }).click();
	await expect.poll(state).toEqual([false, true, 33]);
	// Finally unmounting the source removes it cleanly.
	await page.getByText('Temp source', { exact: true }).click();
	await expect.poll(state).toEqual([false, false, null]);
	expect(errors).toEqual([]);
});
