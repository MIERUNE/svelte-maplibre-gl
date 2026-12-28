import { expect, test, type Page } from '@playwright/test';
import type { Map } from 'maplibre-gl';

type TestWindow = Window & {
	__map: Map;
	__requests: { url: string; resolve: (image: ImageBitmap) => void; reject: () => void }[];
};

test.beforeEach(async ({ page }) => {
	await page.goto('/test/image-loader/');
	await page.waitForFunction(() => (window as unknown as TestWindow).__map?.isStyleLoaded());
	// Resolve each request explicitly so we can test out-of-order responses without timers.
	await page.evaluate(() => {
		const w = window as unknown as TestWindow;
		w.__requests = [];
		w.__map.loadImage = (url) =>
			new Promise((resolve, reject) => {
				w.__requests.push({
					url,
					resolve: (data) => resolve({ data }),
					reject: () => reject(new Error('test failure'))
				});
			});
	});
});

async function finish(page: Page, index: number, width: number) {
	await page.evaluate(
		async ({ index, width }) => {
			const request = (window as unknown as TestWindow).__requests[index];
			if (width) request.resolve(await createImageBitmap(new ImageData(width, 1)));
			else request.reject();
		},
		{ index, width }
	);
}
function image(page: Page) {
	return page.evaluate(() => {
		const map = (window as unknown as TestWindow).__map;
		const icon = map.getImage('icon');
		return icon && [icon.data.width, icon.pixelRatio];
	});
}
function requests(page: Page) {
	return page.evaluate(() => (window as unknown as TestWindow).__requests.map((r) => r.url));
}

test('only the current batch can finish loading and its image survives style rebuilds', async ({ page }) => {
	await page.getByText('First', { exact: true }).click();
	await page.getByText('Second', { exact: true }).click();
	await page.getByText('Change ratio').click();
	expect(await requests(page)).toEqual(['/a.png', '/b.png']);
	await finish(page, 0, 1);
	await expect(page.locator('output')).toHaveText('true');
	await expect(page.getByText('Images ready')).toHaveCount(0);
	expect(await image(page)).toBeUndefined();
	await finish(page, 1, 2);
	await expect(page.locator('output')).toHaveText('false');
	await expect(page.getByText('Images ready')).toBeAttached();
	await expect.poll(() => image(page)).toEqual([2, 2]);
	await page.evaluate(async () => {
		const map = (window as unknown as TestWindow).__map;
		const loaded = map.once('style.load');
		map.setStyle({ version: 8, sources: {}, layers: [] }, { diff: false });
		await loaded;
	});
	await expect.poll(() => image(page)).toEqual([2, 2]);
	expect(await requests(page)).toHaveLength(2);
	await page.getByText('Unmount').click();
	await expect.poll(() => image(page)).toBeUndefined();
});

test('metadata still updates after a differently sized replacement', async ({ page }) => {
	await page.getByText('First', { exact: true }).click();
	await finish(page, 0, 1);
	await expect.poll(() => image(page)).toEqual([1, 1]);
	await page.getByText('Second', { exact: true }).click();
	await finish(page, 1, 2);
	await expect.poll(() => image(page)).toEqual([2, 1]);
	await page.getByText('Change ratio').click();
	await expect.poll(() => image(page)).toEqual([2, 2]);
	expect(await requests(page)).toEqual(['/a.png', '/b.png']);
});

test('a failed URL can be retried and a late response cannot restore an unmounted image', async ({ page }) => {
	await page.getByText('First', { exact: true }).click();
	await finish(page, 0, 0);
	await expect(page.locator('output')).toHaveText('false');
	await page.getByText('Change ratio').click();
	await expect.poll(() => requests(page)).toEqual(['/a.png', '/a.png']);
	await finish(page, 1, 1);
	await expect.poll(() => image(page)).toEqual([1, 2]);
	await page.getByText('Second', { exact: true }).click();
	await page.getByText('Unmount').click();
	await expect(page.locator('output')).toHaveText('false');
	await finish(page, 2, 2);
	expect(await image(page)).toBeUndefined();
});
