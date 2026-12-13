import { expect, test } from '@playwright/test';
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
