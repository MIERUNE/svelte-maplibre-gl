import { expect, test } from '@playwright/test';
import { encode } from 'fast-png';
import type { Map } from 'maplibre-gl';

type TestWindow = Window & { __map: Map };

test.use({ deviceScaleFactor: 1 });

test('interleaved deck.gl renders on terrain before and after resizing the map', async ({ page }) => {
	await page.setViewportSize({ width: 640, height: 250 });
	const errors: string[] = [];
	page.on('pageerror', (error) => errors.push(error.message));

	const size = 16;
	const data = new Uint8Array(size * size * 4);
	// A flat, 100 m terrain tile encoded as Mapbox Terrain-RGB.
	for (let offset = 0; offset < data.length; offset += 4) {
		data.set([1, 138, 136, 255], offset);
	}
	const tile = Buffer.from(encode({ width: size, height: size, data, channels: 4, depth: 8 }));
	const demTile = '**/test/deckgl-compat/dem/**';
	await page.route(demTile, (route) => route.fulfill({ body: tile, contentType: 'image/png' }));

	const [response] = await Promise.all([page.waitForResponse(demTile), page.goto('/test/deckgl-compat/')]);
	expect(response.ok(), 'the test DEM tile is served successfully').toBe(true);
	// MapLibre can return sea level until the downloaded DEM is ready to sample.
	await expect
		.poll(() => page.evaluate(() => (window as unknown as TestWindow).__map?.queryTerrainElevation([0, 0])), {
			message: 'MapLibre samples elevation from the decoded DEM',
			timeout: 15_000
		})
		.toBeCloseTo(100);

	const renderedHeight = page.getByTestId('deck-rendered-height');
	await expect(renderedHeight, 'deck.gl renders at the initial height').toHaveText('250');
	await page.setViewportSize({ width: 640, height: 350 });

	await expect
		.poll(() => page.evaluate(() => (window as unknown as TestWindow).__map.getCanvas().height), {
			message: 'MapLibre resizes its canvas to match the new viewport height'
		})
		.toBe(350);
	await expect(renderedHeight, 'deck.gl renders after the map resizes').toHaveText('350');
	expect(errors).toEqual([]);
});
