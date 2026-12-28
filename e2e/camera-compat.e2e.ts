import { createRequire } from 'node:module';
import { expect, test } from '@playwright/test';
import type { Map as MapLibreMap, ImageSource, PaddingOptions } from 'maplibre-gl';

const require = createRequire(import.meta.url);
const { version }: { version: string } = require('maplibre-gl/package.json');

type TestWindow = Window & {
	__map: MapLibreMap;
	__setPadding: (value: PaddingOptions) => Promise<void>;
	__getPadding: () => PaddingOptions | undefined;
};

test('camera bindings work with supported MapLibre versions', async ({ page }) => {
	const errors: string[] = [];
	page.on('pageerror', (error) => errors.push(error.message));
	await page.goto('/test/camera-compat/', { waitUntil: 'domcontentloaded' });
	await page.waitForFunction(() => (window as unknown as TestWindow).__map?.getSource('empty-image'));
	await page.getByRole('button', { name: 'Set camera' }).click();
	await expect.poll(() => page.evaluate(() => (window as unknown as TestWindow).__map.getZoom())).toBeCloseTo(4);
	await expect.poll(() => page.evaluate(() => (window as unknown as TestWindow).__map.getBearing())).toBeCloseTo(45);
	await page.evaluate(() => {
		(window as unknown as TestWindow).__map.jumpTo({ zoom: 3, bearing: 20 });
	});
	await expect(page.locator('[data-camera]')).toHaveText('3.0 / 20.0');
	expect(errors).toEqual([]);
});

test('partial padding only moves the camera when a specified edge changes', async ({ page }) => {
	await page.goto('/test/camera-compat/', { waitUntil: 'domcontentloaded' });
	await page.waitForFunction(() => (window as unknown as TestWindow).__map?.getSource('empty-image'));

	const result = await page.evaluate(async () => {
		const { __map: map, __setPadding: setPadding } = window as unknown as TestWindow;
		map.setPadding({ left: 24, right: 40 });
		let reactiveMoves = 0;
		map.on('move', (event) => {
			if ('reactivity' in event && event.reactivity) reactiveMoves++;
		});

		await setPadding({ left: 24 });
		const unchangedMoves = reactiveMoves;
		await setPadding({ left: 48 });
		return { unchangedMoves, reactiveMoves, padding: map.getPadding() };
	});

	expect(result).toEqual({
		unchangedMoves: 0,
		reactiveMoves: 1,
		padding: { top: 0, right: 40, bottom: 0, left: 48 }
	});
});

test('a partial padding binding keeps its shape when the map moves', async ({ page }) => {
	await page.goto('/test/camera-compat/', { waitUntil: 'domcontentloaded' });
	await page.waitForFunction(() => (window as unknown as TestWindow).__map?.getSource('empty-image'));

	const padding = await page.evaluate(async () => {
		const { __map: map, __setPadding: setPadding, __getPadding: getPadding } = window as unknown as TestWindow;
		await setPadding({ left: 24 });
		map.jumpTo({ zoom: 3 });
		await new Promise((resolve) => requestAnimationFrame(resolve));
		return getPadding();
	});

	expect(padding).toEqual({ left: 24 });
});

test('an initially empty image source can receive a URL', async ({ page }) => {
	const [major, minor] = version.split('.').map(Number);
	test.skip(major < 6 || (major === 6 && minor < 7), 'URL-less image sources require MapLibre GL JS 6.7 or later');
	const errors: string[] = [];
	page.on('pageerror', (error) => errors.push(error.message));
	await page.goto('/test/camera-compat/?empty-image', { waitUntil: 'domcontentloaded' });
	await page.waitForFunction(() => (window as unknown as TestWindow).__map?.getSource('empty-image'));
	await page.getByRole('button', { name: 'Set image' }).click();
	await expect
		.poll(() =>
			page.evaluate(() => {
				const spec = (window as unknown as TestWindow).__map.getSource<ImageSource>('empty-image')?.serialize();
				return spec?.type === 'image' ? spec.url : undefined;
			})
		)
		.toContain('favicon.png');
	expect(errors).toEqual([]);
});
