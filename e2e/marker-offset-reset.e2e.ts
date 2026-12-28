import { expect, test } from '@playwright/test';

test('marker offset can be reset to the default', async ({ page }) => {
	const errors: string[] = [];
	page.on('pageerror', (err) => errors.push(err.message.split('\n')[0]));

	await page.goto('/test/marker-offset-reset/');
	await page.waitForFunction(() => (window as unknown as { __setMarkerOffset?: unknown }).__setMarkerOffset);
	const marker = page.locator('.offset-marker');
	await expect(marker).toBeVisible();

	const initialX = await marker.evaluate((el) => el.getBoundingClientRect().x);

	await page.evaluate(() => {
		(window as unknown as { __setMarkerOffset: (next: [number, number] | undefined) => void }).__setMarkerOffset([
			40, 0
		]);
	});
	await expect.poll(async () => marker.evaluate((el) => el.getBoundingClientRect().x)).toBeGreaterThan(initialX + 30);

	await page.evaluate(() => {
		(window as unknown as { __setMarkerOffset: (next: [number, number] | undefined) => void }).__setMarkerOffset(
			undefined
		);
	});
	await expect.poll(async () => marker.evaluate((el) => el.getBoundingClientRect().x)).toBeCloseTo(initialX, 0);

	expect(errors).toEqual([]);
});

test('dragging a marker updates its binding and the prop moves it back', async ({ page }) => {
	await page.goto('/test/marker-offset-reset/');
	const marker = page.locator('.offset-marker');
	await expect(marker).toBeVisible();
	const start = (await marker.boundingBox())!;
	await marker.hover();
	await page.mouse.down();
	await page.mouse.move(start.x + 80, start.y + start.height / 2, { steps: 8 });
	await page.mouse.up();
	await expect.poll(async () => Number(await page.locator('output').textContent())).toBeGreaterThan(0);
	await page.getByRole('button', { name: 'Reset position' }).click();
	await expect.poll(async () => (await marker.boundingBox())?.x).toBeCloseTo(start.x, 0);
});
