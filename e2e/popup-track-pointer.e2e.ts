import { expect, test } from '@playwright/test';

test('popup leaves pointer tracking when trackPointer becomes false', async ({ page }) => {
	const errors: string[] = [];
	page.on('pageerror', (err) => errors.push(err.message.split('\n')[0]));

	await page.goto('/test/popup-track-pointer/');
	await page.waitForFunction(() => (window as unknown as { __setTrackPointer?: unknown }).__setTrackPointer);
	await expect(page.locator('.maplibregl-canvas-container')).toHaveClass(/maplibregl-track-pointer/);
	await expect(page.locator('.maplibregl-popup')).toHaveClass(/maplibregl-popup-track-pointer/);

	await page.evaluate(() => {
		(window as unknown as { __setTrackPointer: (next: boolean) => void }).__setTrackPointer(false);
	});

	await expect(page.locator('.maplibregl-canvas-container')).not.toHaveClass(/maplibregl-track-pointer/);
	await expect(page.locator('.maplibregl-popup')).not.toHaveClass(/maplibregl-popup-track-pointer/);
	expect(errors).toEqual([]);
});

test('closing and reopening a popup keeps its open binding in sync', async ({ page }) => {
	await page.goto('/test/popup-track-pointer/');
	await page.evaluate(() =>
		(window as unknown as { __setTrackPointer: (next: boolean) => void }).__setTrackPointer(false)
	);
	const popup = page.locator('.maplibregl-popup');
	for (const target of [page.locator('.maplibregl-popup-close-button'), page.locator('.maplibregl-canvas')]) {
		await target.click({ position: { x: 5, y: 5 } });
		await expect(page.locator('output')).toHaveText('false');
		await expect(popup).toHaveCount(0);
		await page.getByRole('button', { name: 'Open popup' }).click();
		await expect(page.locator('output')).toHaveText('true');
		await expect(popup).toHaveCount(1);
	}
});
