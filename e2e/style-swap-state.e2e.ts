import { expect, test, type Page } from '@playwright/test';
import type { GeoJSONSource, Map } from 'maplibre-gl';

type TestWindow = Window & { __map: Map; __source: GeoJSONSource };

test('style changes preserve global state overrides and reconnect a rebuilt source', async ({ page }) => {
	const errors: string[] = [];
	page.on('pageerror', (error) => errors.push(error.message));
	await page.goto('/test/style-swap-state/');
	await page.waitForFunction(() => (window as unknown as TestWindow).__source);
	const originalSource = await page.evaluateHandle(() => (window as unknown as TestWindow).__source);

	const getGlobalState = () => page.evaluate(() => (window as unknown as TestWindow).__map.getGlobalState());
	await page.getByRole('button', { name: 'Update state' }).click();
	await expect.poll(getGlobalState).toMatchObject({ mode: 'runtime', removed: 'first' });

	await page.getByRole('button', { name: 'Switch style' }).click();
	await expect.poll(getGlobalState).toMatchObject({ mode: 'runtime', removed: 'second' });
	expect(
		await page.evaluate(
			(original) => (window as unknown as TestWindow).__map.getSource('managed') === original,
			originalSource
		)
	).toBe(true);

	await page.getByRole('button', { name: 'Rebuild style' }).click();
	await expect.poll(getGlobalState).toMatchObject({ mode: 'runtime', removed: 'third' });
	await expect
		.poll(() =>
			page.evaluate((original) => {
				const { __map, __source } = window as unknown as TestWindow;
				const current = __map.getSource('managed');
				return { replaced: Boolean(current && current !== original), bound: __source === current };
			}, originalSource)
		)
		.toEqual({ replaced: true, bound: true });

	await page.getByRole('button', { name: 'Update data' }).click();
	await expect
		.poll(() =>
			page.evaluate(() => (window as unknown as TestWindow).__map.getSource<GeoJSONSource>('managed')?.getData())
		)
		.toMatchObject({ features: [{ geometry: { type: 'Point', coordinates: [0, 0] } }] });
	await page.getByRole('button', { name: 'Clear state' }).click();
	await expect.poll(getGlobalState).toMatchObject({ mode: 'third', removed: 'third' });
	await originalSource.dispose();
	expect(errors).toEqual([]);
});

async function rebuildStyle(page: Page) {
	const original = await page.evaluateHandle(() => (window as unknown as TestWindow).__source);
	await page.getByRole('button', { name: 'Rebuild style' }).click();
	await page.waitForFunction((previous) => {
		const source = (window as unknown as TestWindow).__source;
		return source && source !== previous;
	}, original);
	await original.dispose();
}

test('feature state follows selection, style rebuilds and unmounting', async ({ page }) => {
	await page.goto('/test/style-swap-state/');
	await page.waitForFunction(() => (window as unknown as TestWindow).__source);
	const click = (name: string) => page.getByRole('button', { name }).click();
	const states = () =>
		page.evaluate(() => {
			const { __map } = window as unknown as TestWindow;
			return [0, 1].map((id) => __map.getFeatureState({ source: 'managed', id }));
		});
	await expect.poll(states).toEqual([{ selected: true, highlight: true }, {}]);
	await page.evaluate(() => {
		(window as unknown as TestWindow).__map.setFeatureState({ source: 'managed', id: 0 }, { external: true });
	});
	await expect.poll(states).toEqual([{ external: true, selected: true, highlight: true }, {}]);
	await click('Remove highlight');
	await expect.poll(states).toEqual([{ external: true, selected: true }, {}]);
	await click('Select second');
	await expect.poll(states).toEqual([{ external: true }, { selected: true }]);
	await rebuildStyle(page);
	await expect.poll(states).toEqual([{}, { selected: true }]);
	await click('Deselect');
	await expect.poll(states).toEqual([{}, {}]);
});

test('a newer style supersedes an in-flight request and keeps the latest overrides', async ({ page }) => {
	let release!: () => void;
	const gate = new Promise<void>((resolve) => {
		release = resolve;
	});
	await page.route('**/pending-style.json', async (route) => {
		await gate;
		await route.fulfill({ json: { version: 8, sources: {}, layers: [], state: { removed: { default: 'stale' } } } });
	});
	await page.goto('/test/style-swap-state/');
	await page.waitForFunction(() => (window as unknown as TestWindow).__source);
	const pending = page.waitForRequest('**/pending-style.json');
	try {
		await page.getByRole('button', { name: 'Load remote style' }).click();
		await pending;
		await page.getByRole('button', { name: 'Update state' }).click();
		await page.getByRole('button', { name: 'Switch style' }).click();
	} finally {
		release();
	}
	// A superseded request may be cancelled or finish after the new style is active.
	const response = await (await pending).response();
	await response?.finished();
	await page.evaluate(async () => {
		const map = (window as unknown as TestWindow).__map;
		const idle = map.once('idle');
		map.triggerRepaint();
		await idle;
	});
	await expect
		.poll(() => page.evaluate(() => (window as unknown as TestWindow).__map.getGlobalState()))
		.toMatchObject({ mode: 'runtime', removed: 'second' });
});

test('a managed image can be resized, restored on rebuild and removed', async ({ page }) => {
	await page.goto('/test/style-swap-state/');
	await page.waitForFunction(() => (window as unknown as TestWindow).__source);
	const image = () =>
		page.evaluate(() => {
			const badge = (window as unknown as TestWindow).__map.getImage('badge');
			return badge && [badge.data.width, badge.pixelRatio];
		});
	const cycle = page.getByRole('button', { name: 'Cycle image' });
	await cycle.click();
	await expect.poll(image).toEqual([1, 2]);
	await cycle.click();
	await expect.poll(image).toEqual([2, 2]);
	await rebuildStyle(page);
	await expect.poll(image).toEqual([2, 2]);
	await cycle.click();
	await expect.poll(image).toBeUndefined();
});

test('raster alpha updates in place and survives a style rebuild', async ({ page }) => {
	const errors: string[] = [];
	page.on('pageerror', (error) => errors.push(error.message));
	await page.goto('/test/style-swap-state/');
	await page.waitForFunction(() => (window as unknown as TestWindow).__map?.getSource('raster'));
	const original = await page.evaluateHandle(() => (window as unknown as TestWindow).__map.getSource('raster'));
	const supportsAlpha = await original.evaluate((source) => !!source && 'setPremultiplyAlpha' in source);
	const state = () =>
		page.evaluate((first) => {
			const map = (window as unknown as TestWindow).__map;
			const source = map.getSource('raster');
			// MapLibre exposes the setter but no public getter for this runtime option.
			const alpha = source && '_premultiplyAlpha' in source ? source._premultiplyAlpha : null;
			return [!!source, source === first, alpha, Object.hasOwn(map.getStyle().sources.raster, 'premultiplyAlpha')];
		}, original);
	const off = supportsAlpha ? false : null;
	await expect.poll(state).toEqual([true, true, off, false]);
	await page.getByText('Reset alpha', { exact: true }).click();
	await expect.poll(state).toEqual([true, true, supportsAlpha ? true : null, false]);
	await page.getByText('Preserve RGBA', { exact: true }).click();
	await expect.poll(state).toEqual([true, true, off, false]);
	await rebuildStyle(page);
	await expect.poll(state).toEqual([true, false, off, false]);
	await original.dispose();
	expect(errors).toEqual([]);
});
