import { expect, test } from '@playwright/test';

type Camera = { lng: number; lat: number; zoom: number; mapZoom: number };

test('camera bindings follow gestures and drive the map', async ({ page }) => {
	const errors: string[] = [];
	page.on('pageerror', (err) => errors.push(err.message.split('\n')[0]));

	await page.goto('/test/camera-bindings/');
	await page.waitForFunction(() => (window as unknown as { __setZoom?: unknown }).__setZoom);
	const getCamera = () => page.evaluate(() => (window as unknown as { __getCamera: () => Camera }).__getCamera());

	const canvas = page.locator('.maplibregl-canvas');
	const box = (await canvas.boundingBox())!;
	await page.mouse.move(box.x + 200, box.y + 150);
	await page.mouse.down();
	await page.mouse.move(box.x + 100, box.y + 150, { steps: 10 });
	await page.mouse.up();

	await expect.poll(async () => (await getCamera()).lng).toBeGreaterThan(10);

	await page.evaluate(() => (window as unknown as { __setZoom: (z: number) => void }).__setZoom(4));
	await expect.poll(async () => (await getCamera()).mapZoom).toBe(4);

	expect(errors).toEqual([]);
});

test('a camera prop update keeps an ongoing drag alive', async ({ page }) => {
	const errors: string[] = [];
	page.on('pageerror', (err) => errors.push(err.message.split('\n')[0]));

	await page.goto('/test/camera-bindings/');
	await page.waitForFunction(() => (window as unknown as { __setZoom?: unknown }).__setZoom);
	const getCamera = () => page.evaluate(() => (window as unknown as { __getCamera: () => Camera }).__getCamera());

	const canvas = page.locator('.maplibregl-canvas');
	const box = (await canvas.boundingBox())!;
	await page.mouse.move(box.x + 300, box.y + 150);
	await page.mouse.down();
	await page.mouse.move(box.x + 250, box.y + 150, { steps: 5 });
	await expect.poll(async () => (await getCamera()).lng).toBeGreaterThan(0);

	// Update a camera prop while the button is still held.
	await page.evaluate(() => (window as unknown as { __setZoom: (z: number) => void }).__setZoom(3));
	await expect.poll(async () => (await getCamera()).mapZoom).toBe(3);

	// The drag must keep panning the map after the update.
	const lngAfterUpdate = (await getCamera()).lng;
	await page.mouse.move(box.x + 100, box.y + 150, { steps: 10 });
	await expect.poll(async () => (await getCamera()).lng).toBeGreaterThan(lngAfterUpdate + 10);
	await page.mouse.up();

	expect(errors).toEqual([]);
});
