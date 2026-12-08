import { expect, test } from '@playwright/test';
import { encode } from 'fast-png';
import type { Map } from 'maplibre-gl';

type TestWindow = Window & { __map: Map };

test('interleaved deck.gl renders on terrain before and after resizing the map', async ({ page }) => {
	const errors: string[] = [];
	page.on('pageerror', (error) => errors.push(error.message));

	const size = 16;
	const data = new Uint8Array(size * size * 4);
	// A flat, 100 m terrain tile encoded as Mapbox Terrain-RGB.
	for (let offset = 0; offset < data.length; offset += 4) {
		data.set([1, 138, 136, 255], offset);
	}
	const tile = Buffer.from(encode({ width: size, height: size, data, channels: 4, depth: 8 }));
	await page.route('**/test/deckgl-compat/dem/**', (route) => route.fulfill({ body: tile, contentType: 'image/png' }));

	await page.goto('/test/deckgl-compat/');
	await expect
		.poll(() => page.evaluate(() => (window as unknown as TestWindow).__map?.queryTerrainElevation([0, 0])))
		.toBeCloseTo(100);

	const frames = page.getByTestId('deck-frames');
	await expect.poll(async () => Number(await frames.textContent())).toBeGreaterThan(0);
	const beforeResize = Number(await frames.textContent());
	await page.getByRole('button', { name: 'Resize map' }).click();

	await expect
		.poll(() => page.evaluate(() => (window as unknown as TestWindow).__map.getCanvas().clientHeight))
		.toBe(350);
	await expect.poll(async () => Number(await frames.textContent())).toBeGreaterThan(beforeResize);
	expect(errors).toEqual([]);
});
