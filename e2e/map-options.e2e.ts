import { createRequire } from 'node:module';
import { expect, test } from '@playwright/test';
import type { Map } from 'maplibre-gl';

type TestWindow = Window & { __map?: Map };
const require = createRequire(import.meta.url);
const { version }: { version: string } = require('maplibre-gl/package.json');
const [major, minor] = version.split('.').map(Number);

test('style changes keep the transform and forward style.load', async ({ page }) => {
	await page.goto('/test/map-options/');
	const loads = page.getByTestId('style-loads');
	await expect(loads).toHaveText('1');

	await page.getByRole('button', { name: 'Switch style' }).click();
	await expect(loads).toHaveText('2');
	const layers = await page.evaluate(() => (window as unknown as TestWindow).__map?.getStyle()?.layers);
	expect(layers?.map(({ id }) => id)).toContain('transformed');
	expect(layers?.map(({ id }) => id)).toContain('overlay');
});

test('dragRotate applies new options after the map mounts', async ({ page }) => {
	test.skip(major < 6 || (major === 6 && minor < 15), 'Drag rotation options require MapLibre GL JS 6.15+');
	await page.goto('/test/map-options/');
	const getRotation = () =>
		page.evaluate(() => {
			const handler = (window as unknown as TestWindow).__map?.dragRotate as
				| { around: string; movement: string }
				| undefined;
			return handler && { around: handler.around, movement: handler.movement };
		});
	await expect.poll(getRotation).toEqual({ around: 'pointer', movement: 'linear' });
	await page.getByRole('button', { name: 'Use linear rotation' }).click();
	await expect.poll(getRotation).toEqual({ around: 'center', movement: 'linear' });
});

test('remounting creates one canvas and forwards each style load once', async ({ page }) => {
	const errors: string[] = [];
	page.on('pageerror', (err) => errors.push(err.message));
	await page.goto('/test/map-options/');
	const toggle = page.getByRole('button', { name: 'Toggle map' });
	const canvas = page.locator('.maplibregl-canvas');
	await expect(page.getByTestId('style-loads')).toHaveText('1');
	for (let i = 2; i <= 4; i++) {
		await toggle.click();
		await expect(canvas).toHaveCount(0);
		await toggle.click();
		await expect(canvas).toHaveCount(1);
		await expect(page.getByTestId('style-loads')).toHaveText(String(i));
	}
	expect(errors).toEqual([]);
});

test('toggling touch zoom respects manually disabled rotation', async ({ page }) => {
	await page.goto('/test/map-options/');
	await expect(page.getByTestId('style-loads')).toHaveText('1');
	const calls = await page.evaluateHandle(() => {
		const handler = (window as unknown as TestWindow).__map!.touchZoomRotate;
		handler.disableRotation();
		const calls = { count: 0 };
		const enable = handler.enableRotation.bind(handler);
		handler.enableRotation = () => {
			calls.count++;
			enable();
		};
		return calls;
	});
	const toggle = page.getByRole('button', { name: 'Toggle touch' });
	const enabled = () => page.evaluate(() => (window as unknown as TestWindow).__map!.touchZoomRotate.isEnabled());
	await toggle.click();
	await expect.poll(enabled).toBe(false);
	await toggle.click();
	await expect.poll(enabled).toBe(true);
	expect(await calls.jsonValue()).toEqual({ count: 0 });
});

test('zoomSnapOffset can be changed and reset', async ({ page }) => {
	test.skip(major < 6 || (major === 6 && minor < 23), 'Zoom snap offsets require MapLibre GL JS 6.23+');
	await page.goto('/test/map-options/');
	const offset = () => page.evaluate(() => (window as unknown as TestWindow).__map?.getZoomSnapOffset());
	await expect.poll(offset).toBe(0.25);
	await page.getByText('Change offset').click();
	await expect.poll(offset).toBe(0.5);
	await page.getByText('Clear offset').click();
	await expect.poll(offset).toBe(0);
});

test('glyphs and font faces follow props and restore the current base style', async ({ page }) => {
	await page.goto('/test/map-options/');
	await expect(page.getByTestId('style-loads')).toHaveText('1');
	const fonts = () =>
		page.evaluate(() => {
			const map = (window as unknown as TestWindow).__map!;
			return [map.getGlyphs(), map.getFontFaces?.() ?? null];
		});
	const supported = await page.evaluate(
		() => typeof (window as unknown as TestWindow).__map!.setFontFaces === 'function'
	);
	const expected = (name: string) => [
		`https://example.com/${name}/{fontstack}/{range}.pbf`,
		supported ? { Demo: `https://example.com/${name}.woff2` } : null
	];
	await expect.poll(fonts).toEqual(expected('one'));
	await page.getByText('Change fonts').click();
	await expect.poll(fonts).toEqual(expected('two'));
	await page.getByText('Switch style').click();
	await expect(page.getByTestId('style-loads')).toHaveText('2');
	await expect.poll(fonts).toEqual(expected('two'));
	await page.getByText('Remove fonts').click();
	await expect.poll(fonts).toEqual(['https://example.com/second/{fontstack}/{range}.pbf', null]);
});
