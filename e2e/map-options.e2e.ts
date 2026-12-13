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
