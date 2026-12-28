import { expect, test } from '@playwright/test';
import type { Map } from 'maplibre-gl';

type TestWindow = Window & { __map?: Map; __errors: string[] };

for (const loading of [false, true]) {
	test(`changing type with paint and layout ${loading ? 'while the style loads' : 'after load'} reports no errors`, async ({
		page
	}) => {
		let release!: () => void;
		const gate = new Promise<void>((resolve) => (release = resolve));
		await page.route('**/layer-type-style.json', async (route) => {
			await gate;
			await route.fulfill({ json: { version: 8, sources: {}, layers: [] } });
		});
		const layer = () =>
			page.evaluate(() => {
				const map = (window as unknown as TestWindow).__map;
				if (!map?.style?._loaded) return;
				const { type, paint, layout } = map.getStyle().layers.find((layer) => layer.id === 'shape') ?? {};
				return { type, paint, layout };
			});
		const circle = { type: 'circle', paint: { 'circle-color': 'red' }, layout: { 'circle-sort-key': 1 } };
		const line = { type: 'line', paint: { 'line-color': 'blue' }, layout: { 'line-cap': 'round' } };
		const toggle = page.getByText('Toggle type', { exact: true });

		if (!loading) release();
		await page.goto('/test/layer-type-change/', { waitUntil: 'domcontentloaded' });
		await page.waitForFunction(() => (window as unknown as TestWindow).__map);
		if (!loading) await expect.poll(layer).toEqual(circle);
		await toggle.click();
		release();
		await expect.poll(layer).toEqual(line);
		await toggle.click();
		await expect.poll(layer).toEqual(circle);
		expect(await page.evaluate(() => (window as unknown as TestWindow).__errors)).toEqual([]);
	});
}
