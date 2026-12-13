import { expect, test } from '@playwright/test';
import type { Map } from 'maplibre-gl';

test('rendered query keeps features that repeat an ID across tiles and layers', async ({ page }) => {
	const errors: string[] = [];
	page.on('pageerror', (error) => errors.push(error.message));
	// Svelte reports duplicate keys in a keyed each block as a console error.
	page.on('console', (message) => {
		if (message.type() === 'error' && message.text().includes('svelte.dev/e/')) errors.push(message.text());
	});
	await page.goto('/test/query-rendered-duplicates/');
	await page.waitForFunction(() => {
		const map = (window as unknown as { __map?: Map }).__map;
		return map?.loaded() && map.queryRenderedFeatures({ layers: ['fill-a', 'fill-b'] }).length > 0;
	});
	const queried = await page.evaluate(() =>
		(window as unknown as { __map: Map }).__map
			.queryRenderedFeatures({ layers: ['fill-a', 'fill-b'] })
			.map((feature) => `${feature.layer.id}:${feature.id}`)
			.sort()
	);
	// The square crosses tile boundaries, so each layer returns it more than once.
	expect(queried.filter((key) => key === 'fill-a:1').length).toBeGreaterThan(1);
	await expect.poll(async () => (await page.locator('[data-feature]').allTextContents()).sort()).toEqual(queried);
	expect(errors).toEqual([]);
});
