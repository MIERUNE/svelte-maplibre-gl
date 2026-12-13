import { expect, test } from '@playwright/test';
import type { Map, StyleSpecification } from 'maplibre-gl';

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
